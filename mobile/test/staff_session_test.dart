import 'package:dio/dio.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:rewwin/core/network/api_client.dart';
import 'package:rewwin/core/network/token_store.dart';

import 'support/fake_adapter.dart';

void main() {
  test('login pengurus menyimpan token dari body /auth/mobile/login', () async {
    final adapter = FakeAdapter(
      (o) => const FakeResponse(200, {
        'accessToken': 'acc-1',
        'refreshToken': 'ref-1',
        'user': {'name': 'Budi'},
      }),
    );
    final api = ApiClient(
      baseUrl: 'https://rw.test/api/v1',
      tokens: MemoryTokenStore(),
      adapter: adapter,
    );

    final result = await api.staffLogin(
      ' budi ',
      'rahasia',
      deviceName: 'Android',
    );

    expect(result.tokens.accessToken, 'acc-1');
    expect(result.tokens.refreshToken, 'ref-1');
    expect(result.tokens.staff, isTrue);
    expect(result.user['name'], 'Budi');
    final req = adapter.requests.single;
    expect(req.path, '/auth/mobile/login');
    expect(req.data, {
      'identifier': 'budi',
      'password': 'rahasia',
      'deviceName': 'Android',
    });
  });

  test('refresh pengurus memakai body dan menyimpan token rotasi', () async {
    final tokens = MemoryTokenStore(
      const AuthTokens(accessToken: 'old', refreshToken: 'ref-1', staff: true),
    );
    final adapter = FakeAdapter((o) {
      if (o.path == '/auth/mobile/refresh') {
        return const FakeResponse(200, {
          'accessToken': 'new',
          'refreshToken': 'ref-2',
        });
      }
      return o.headers['Authorization'] == 'Bearer new'
          ? const FakeResponse(200, {'ok': true})
          : const FakeResponse(401, {'code': 'UNAUTHORIZED', 'message': 'x'});
    });
    final api = ApiClient(
      baseUrl: 'https://rw.test/api/v1',
      tokens: tokens,
      adapter: adapter,
    );

    final res = await api.getJson('/letters');

    expect(res['ok'], isTrue);
    final refresh = adapter.requests.firstWhere(
      (r) => r.path == '/auth/mobile/refresh',
    );
    expect(refresh.data, {'refreshToken': 'ref-1'});
    expect(tokens.current!.accessToken, 'new');
    expect(tokens.current!.refreshToken, 'ref-2');
    expect(tokens.current!.staff, isTrue);
    expect(adapter.count('/warga/auth/refresh'), 0);
    expect(adapter.count('/auth/refresh'), 0);
  });

  test('refresh pengurus tanpa refreshToken baru menghapus sesi', () async {
    final tokens = MemoryTokenStore(
      const AuthTokens(accessToken: 'old', refreshToken: 'ref-1', staff: true),
    );
    var expired = false;
    final api = ApiClient(
      baseUrl: 'https://rw.test/api/v1',
      tokens: tokens,
      adapter: FakeAdapter(
        (o) => o.path == '/auth/mobile/refresh'
            ? const FakeResponse(200, {'accessToken': 'new'})
            : const FakeResponse(401, {'code': 'UNAUTHORIZED', 'message': 'x'}),
      ),
    )..onSessionExpired = () => expired = true;

    await expectLater(api.getJson('/letters'), throwsA(anything));
    expect(tokens.current, isNull);
    expect(expired, isTrue);
  });

  test('logout pengurus mengirim refreshToken di body', () async {
    final adapter = FakeAdapter((o) => const FakeResponse(204));
    final api = ApiClient(
      baseUrl: 'https://rw.test/api/v1',
      tokens: MemoryTokenStore(),
      adapter: adapter,
    );
    await api.staffLogout('ref-9');
    final RequestOptions req = adapter.requests.single;
    expect(req.path, '/auth/mobile/logout');
    expect(req.data, {'refreshToken': 'ref-9'});
    expect(req.headers['Cookie'], isNull);
  });
}
