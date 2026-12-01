import 'package:flutter_test/flutter_test.dart';
import 'package:rewwin/app/app_router.dart';
import 'package:rewwin/core/network/api_client.dart';
import 'package:rewwin/core/network/token_store.dart';
import 'package:rewwin/features/account/data/account_repository.dart';
import 'package:rewwin/features/account/domain/account_models.dart';
import 'package:rewwin/features/account/domain/session_controller.dart';
import 'package:rewwin/features/staff/domain/staff_models.dart';

SessionController _session(
  SessionStatus status, {
  Approval approval = Approval.approved,
  bool mustChangePassword = false,
}) {
  final api = ApiClient(baseUrl: 'http://test', tokens: MemoryTokenStore());
  return SessionController(api: api, account: AccountRepository(api))
    ..status = status
    ..profile = status == SessionStatus.signedIn
        ? WargaProfile(
            mustChangePassword: mustChangePassword,
            approval: approval,
            householdLocked: false,
            household: Household.fromJson(const {}),
          )
        : null;
}

void main() {
  test('householdLocked memblokir edit Data KK', () {
    final api = ApiClient(baseUrl: 'http://test', tokens: MemoryTokenStore());
    final s = SessionController(api: api, account: AccountRepository(api))
      ..status = SessionStatus.signedIn
      ..profile = const WargaProfile(
        mustChangePassword: false,
        approval: Approval.pending,
        householdLocked: true,
      );
    expect(resolveRedirect(s, AppRoutes.household), AppRoutes.home);
    expect(resolveRedirect(s, AppRoutes.members), AppRoutes.home);
    expect(resolveRedirect(s, AppRoutes.ktp), AppRoutes.home);
    expect(resolveRedirect(s, AppRoutes.home), isNull);
  });

  test('sesi belum diketahui selalu ke splash', () {
    final s = _session(SessionStatus.unknown);
    expect(resolveRedirect(s, '/'), AppRoutes.splash);
    expect(resolveRedirect(s, AppRoutes.splash), isNull);
  });

  test('belum masuk hanya bisa membuka halaman publik', () {
    final s = _session(SessionStatus.signedOut);
    expect(resolveRedirect(s, '/'), AppRoutes.login);
    expect(
      resolveRedirect(s, '/letters/abc'),
      '${AppRoutes.login}?from=%2Fletters%2Fabc',
    );
    expect(resolveRedirect(s, AppRoutes.register), isNull);
    expect(resolveRedirect(s, AppRoutes.forgotPassword), isNull);
  });

  test('tautan yang dibuka sebelum login dilanjutkan setelah masuk', () {
    final loading = _session(SessionStatus.unknown);
    expect(
      resolveRedirect(loading, '/complaints/c1'),
      '${AppRoutes.splash}?from=%2Fcomplaints%2Fc1',
    );
    final out = _session(SessionStatus.signedOut);
    expect(
      resolveRedirect(out, '${AppRoutes.splash}?from=%2Fcomplaints%2Fc1'),
      '${AppRoutes.login}?from=%2Fcomplaints%2Fc1',
    );
    expect(
      resolveRedirect(out, '${AppRoutes.login}?from=%2Fcomplaints%2Fc1'),
      isNull,
    );
    final approved = _session(SessionStatus.signedIn);
    expect(
      resolveRedirect(approved, '${AppRoutes.login}?from=%2Fcomplaints%2Fc1'),
      '/complaints/c1',
    );
    expect(
      resolveRedirect(approved, '${AppRoutes.login}?from=%2F%2Fevil.test'),
      AppRoutes.home,
    );
    final pending = _session(
      SessionStatus.signedIn,
      approval: Approval.pending,
    );
    expect(
      resolveRedirect(pending, '${AppRoutes.login}?from=%2Fcomplaints%2Fc1'),
      AppRoutes.home,
    );
  });

  test('wajib ganti password mengunci semua rute lain', () {
    final s = _session(SessionStatus.signedIn, mustChangePassword: true);
    expect(resolveRedirect(s, '/'), AppRoutes.changePassword);
    expect(resolveRedirect(s, AppRoutes.changePassword), isNull);
  });

  test('akun menunggu persetujuan tidak bisa membuka surat/pengaduan/info', () {
    final s = _session(SessionStatus.signedIn, approval: Approval.pending);
    expect(resolveRedirect(s, AppRoutes.letterCreate), AppRoutes.home);
    expect(resolveRedirect(s, AppRoutes.complaints), AppRoutes.home);
    expect(resolveRedirect(s, '/announcements/a1'), AppRoutes.home);
    expect(resolveRedirect(s, AppRoutes.rtContact), isNull);
    expect(resolveRedirect(s, AppRoutes.household), isNull);
    expect(resolveRedirect(s, AppRoutes.ktp), isNull);
  });

  test('setelah daftar mandiri: panduan verifikasi sebelum beranda', () {
    final s = _session(SessionStatus.signedIn, approval: Approval.pending)
      ..showRegistrationGuide = true;
    expect(resolveRedirect(s, AppRoutes.home), AppRoutes.registerPending);
    expect(resolveRedirect(s, AppRoutes.registerPending), isNull);
    expect(resolveRedirect(s, AppRoutes.household), isNull);
    s.clearRegistrationGuide();
    expect(resolveRedirect(s, AppRoutes.home), isNull);
  });

  test('akun disetujui: halaman publik dialihkan ke beranda', () {
    final s = _session(SessionStatus.signedIn);
    expect(resolveRedirect(s, AppRoutes.login), AppRoutes.home);
    expect(resolveRedirect(s, '/letters/abc'), isNull);
  });

  group('sesi pengurus', () {
    StaffProfile profile({bool mustChangePassword = false}) =>
        StaffProfile.fromJson({
          'name': 'Budi',
          'role': 'RT_ADMIN',
          'mustChangePassword': mustChangePassword,
          'modules': ['letters', 'complaints', 'emergencies'],
        });

    SessionController staff({
      bool mustChangePassword = false,
      bool withWarga = false,
    }) {
      final s = _session(SessionStatus.signedIn)
        ..staff = profile(mustChangePassword: mustChangePassword)
        ..mode = SessionMode.staff;
      if (!withWarga) s.profile = null;
      return s;
    }

    test('hanya bisa membuka area pengurus', () {
      final s = staff();
      expect(resolveRedirect(s, '/'), AppRoutes.staffHome);
      expect(resolveRedirect(s, '/letters/abc'), AppRoutes.staffHome);
      expect(resolveRedirect(s, AppRoutes.staffLogin), AppRoutes.staffHome);
      expect(resolveRedirect(s, AppRoutes.staffHome), isNull);
      expect(resolveRedirect(s, '/staff/letters/abc'), isNull);
      expect(resolveRedirect(s, AppRoutes.changePassword), isNull);
    });

    test('password awal pengurus wajib diganti dulu', () {
      final s = staff(mustChangePassword: true);
      expect(resolveRedirect(s, AppRoutes.staffHome), AppRoutes.changePassword);
    });

    test(
      'tanpa akun warga tertaut, tombol darurat warga tidak bisa dibuka',
      () {
        final s = staff();
        expect(
          resolveRedirect(s, AppRoutes.emergencyCreate),
          AppRoutes.staffHome,
        );
        expect(resolveRedirect(s, AppRoutes.staffLinkWarga), isNull);
        expect(resolveRedirect(s, '/staff/emergencies/e1'), isNull);
      },
    );

    test('akun warga tertaut: kirim & lihat darurat dari mode pengurus', () {
      final s = staff(withWarga: true);
      expect(resolveRedirect(s, AppRoutes.emergencyCreate), isNull);
      expect(resolveRedirect(s, '/emergencies/e1'), isNull);
      expect(resolveRedirect(s, AppRoutes.rtContact), isNull);
      expect(resolveRedirect(s, '/letters/abc'), AppRoutes.staffHome);
      expect(resolveRedirect(s, '/'), AppRoutes.staffHome);
    });

    test('mode warga dengan sesi pengurus tersimpan', () {
      final s = staff(withWarga: true)..mode = SessionMode.warga;
      expect(resolveRedirect(s, '/'), isNull);
      expect(resolveRedirect(s, AppRoutes.staffHome), AppRoutes.home);
      expect(resolveRedirect(s, AppRoutes.staffLogin), AppRoutes.home);
    });

    test('warga boleh membuka halaman masuk pengurus untuk menautkan', () {
      final s = _session(SessionStatus.signedIn);
      expect(resolveRedirect(s, AppRoutes.staffLogin), isNull);
    });

    test('warga tidak bisa membuka area pengurus', () {
      final s = _session(SessionStatus.signedIn);
      expect(resolveRedirect(s, '/staff/letters/abc'), AppRoutes.home);
    });

    test('belum masuk boleh membuka halaman masuk pengurus', () {
      final s = _session(SessionStatus.signedOut);
      expect(resolveRedirect(s, AppRoutes.staffLogin), isNull);
      expect(
        resolveRedirect(s, AppRoutes.staffHome),
        '${AppRoutes.login}?from=%2Fstaff',
      );
    });
  });
}
