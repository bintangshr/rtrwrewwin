import '../../../core/network/api_client.dart';
import '../../../core/network/json.dart';
import '../domain/shift_models.dart';

class SecurityRepository {
  SecurityRepository({required this._warga, required this._staff});

  final ApiClient _warga;
  final ApiClient _staff;

  Future<DutyStatus> me() async =>
      DutyStatus.fromJson(await _staff.getJson('/security/me'));

  Future<List<GuardShift>> myShifts({
    required DateTime from,
    required DateTime to,
  }) async {
    final res = await _staff.getJson(
      '/security/shifts',
      query: {
        'from': from.toUtc().toIso8601String(),
        'to': to.toUtc().toIso8601String(),
      },
    );
    return res.list('data').map(GuardShift.fromJson).toList();
  }

  Future<WargaOnDuty> wargaOnDuty() async =>
      WargaOnDuty.fromJson(await _warga.getJson('/warga/security/on-duty'));
}
