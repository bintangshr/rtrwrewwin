import 'package:flutter/foundation.dart';

import '../../../core/network/api_client.dart';
import '../../../core/network/api_exception.dart';
import '../../../core/network/paged.dart';
import '../domain/notification_models.dart';

class NotificationRepository {
  NotificationRepository(this._api);

  final ApiClient _api;
  ApiClient? _staffApi;

  void bindStaff(ApiClient api) => _staffApi = api;

  /// Jumlah belum dibaca warga (badge lonceng mode warga).
  final ValueNotifier<int> unread = ValueNotifier(0);

  /// Jumlah belum dibaca pengurus (badge lonceng mode pengurus).
  final ValueNotifier<int> staffUnread = ValueNotifier(0);

  /// Naik setiap [reset]/respons yang dimulai sebelum logout tidak boleh
  /// menimpa badge akun berikutnya.
  int _generation = 0;
  int _staffGeneration = 0;

  /// Batas pencarian notifikasi terkait di [markReadFor]; maksimum API 100.
  static const _refScanSize = 50;

  void setUnread(int value) => unread.value = value < 0 ? 0 : value;

  void setStaffUnread(int value) => staffUnread.value = value < 0 ? 0 : value;

  void reset() {
    _generation++;
    unread.value = 0;
  }

  void resetStaff() {
    _staffGeneration++;
    staffUnread.value = 0;
  }

  Future<Paged<WargaNotification>> list({
    int page = 1,
    int pageSize = 20,
  }) async {
    final gen = _generation;
    final paged = Paged.fromJson(
      await _api.getJson(
        '/warga/notifications',
        query: {'page': page, 'pageSize': pageSize},
      ),
      WargaNotification.fromJson,
    );
    if (gen == _generation) setUnread(paged.unread);
    return paged;
  }

  Future<Paged<WargaNotification>> listStaff({
    int page = 1,
    int pageSize = 20,
  }) async {
    final api = _staffApi;
    if (api == null) {
      throw const ApiException(
        code: ApiException.unknown,
        message: 'Sesi pengurus belum siap.',
      );
    }
    final gen = _staffGeneration;
    final paged = Paged.fromJson(
      await api.getJson(
        '/me/notifications',
        query: {'page': page, 'pageSize': pageSize},
      ),
      WargaNotification.fromJson,
    );
    if (gen == _staffGeneration) setStaffUnread(paged.unread);
    return paged;
  }

  /// Ambil ulang jumlah belum dibaca (mis. saat aplikasi kembali dibuka atau
  /// push masuk). Gagal jaringan dibiarkan: badge lama tetap tampil.
  Future<void> refreshUnread() async {
    try {
      await list(pageSize: 1);
    } on ApiException catch (e) {
      debugPrint('Gagal memuat jumlah notifikasi: ${e.message}');
    }
  }

  Future<void> refreshStaffUnread() async {
    try {
      await listStaff(pageSize: 1);
    } on ApiException catch (e) {
      debugPrint('Gagal memuat jumlah notifikasi pengurus: ${e.message}');
    }
  }

  /// Token FCM terikat ke sesi login warga; didaftarkan ulang setiap masuk.
  Future<void> registerDevice(String token, String platform) => _api.postJson(
    '/warga/devices',
    body: {'token': token, 'platform': platform},
  );

  /// Hapus perangkat warga sebelum logout (`DELETE /warga/devices`).
  Future<void> removeDevice(String token) =>
      _api.send('DELETE', '/warga/devices', body: {'token': token});

  /// Token FCM terikat ke sesi pengurus (`POST /me/devices`).
  Future<void> registerStaffDevice(String token, String platform) {
    final api = _staffApi;
    if (api == null) {
      return Future.value();
    }
    return api.postJson(
      '/me/devices',
      body: {'token': token, 'platform': platform},
    );
  }

  /// Hapus perangkat pengurus sebelum logout (`DELETE /me/devices`).
  Future<void> removeStaffDevice(String token) {
    final api = _staffApi;
    if (api == null) return Future.value();
    return api.send('DELETE', '/me/devices', body: {'token': token});
  }

  /// Kosongkan [ids] untuk menandai semua.
  Future<void> markRead([List<String>? ids]) async {
    final gen = _generation;
    final res = await _api.postJson(
      '/warga/notifications/read',
      body: ids == null ? <String, dynamic>{} : {'ids': ids},
    );
    if (gen == _generation) setUnread((res['unread'] as int?) ?? 0);
  }

  Future<void> markStaffRead([List<String>? ids]) async {
    final api = _staffApi;
    if (api == null) return;
    final gen = _staffGeneration;
    final res = await api.postJson(
      '/me/notifications/read',
      body: ids == null ? <String, dynamic>{} : {'ids': ids},
    );
    if (gen == _staffGeneration) setStaffUnread((res['unread'] as int?) ?? 0);
  }

  /// Membuka detail surat/pengaduan/pengumuman/darurat (dari daftar, beranda,
  /// atau push) dianggap membaca notifikasinya. API belum punya filter per
  /// `refId`, jadi dicari di notifikasi terbaru.
  Future<void> markReadFor(NotificationType type, String refId) async {
    if (unread.value == 0) return;
    try {
      final recent = await list(pageSize: _refScanSize);
      final ids = [
        for (final n in recent.items)
          if (!n.read && n.type == type && n.refId == refId) n.id,
      ];
      if (ids.isNotEmpty) await markRead(ids);
    } on ApiException catch (e) {
      debugPrint('Gagal menandai notifikasi dibaca: ${e.message}');
    }
  }

  /// Sama seperti [markReadFor] untuk inbox pengurus (`GET/POST /me/notifications`).
  Future<void> markStaffReadFor(NotificationType type, String refId) async {
    if (staffUnread.value == 0 || _staffApi == null) return;
    try {
      final recent = await listStaff(pageSize: _refScanSize);
      final ids = [
        for (final n in recent.items)
          if (!n.read && n.type == type && n.refId == refId) n.id,
      ];
      if (ids.isNotEmpty) await markStaffRead(ids);
    } on ApiException catch (e) {
      debugPrint('Gagal menandai notifikasi pengurus dibaca: ${e.message}');
    }
  }
}
