import 'dart:typed_data';

import '../../../core/network/api_client.dart';
import '../domain/account_models.dart';

class AccountRepository {
  AccountRepository(this._api);

  final ApiClient _api;

  Future<RtChoices> rtChoices() async =>
      RtChoices.fromJson(await _api.getJson('/warga/auth/rts'));

  Future<LoginResult> login({
    required String identifier,
    required String password,
  }) async => LoginResult.fromJson(
    await _api.postJson(
      '/warga/auth/login',
      public: true,
      body: {
        'identifier': identifier.trim(),
        'password': password.trim(),
      },
    ),
  );

  Future<LoginResult> register({
    required String headName,
    required String nik,
    required String phone,
    required String rtId,
    required String password,
  }) async => LoginResult.fromJson(
    await _api.postJson(
      '/warga/auth/register',
      public: true,
      body: {
        'headName': headName.trim(),
        'nik': nik.replaceAll(RegExp(r'\s'), ''),
        'phone': phone.replaceAll(RegExp(r'\D'), ''),
        'rtId': rtId,
        'password': password,
      },
    ),
  );

  Future<String> forgotPassword(String phone) async {
    final res = await _api.postJson(
      '/warga/auth/forgot-password',
      public: true,
      body: {'phone': phone.replaceAll(RegExp(r'\D'), '')},
    );
    return res['message'] as String? ??
        'Permintaan diteruskan ke pengurus RT Anda.';
  }

  Future<void> logout(String refreshToken) => _api.send(
    'POST',
    '/warga/auth/logout',
    public: true,
    body: {'refreshToken': refreshToken},
  );

  Future<WargaProfile> me() async =>
      WargaProfile.fromJson(await _api.getJson('/warga/me'));

  Future<void> changePassword({
    required String currentPassword,
    required String newPassword,
  }) => _api.send(
    'PUT',
    '/warga/me/password',
    body: {'currentPassword': currentPassword, 'newPassword': newPassword},
  );

  Future<RtInfo> rtInfo() async =>
      RtInfo.fromJson(await _api.getJson('/warga/rt'));

  Future<Household> updateHousehold(Map<String, dynamic> changes) async =>
      Household.fromJson(
        await _api.patchJson('/warga/household', body: changes),
      );

  Future<Household> replaceMembers(List<Member> members) async =>
      Household.fromJson(
        await _api.putJson(
          '/warga/household/members',
          body: {'members': members.map((m) => m.toJson()).toList()},
        ),
      );

  Future<Household> uploadKtp(UploadFile file) async => Household.fromJson(
    await _api.multipart(
      'PUT',
      '/warga/household/ktp',
      fields: const {},
      fileField: 'file',
      files: [file],
    ),
  );

  Future<Uint8List> ktpImage() async =>
      (await _api.download('/warga/household/ktp')).bytes;
}
