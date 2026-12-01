import '../../../core/network/api_client.dart';
import '../domain/emergency_models.dart';

class EmergencyRepository {
  EmergencyRepository(this._api);

  final ApiClient _api;

  Future<EmergencyPage> list({
    EmergencyStatus? status,
    int page = 1,
    int pageSize = 20,
  }) async => EmergencyPage.fromJson(
    await _api.getJson(
      '/warga/emergencies',
      query: {
        'page': page,
        'pageSize': pageSize,
        if (status != null) 'status': status.code,
      },
    ),
  );

  Future<Emergency> detail(String id) async =>
      Emergency.fromJson(await _api.getJson('/warga/emergencies/$id'));

  Future<Emergency> send(EmergencyCategory category, {String? message}) async {
    final text = message?.trim();
    return Emergency.fromJson(
      await _api.postJson(
        '/warga/emergencies',
        body: {
          'category': category.code,
          if (text != null && text.isNotEmpty) 'message': text,
        },
      ),
    );
  }

  Future<Emergency> cancel(String id) async =>
      Emergency.fromJson(await _api.postJson('/warga/emergencies/$id/cancel'));
}
