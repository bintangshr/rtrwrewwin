import 'package:flutter_secure_storage/flutter_secure_storage.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:rewwin/core/network/token_store.dart';

void main() {
  TestWidgetsFlutterBinding.ensureInitialized();

  test('sesi warga & pengurus disimpan di slot terpisah', () async {
    FlutterSecureStorage.setMockInitialValues({});
    final warga = SecureTokenStore();
    final staff = SecureTokenStore.staff();
    await warga.save(const AuthTokens(accessToken: 'w', refreshToken: 'wr'));
    await staff.save(const AuthTokens(accessToken: 's', refreshToken: 'sr'));

    expect((await SecureTokenStore().load())?.accessToken, 'w');
    final loaded = await SecureTokenStore.staff().load();
    expect(loaded?.accessToken, 's');
    expect(loaded?.staff, isTrue);

    await staff.clear();
    expect(await SecureTokenStore.staff().load(), isNull);
    expect(await SecureTokenStore().load(), isNotNull);
  });

  test('sesi pengurus versi lama dipindahkan dari slot warga', () async {
    FlutterSecureStorage.setMockInitialValues({
      'warga.accessToken': 'old-a',
      'warga.refreshToken': 'old-r',
      'auth.kind': 'staff',
    });

    expect(await SecureTokenStore().load(), isNull);
    final staff = await SecureTokenStore.staff().load();
    expect(staff?.accessToken, 'old-a');
    expect(staff?.refreshToken, 'old-r');
    expect(staff?.staff, isTrue);
  });
}
