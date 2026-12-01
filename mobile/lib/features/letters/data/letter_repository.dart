import 'dart:convert';

import '../../../core/network/api_client.dart';
import '../domain/letter_models.dart';

class LetterRepository {
  LetterRepository(this._api);

  final ApiClient _api;

  Future<List<LetterTemplate>> templates() async {
    final res = await _api.getJson('/warga/letter-templates');
    return (res['data'] as List? ?? const [])
        .whereType<Map<String, dynamic>>()
        .map(LetterTemplate.fromJson)
        .toList();
  }

  Future<List<Letter>> list() async {
    final res = await _api.getJson('/warga/letters');
    return (res['data'] as List? ?? const [])
        .whereType<Map<String, dynamic>>()
        .map(Letter.fromJson)
        .toList();
  }

  Future<Letter> detail(String id) async =>
      Letter.fromJson(await _api.getJson('/warga/letters/$id'));

  Future<Letter> submit({
    required String templateId,
    required Map<String, String> data,
    List<UploadFile> files = const [],
  }) async => Letter.fromJson(
    await _api.multipart(
      'POST',
      '/warga/letters',
      fields: {'templateId': templateId, 'data': jsonEncode(data)},
      files: files,
    ),
  );

  /// Lampiran lama hanya diganti bila [files] tidak kosong.
  Future<Letter> resubmit({
    required String id,
    required Map<String, String> data,
    List<UploadFile> files = const [],
  }) async => Letter.fromJson(
    await _api.multipart(
      'PUT',
      '/warga/letters/$id',
      fields: {'data': jsonEncode(data)},
      files: files,
    ),
  );

  Future<DownloadedFile> document(String id) =>
      _api.download('/warga/letters/$id/document');

  Future<DownloadedFile> sourcePdf(String id) =>
      _api.download('/warga/letters/$id/source');

  /// Minta TTD atas PDF eksternal (Disdukcapil dkk.).
  Future<Letter> submitExternal({
    required String flow,
    required UploadFile file,
    String? note,
  }) async => Letter.fromJson(
    await _api.multipart(
      'POST',
      '/warga/letters/external',
      fields: {
        'flow': flow,
        if (note != null && note.trim().isNotEmpty) 'note': note.trim(),
      },
      files: [file],
      fileField: 'file',
    ),
  );

  Future<Letter> resubmitExternal({
    required String id,
    UploadFile? file,
    String? note,
  }) async => Letter.fromJson(
    await _api.multipart(
      'PUT',
      '/warga/letters/$id/external',
      fields: {if (note != null) 'note': note.trim()},
      files: file == null ? const [] : [file],
      fileField: 'file',
    ),
  );
}
