import '../../../core/network/api_client.dart';
import '../domain/home_summary.dart';

class HomeRepository {
  HomeRepository(this._api);

  final ApiClient _api;

  Future<HomeSummary> summary() async =>
      HomeSummary.fromJson(await _api.getJson('/warga/home'));
}
