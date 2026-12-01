import '../../../core/network/api_client.dart';
import '../domain/complaint_models.dart';

class ComplaintRepository {
  ComplaintRepository(this._api);

  final ApiClient _api;

  Future<ComplaintCatalog> catalog() async {
    final res = await _api.getJson('/warga/complaints/categories');
    final categories = (res['data'] as List? ?? const [])
        .whereType<Map<String, dynamic>>()
        .map(ComplaintCategory.fromJson)
        .toList();
    final types = (res['types'] as List? ?? const [])
        .whereType<Map<String, dynamic>>()
        .map(ComplaintTypeOption.fromJson)
        .toList();
    return ComplaintCatalog(
      categories: categories,
      types: types.isEmpty
          ? ComplaintType.values
                .map((t) => ComplaintTypeOption(value: t.code, label: t.label))
                .toList()
          : types,
    );
  }

  Future<List<Complaint>> list() async {
    final res = await _api.getJson('/warga/complaints');
    return (res['data'] as List? ?? const [])
        .whereType<Map<String, dynamic>>()
        .map(Complaint.fromJson)
        .toList();
  }

  Future<Complaint> detail(String id) async =>
      Complaint.fromJson(await _api.getJson('/warga/complaints/$id'));

  Future<Complaint> submit({
    required String type,
    String? category,
    required String title,
    required String description,
    String? location,
    List<UploadFile> photos = const [],
  }) async => Complaint.fromJson(
    await _api.multipart(
      'POST',
      '/warga/complaints',
      fields: {
        'type': type,
        if (category != null && category.isNotEmpty) 'category': category,
        'title': title.trim(),
        'description': description.trim(),
        if (location != null && location.trim().isNotEmpty)
          'location': location.trim(),
      },
      files: photos,
    ),
  );

  String photoPath(String complaintId, String photoId) =>
      '/warga/complaints/$complaintId/photos/$photoId';
}
