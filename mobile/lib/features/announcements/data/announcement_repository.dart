import '../../../core/network/api_client.dart';
import '../../../core/network/paged.dart';
import '../domain/announcement_models.dart';

class AnnouncementRepository {
  AnnouncementRepository(this._api);

  final ApiClient _api;

  Future<Paged<Announcement>> list({
    int page = 1,
    int pageSize = 20,
    String? category,
  }) async => Paged.fromJson(
    await _api.getJson(
      '/warga/announcements',
      query: {
        'page': page,
        'pageSize': pageSize,
        if (category != null && category.isNotEmpty) 'category': category,
      },
    ),
    Announcement.fromJson,
  );

  /// Membuka detail sekaligus menandai pengumuman sudah dibaca.
  Future<Announcement> detail(String id) async =>
      Announcement.fromJson(await _api.getJson('/warga/announcements/$id'));

  String imagePath(String id) => '/warga/announcements/$id/image';
}
