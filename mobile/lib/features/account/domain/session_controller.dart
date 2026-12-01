import 'dart:async';

import 'package:flutter/foundation.dart';

import '../../../core/config/app_config.dart';
import '../../../core/network/api_client.dart';
import '../../../core/network/api_exception.dart';
import '../../../core/network/mode_store.dart';
import '../../../core/network/token_store.dart';
import '../../staff/data/staff_repository.dart';
import '../../staff/domain/staff_models.dart';
import '../data/account_repository.dart';
import 'account_models.dart';

enum SessionStatus { unknown, signedOut, signedIn }

/// Tampilan yang sedang dipakai saat dua sesi aktif bersamaan.
enum SessionMode { warga, staff }

/// Sesi warga dan sesi pengurus bisa aktif bersamaan di satu HP.
/// Tombol darurat pengurus memakai `/emergencies` (tanpa sesi warga);
/// tombol darurat keluarga tetap lewat akun warga.
/// Router mendengarkan perubahan ini untuk redirect.
class SessionController extends ChangeNotifier {
  SessionController({
    required ApiClient api,
    required AccountRepository account,
    ApiClient? staffApi,
    StaffRepository? staffRepository,
    ModeStore? modeStore,
  }) : this._(
         api,
         account,
         staffApi ??
             ApiClient(
               baseUrl: api.dio.options.baseUrl,
               tokens: MemoryTokenStore(),
             ),
         staffRepository,
         modeStore ?? MemoryModeStore(),
       );

  SessionController._(
    ApiClient api,
    this.account,
    ApiClient staffApi,
    StaffRepository? staffRepository,
    this._modes,
  ) : _api = api,
      _staffApi = staffApi,
      staffRepo = staffRepository ?? StaffRepository(staffApi) {
    api.onSessionExpired = () => _handleExpired(SessionMode.warga);
    api.onAccessStateChanged = (c) => _handleAccessState(SessionMode.warga, c);
    _staffApi.onSessionExpired = () => _handleExpired(SessionMode.staff);
    _staffApi.onAccessStateChanged = (c) =>
        _handleAccessState(SessionMode.staff, c);
  }

  final ApiClient _api;
  final ApiClient _staffApi;
  final AccountRepository account;
  final StaffRepository staffRepo;
  final ModeStore _modes;

  SessionStatus status = SessionStatus.unknown;
  SessionMode mode = SessionMode.warga;

  /// Sesi warga (KK). Null bila hanya masuk sebagai pengurus.
  WargaProfile? profile;

  /// Sesi pengurus RT/RW. Null bila hanya masuk sebagai warga.
  StaffProfile? staff;

  bool get hasWarga => profile != null;
  bool get hasStaff => staff != null;

  /// Tampilan pengurus yang sedang aktif.
  bool get isStaff => mode == SessionMode.staff && staff != null;

  /// Gagal memuat sesi tersimpan karena jaringan; layar pembuka menampilkan tombol coba lagi.
  String? bootstrapError;

  /// Pesan untuk layar masuk, mis. sesi berakhir.
  String? notice;

  /// Setelah daftar mandiri: tampilkan panduan langkah verifikasi sekali.
  bool showRegistrationGuide = false;

  /// Dipanggil sebelum token pengurus dihapus (hapus FCM dari `/me/devices`).
  Future<void> Function()? beforeStaffLogout;

  /// Dipanggil sebelum token warga dihapus (hapus FCM dari `/warga/devices`).
  Future<void> Function()? beforeWargaLogout;

  bool get mustChangePassword => isStaff
      ? staff!.mustChangePassword
      : profile?.mustChangePassword ?? false;
  bool get isApproved => profile?.isApproved ?? false;

  /// Klaim NIK data pengurus: data KK belum bisa diedit sampai RT menyetujui.
  bool get householdLocked => profile?.householdLocked ?? false;

  bool get canEditHousehold => profile?.canEditHousehold ?? false;

  Future<void> bootstrap() async {
    bootstrapError = null;
    status = SessionStatus.unknown;
    notifyListeners();

    final AuthTokens? wargaTokens;
    final AuthTokens? staffTokens;
    try {
      // Warga dulu: sesi pengurus versi lama dipindahkan dari slot warga saat dimuat.
      wargaTokens = await _api.tokens.load();
      staffTokens = await _staffApi.tokens.load();
    } catch (_) {
      // Penyimpanan aman tidak terbaca (mis. setelah HP dipulihkan): mulai dari
      // halaman masuk daripada macet di layar pembuka.
      await Future.wait([
        _api.tokens.clear(),
        _staffApi.tokens.clear(),
      ]).catchError((_) => <void>[]);
      return _setSignedOut();
    }
    if (wargaTokens == null && staffTokens == null) return _setSignedOut();

    final errors = <ApiException>[];
    Future<void> restore(
      TokenStore tokens,
      Future<void> Function() load,
    ) async {
      try {
        await load();
      } on ApiException catch (e) {
        if (e.isUnauthorized || e.statusCode == 403) {
          await tokens.clear();
        } else {
          errors.add(e);
        }
      } catch (_) {
        // Respons tak terbaca tidak akan pulih dengan coba lagi; minta masuk ulang.
        await tokens.clear();
      }
    }

    await Future.wait([
      if (wargaTokens != null)
        restore(_api.tokens, () async => profile = await account.me()),
      if (staffTokens != null)
        restore(_staffApi.tokens, () async => staff = await staffRepo.me()),
    ]);

    // Satu sesi gagal karena jaringan: tunggu coba lagi agar tidak salah tampilan.
    if (errors.isNotEmpty) {
      profile = null;
      staff = null;
      bootstrapError = errors.first.message;
      notifyListeners();
      return;
    }
    if (!hasWarga && !hasStaff) return _setSignedOut();
    // Hormati mode terakhir (mis. keluar ke warga); default pengurus bila keduanya ada.
    mode = await _resolveInitialMode();
    status = SessionStatus.signedIn;
    notifyListeners();
  }

  Future<SessionMode> _resolveInitialMode() async {
    if (hasStaff && !hasWarga) return SessionMode.staff;
    if (hasWarga && !hasStaff) return SessionMode.warga;
    final preferred = await _modes.load();
    if (preferred == SessionMode.staff && hasStaff) return SessionMode.staff;
    if (preferred == SessionMode.warga && hasWarga) return SessionMode.warga;
    // Dual session tanpa preferensi tersimpan: default warga (pemakaian harian).
    return SessionMode.warga;
  }

  /// [switchTo] false: menghubungkan akun warga dari tampilan pengurus tanpa pindah tampilan.
  Future<void> login(
    String identifier,
    String password, {
    bool switchTo = true,
  }) async {
    final result = await account.login(
      identifier: identifier,
      password: password,
    );
    await _startWarga(result, switchTo: switchTo);
  }

  Future<void> loginStaff(String identifier, String password) async {
    final result = await _staffApi.staffLogin(
      identifier,
      password,
      deviceName: AppConfig.deviceName,
    );
    await _staffApi.tokens.save(result.tokens);
    notice = null;
    staff = StaffProfile.fromJson(result.user);
    mode = SessionMode.staff;
    status = SessionStatus.signedIn;
    unawaited(_modes.save(SessionMode.staff));
    notifyListeners();
  }

  Future<void> register({
    required String headName,
    required String nik,
    required String phone,
    required String rtId,
    required String password,
  }) async {
    final result = await account.register(
      headName: headName,
      nik: nik,
      phone: phone,
      rtId: rtId,
      password: password,
    );
    showRegistrationGuide = true;
    await _startWarga(result, switchTo: true);
  }

  void clearRegistrationGuide() {
    if (!showRegistrationGuide) return;
    showRegistrationGuide = false;
    notifyListeners();
  }

  void switchMode(SessionMode next) {
    if (next == mode) return;
    if (next == SessionMode.staff && !hasStaff) return;
    if (next == SessionMode.warga && !hasWarga) return;
    mode = next;
    unawaited(_modes.save(next));
    notifyListeners();
  }

  Future<void> refreshProfile() async {
    if (status != SessionStatus.signedIn) return;
    await Future.wait([
      if (hasWarga) account.me().then((p) => profile = p),
      if (hasStaff) staffRepo.me().then((s) => staff = s),
    ]);
    notifyListeners();
  }

  void updateHousehold(Household household) {
    final current = profile;
    if (current == null || current.householdLocked) return;
    profile = WargaProfile(
      mustChangePassword: current.mustChangePassword,
      approval: current.approval,
      householdLocked: false,
      household: household,
    );
    notifyListeners();
  }

  Future<void> changePassword(String current, String next) async {
    if (isStaff) {
      await staffRepo.changePassword(
        currentPassword: current,
        newPassword: next,
      );
    } else {
      await account.changePassword(currentPassword: current, newPassword: next);
    }
    try {
      await refreshProfile();
    } on ApiException {
      // Password sudah berganti; profil dimuat ulang saat layar berikutnya dibuka.
    }
  }

  /// Keluar dari tampilan yang aktif; sesi lainnya tetap.
  Future<void> logout() async {
    final which = isStaff ? SessionMode.staff : SessionMode.warga;
    final client = which == SessionMode.staff ? _staffApi : _api;
    final saved = client.tokens.current;
    // Hapus perangkat push dulu (butuh access token yang masih valid).
    final hook = which == SessionMode.staff
        ? beforeStaffLogout
        : beforeWargaLogout;
    if (hook != null) {
      try {
        await hook();
      } catch (_) {}
    }
    // Sesi lokal dihapus lebih dulu agar keluar terasa langsung, juga saat offline;
    // pencabutan sesi di server berjalan di latar.
    await client.tokens.clear();
    _drop(which);
    if (saved != null) {
      unawaited(
        (which == SessionMode.staff
                ? _staffApi.staffLogout(saved.refreshToken)
                : account.logout(saved.refreshToken))
            .then<void>((_) {}, onError: (Object _) {}),
      );
    }
  }

  Future<void> _startWarga(LoginResult result, {required bool switchTo}) async {
    await _api.tokens.save(
      AuthTokens(
        accessToken: result.accessToken,
        refreshToken: result.refreshToken,
      ),
    );
    notice = null;
    try {
      profile = await account.me();
    } catch (_) {
      await _api.tokens.clear();
      rethrow;
    }
    if (switchTo || !hasStaff) {
      mode = SessionMode.warga;
      unawaited(_modes.save(SessionMode.warga));
    }
    status = SessionStatus.signedIn;
    notifyListeners();
  }

  /// Hapus satu sesi; pindah ke sesi lain bila masih ada.
  void _drop(SessionMode which) {
    if (which == SessionMode.staff) {
      staff = null;
    } else {
      profile = null;
      showRegistrationGuide = false;
    }
    if (!hasWarga && !hasStaff) {
      status = SessionStatus.signedOut;
      mode = SessionMode.warga;
      unawaited(_modes.clear());
    } else if (hasWarga) {
      // Keluar pengurus (atau sisa hanya warga) → tampilan warga.
      mode = SessionMode.warga;
      unawaited(_modes.save(SessionMode.warga));
    } else {
      mode = SessionMode.staff;
      unawaited(_modes.save(SessionMode.staff));
    }
    notifyListeners();
  }

  void _setSignedOut() {
    profile = null;
    staff = null;
    showRegistrationGuide = false;
    mode = SessionMode.warga;
    status = SessionStatus.signedOut;
    unawaited(_modes.clear());
    notifyListeners();
  }

  void _handleExpired(SessionMode which) {
    if (status != SessionStatus.signedIn) return;
    final wasActive = (which == SessionMode.staff ? hasStaff : hasWarga);
    if (!wasActive) return;
    notice = which == SessionMode.staff
        ? 'Sesi pengurus berakhir. Silakan masuk kembali.'
        : 'Sesi Anda berakhir. Silakan masuk kembali.';
    _drop(which);
  }

  Future<void> _handleAccessState(SessionMode which, String code) async {
    if (code == 'ACCOUNT_DISABLED') {
      await (which == SessionMode.staff ? _staffApi : _api).tokens.clear();
      notice = which == SessionMode.staff
          ? 'Akun pengurus Anda dinonaktifkan. Hubungi pengurus RW.'
          : 'Akun Anda dinonaktifkan. Hubungi pengurus RT.';
      _drop(which);
      return;
    }
    try {
      await refreshProfile();
    } on ApiException {
      // Layar yang memicu tetap menampilkan pesan error-nya sendiri.
    }
  }
}
