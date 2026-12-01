import 'package:flutter_test/flutter_test.dart';
import 'package:rewwin/core/network/api_client.dart';
import 'package:rewwin/core/network/mode_store.dart';
import 'package:rewwin/core/network/token_store.dart';
import 'package:rewwin/features/account/data/account_repository.dart';
import 'package:rewwin/features/account/domain/session_controller.dart';

import 'support/fake_adapter.dart';

const _wargaMe = {
  'mustChangePassword': false,
  'approval': {'status': 'APPROVED'},
  'household': {'headName': 'Budi'},
};

const _staffMe = {
  'name': 'Budi',
  'role': 'RW_ADMIN',
  'modules': ['letters', 'emergencies'],
};

const _wargaTokens = AuthTokens(accessToken: 'w', refreshToken: 'wr');
const _staffTokens = AuthTokens(
  accessToken: 's',
  refreshToken: 'sr',
  staff: true,
);

({
  SessionController session,
  FakeAdapter adapter,
  ApiClient api,
  ApiClient staffApi,
  MemoryModeStore modes,
})
_setup({AuthTokens? warga, AuthTokens? staff, MemoryModeStore? modes}) {
  final adapter = FakeAdapter(
    (o) => switch (o.path) {
      '/warga/me' => const FakeResponse(200, _wargaMe),
      '/me' => const FakeResponse(200, _staffMe),
      _ => const FakeResponse(204),
    },
  );
  final api = ApiClient(
    baseUrl: 'https://rw.test/api/v1',
    tokens: MemoryTokenStore(warga),
    adapter: adapter,
  );
  final staffApi = ApiClient(
    baseUrl: 'https://rw.test/api/v1',
    tokens: MemoryTokenStore(staff),
    adapter: adapter,
  );
  final modeStore = modes ?? MemoryModeStore();
  final session = SessionController(
    api: api,
    account: AccountRepository(api),
    staffApi: staffApi,
    modeStore: modeStore,
  );
  return (
    session: session,
    adapter: adapter,
    api: api,
    staffApi: staffApi,
    modes: modeStore,
  );
}

void main() {
  test(
    'dua sesi tersimpan: dimuat bersamaan, tampilan warga dulu',
    () async {
      final t = _setup(warga: _wargaTokens, staff: _staffTokens);
      await t.session.bootstrap();

      expect(t.session.status, SessionStatus.signedIn);
      expect(t.session.hasWarga, isTrue);
      expect(t.session.hasStaff, isTrue);
      expect(t.session.isStaff, isFalse);
      expect(t.adapter.count('/warga/me'), 1);
      expect(t.adapter.count('/me'), 1);
    },
  );

  test('hanya sesi warga: tampilan warga', () async {
    final t = _setup(warga: _wargaTokens);
    await t.session.bootstrap();
    expect(t.session.isStaff, isFalse);
    expect(t.session.hasStaff, isFalse);
  });

  test('pindah tampilan hanya ke sesi yang ada', () async {
    final t = _setup(staff: _staffTokens);
    await t.session.bootstrap();
    t.session.switchMode(SessionMode.warga);
    expect(t.session.isStaff, isTrue);
  });

  test(
    'keluar dari pengurus: sesi warga tetap, pindah ke tampilan warga',
    () async {
      final t = _setup(warga: _wargaTokens, staff: _staffTokens);
      await t.session.bootstrap();
      t.session.switchMode(SessionMode.staff);

      await t.session.logout();
      await pumpEventQueue();

      expect(t.session.status, SessionStatus.signedIn);
      expect(t.session.hasStaff, isFalse);
      expect(t.session.isStaff, isFalse);
      expect(t.session.hasWarga, isTrue);
      expect(t.staffApi.tokens.current, isNull);
      expect(t.api.tokens.current, isNotNull);
      expect(t.adapter.count('/auth/mobile/logout'), 1);
      expect(t.adapter.count('/warga/auth/logout'), 0);
    },
  );

  test(
    'mode pengurus diingat: bootstrap tidak memaksa balik ke warga',
    () async {
      final modes = MemoryModeStore();
      final t = _setup(
        warga: _wargaTokens,
        staff: _staffTokens,
        modes: modes,
      );
      await t.session.bootstrap();
      expect(t.session.isStaff, isFalse);

      t.session.switchMode(SessionMode.staff);
      await pumpEventQueue();
      expect(await modes.load(), SessionMode.staff);

      final again = _setup(
        warga: _wargaTokens,
        staff: _staffTokens,
        modes: modes,
      );
      await again.session.bootstrap();
      expect(again.session.isStaff, isTrue);
      expect(again.session.hasStaff, isTrue);
    },
  );

  test('sesi pengurus kedaluwarsa tidak mengeluarkan sesi warga', () async {
    final t = _setup(warga: _wargaTokens, staff: _staffTokens);
    await t.session.bootstrap();

    t.staffApi.onSessionExpired?.call();

    expect(t.session.status, SessionStatus.signedIn);
    expect(t.session.hasWarga, isTrue);
    expect(t.session.isStaff, isFalse);
    expect(t.session.notice, contains('pengurus'));
  });

  test(
    'menautkan akun warga dari mode pengurus tidak pindah tampilan',
    () async {
      final adapter = FakeAdapter(
        (o) => switch (o.path) {
          '/warga/auth/login' => const FakeResponse(200, {
            'accessToken': 'w',
            'refreshToken': 'wr',
          }),
          '/warga/me' => const FakeResponse(200, _wargaMe),
          '/me' => const FakeResponse(200, _staffMe),
          _ => const FakeResponse(204),
        },
      );
      final api = ApiClient(
        baseUrl: 'https://rw.test/api/v1',
        tokens: MemoryTokenStore(),
        adapter: adapter,
      );
      final staffApi = ApiClient(
        baseUrl: 'https://rw.test/api/v1',
        tokens: MemoryTokenStore(_staffTokens),
        adapter: adapter,
      );
      final session = SessionController(
        api: api,
        account: AccountRepository(api),
        staffApi: staffApi,
      );
      await session.bootstrap();

      await session.login('081234567890', 'rahasia', switchTo: false);

      expect(session.hasWarga, isTrue);
      expect(session.isStaff, isTrue);
      expect(api.tokens.current?.accessToken, 'w');
    },
  );
}
