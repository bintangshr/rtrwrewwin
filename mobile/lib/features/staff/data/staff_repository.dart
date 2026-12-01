import 'dart:convert';

import 'package:flutter/foundation.dart';

import '../../../core/network/api_client.dart';
import '../../../core/network/paged.dart';
import '../../emergencies/domain/emergency_models.dart';
import '../domain/staff_models.dart';

/// Endpoint pengurus (`/api/v1/letters`, `/complaints`, `/me`) dengan sesi pengurus.
class StaffRepository {
  StaffRepository(this._api);

  final ApiClient _api;

  /// Jumlah surat yang menunggu tindakan saya, dari daftar terakhir.
  final ValueNotifier<int> waitingLetters = ValueNotifier(0);

  /// Jumlah peringatan darurat yang masih aktif se-RW.
  final ValueNotifier<int> activeEmergencies = ValueNotifier(0);

  /// Jumlah pengaduan per status (`NEW`, `IN_PROGRESS`, ...), dari daftar terakhir.
  final ValueNotifier<Map<String, int>> complaintCounts = ValueNotifier(
    const {},
  );

  Future<StaffProfile> me() async =>
      StaffProfile.fromJson(await _api.getJson('/me'));

  Future<void> changePassword({
    required String currentPassword,
    required String newPassword,
  }) => _api.send(
    'PUT',
    '/me/password',
    body: {'currentPassword': currentPassword, 'newPassword': newPassword},
  );

  Future<void> saveSignature(Uint8List png) => _api.send(
    'PUT',
    '/me/signature',
    body: {'dataUrl': 'data:image/png;base64,${base64Encode(png)}'},
  );

  /// Unggah PNG (multipart) — sama kontrak web; API men-trim tinta.
  Future<void> saveSignaturePng(Uint8List png) => _api.multipart(
    'PUT',
    '/me/signature',
    fields: const {},
    fileField: 'file',
    files: [UploadFile(name: 'signature.png', bytes: png)],
  );

  static const signatureImagePath = '/me/signature/image';

  // ───────────── Surat ─────────────

  Future<Paged<StaffLetter>> letters({
    required int page,
    bool mine = false,
    int pageSize = 20,
  }) async {
    final res = await _api.getJson(
      '/letters',
      query: {'page': page, 'pageSize': pageSize, if (mine) 'mine': 'true'},
    );
    final meta = res['meta'];
    if (meta is Map && meta['waitingForMe'] is int) {
      waitingLetters.value = meta['waitingForMe'] as int;
    }
    return Paged.fromJson(res, StaffLetter.fromJson);
  }

  Future<StaffLetter> letter(String id) async =>
      StaffLetter.fromJson(await _api.getJson('/letters/$id'));

  Future<StaffLetter> signLetter(StaffLetter l) async => StaffLetter.fromJson(
    await _api.postJson('/letters/${l.id}/sign', body: {'version': l.version}),
  );

  /// TTD PDF eksternal dengan posisi digeser (nx/ny 0–1, asal kiri–bawah PDF).
  Future<StaffLetter> signLetterPlacement({
    required String letterId,
    required int version,
    required double nx,
    required double ny,
    int? page,
    double? scale,
  }) async => StaffLetter.fromJson(
    await _api.postJson(
      '/letters/$letterId/sign',
      body: {
        'version': version,
        'placement': {
          'nx': nx,
          'ny': ny,
          ?'page': page,
          ?'scale': scale,
        },
      },
    ),
  );

  /// TTD massal Admin RW (`POST /letters/sign`). Maks. 50 surat.
  Future<BulkSignResult> bulkSignLetters(List<String> ids) async {
    final res = await _api.postJson('/letters/sign', body: {'ids': ids});
    return BulkSignResult.fromJson(res);
  }

  Future<StaffLetter> checkLetter(StaffLetter l) async => StaffLetter.fromJson(
    await _api.postJson('/letters/${l.id}/check', body: {'version': l.version}),
  );

  Future<StaffLetter> reviseLetter(StaffLetter l, String note) async =>
      StaffLetter.fromJson(
        await _api.postJson(
          '/letters/${l.id}/revise',
          body: {'version': l.version, 'note': note.trim()},
        ),
      );

  Future<StaffLetter> rejectLetter(StaffLetter l, String note) async =>
      StaffLetter.fromJson(
        await _api.postJson(
          '/letters/${l.id}/reject',
          body: {'version': l.version, 'note': note.trim()},
        ),
      );

  Future<DownloadedFile> letterPreview(String id) =>
      _api.download('/letters/$id/preview');

  Future<DownloadedFile> letterDocument(String id) =>
      _api.download('/letters/$id/document');

  Future<DownloadedFile> letterSourcePdf(String id) =>
      _api.download('/letters/$id/source');

  Future<DownloadedFile> letterAttachment(String id, String key) =>
      _api.download(letterAttachmentPath(id, key));

  String letterAttachmentPath(String id, String key) =>
      '/letters/$id/attachments/$key';

  // ───────────── Pengaduan ─────────────

  Future<Paged<StaffComplaint>> complaints({
    required int page,
    String? status,
    int pageSize = 20,
  }) async {
    final res = await _api.getJson(
      '/complaints',
      query: {'page': page, 'pageSize': pageSize, 'status': ?status},
    );
    final counts = (res['meta'] as Map?)?['counts'];
    if (counts is Map) {
      complaintCounts.value = {
        for (final e in counts.entries)
          if (e.value is int) '${e.key}': e.value as int,
      };
    }
    return Paged.fromJson(res, StaffComplaint.fromJson);
  }

  Future<StaffComplaint> complaint(String id) async =>
      StaffComplaint.fromJson(await _api.getJson('/complaints/$id'));

  Future<StaffComplaint> processComplaint(
    StaffComplaint c,
    String? note,
  ) async => StaffComplaint.fromJson(
    await _api.postJson(
      '/complaints/${c.id}/process',
      body: {
        'version': c.version,
        if (note != null && note.trim().isNotEmpty) 'note': note.trim(),
      },
    ),
  );

  Future<StaffComplaint> resolveComplaint(
    StaffComplaint c,
    String note,
    List<UploadFile> photos,
  ) async => StaffComplaint.fromJson(
    await _api.multipart(
      'POST',
      '/complaints/${c.id}/resolve',
      fields: {'version': '${c.version}', 'note': note.trim()},
      files: photos,
    ),
  );

  Future<StaffComplaint> rejectComplaint(StaffComplaint c, String note) async =>
      StaffComplaint.fromJson(
        await _api.postJson(
          '/complaints/${c.id}/reject',
          body: {'version': c.version, 'note': note.trim()},
        ),
      );

  String complaintPhotoPath(String id, String photo) =>
      '/complaints/$id/photos/$photo';

  // ───────────── Pengumuman ─────────────

  /// Dari meta daftar terakhir — apakah boleh menerbitkan.
  bool canSendAnnouncement = false;

  Future<Paged<StaffAnnouncement>> announcements({
    required int page,
    int pageSize = 20,
  }) async {
    final res = await _api.getJson(
      '/announcements',
      query: {'page': page, 'pageSize': pageSize},
    );
    final meta = res['meta'];
    if (meta is Map && meta['canSend'] is bool) {
      canSendAnnouncement = meta['canSend'] as bool;
    }
    return Paged.fromJson(res, StaffAnnouncement.fromJson);
  }

  Future<StaffAnnouncement> announcement(String id) async =>
      StaffAnnouncement.fromJson(await _api.getJson('/announcements/$id'));

  Future<StaffAnnouncement> createAnnouncement({
    required String title,
    required String body,
    String category = 'GENERAL',
    bool targetAll = true,
    UploadFile? image,
  }) async => StaffAnnouncement.fromJson(
    await _api.multipart(
      'POST',
      '/announcements',
      fields: {
        'title': title.trim(),
        'body': body.trim(),
        'category': category,
        'targetAll': targetAll ? 'true' : 'false',
      },
      fileField: 'file',
      files: image == null ? const [] : [image],
    ),
  );

  String announcementImagePath(String id) => '/announcements/$id/image';

  // ───────────── Darurat ─────────────

  Future<Paged<StaffEmergency>> emergencies({
    required int page,
    int pageSize = 20,
  }) async {
    final res = await _api.getJson(
      '/emergencies',
      query: {'page': page, 'pageSize': pageSize},
    );
    final active = (res['meta'] as Map?)?['active'];
    if (active is int) activeEmergencies.value = active;
    return Paged.fromJson(res, StaffEmergency.fromJson);
  }

  Future<StaffEmergency> emergency(String id) async =>
      StaffEmergency.fromJson(await _api.getJson('/emergencies/$id'));

  Future<StaffEmergency> createEmergency(
    EmergencyCategory category, {
    String? message,
    required String location,
  }) async => StaffEmergency.fromJson(
    await _api.postJson(
      '/emergencies',
      body: {
        'category': category.code,
        'location': location.trim(),
        if (message != null && message.trim().isNotEmpty)
          'message': message.trim(),
      },
    ),
  );

  Future<StaffEmergency> cancelEmergency(String id) async =>
      StaffEmergency.fromJson(await _api.postJson('/emergencies/$id/cancel'));

  Future<StaffEmergency> handleEmergency(String id) async =>
      StaffEmergency.fromJson(await _api.postJson('/emergencies/$id/handle'));

  Future<StaffEmergency> resolveEmergency(String id, String? note) async =>
      StaffEmergency.fromJson(
        await _api.postJson(
          '/emergencies/$id/resolve',
          body: {
            if (note != null && note.trim().isNotEmpty) 'note': note.trim(),
          },
        ),
      );

  /// Perbarui lencana menu tanpa menunggu tab dibuka.
  Future<void> refreshBadges(StaffProfile profile) async {
    await Future.wait([
      if (profile.canLetters) letters(page: 1, mine: true, pageSize: 1),
      if (profile.canComplaints)
        complaints(page: 1, status: 'NEW', pageSize: 1),
      if (profile.canEmergencies) emergencies(page: 1, pageSize: 1),
    ]);
  }

  void reset() {
    waitingLetters.value = 0;
    complaintCounts.value = const {};
    activeEmergencies.value = 0;
  }

  void dispose() {
    waitingLetters.dispose();
    complaintCounts.dispose();
    activeEmergencies.dispose();
  }
}
