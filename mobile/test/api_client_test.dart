import 'package:dio/dio.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:rewwin/core/network/api_client.dart';
import 'package:rewwin/core/network/api_exception.dart';
import 'package:rewwin/core/network/token_store.dart';

import 'support/fake_adapter.dart';

const _old = AuthTokens(accessToken: 'old-access', refreshToken: 'old-refresh');

String? _bearer(RequestOptions o) => o.headers['Authorization'] as String?;

void main() {
  group('ApiClient refresh token', () {
    test(
      'request 401 bersamaan hanya memicu satu refresh lalu diulang',
      () async {
        final tokens = MemoryTokenStore(_old);
        final adapter = FakeAdapter((o) {
          if (o.path == '/warga/auth/refresh') {
            return const FakeResponse(200, {
              'accessToken': 'new-access',
              'refreshToken': 'new-refresh',
            });
          }
          return _bearer(o) == 'Bearer new-access'
              ? FakeResponse(200, {'path': o.path})
              : const FakeResponse(401, {
                  'code': 'UNAUTHORIZED',
                  'message': 'x',
                });
        });
        final api = ApiClient(
          baseUrl: 'http://test',
          tokens: tokens,
          adapter: adapter,
        );

        final results = await Future.wait([
          api.getJson('/warga/me'),
          api.getJson('/warga/home'),
          api.getJson('/warga/letters'),
        ]);

        expect(adapter.count('/warga/auth/refresh'), 1);
        expect(results.map((r) => r['path']), [
          '/warga/me',
          '/warga/home',
          '/warga/letters',
        ]);
        expect(tokens.current!.refreshToken, 'new-refresh');
      },
    );

    test(
      'refresh ditolak menghapus token dan memanggil onSessionExpired',
      () async {
        final tokens = MemoryTokenStore(_old);
        final adapter = FakeAdapter(
          (o) => const FakeResponse(401, {
            'code': 'UNAUTHORIZED',
            'message': 'Sesi tidak valid.',
          }),
        );
        final api = ApiClient(
          baseUrl: 'http://test',
          tokens: tokens,
          adapter: adapter,
        );
        var expired = 0;
        api.onSessionExpired = () => expired++;

        await expectLater(
          api.getJson('/warga/me'),
          throwsA(
            isA<ApiException>().having((e) => e.statusCode, 'status', 401),
          ),
        );
        expect(tokens.current, isNull);
        expect(expired, 1);
      },
    );

    test('request publik tidak membawa token dan tidak refresh', () async {
      final adapter = FakeAdapter(
        (o) => const FakeResponse(401, {
          'code': 'UNAUTHORIZED',
          'message': 'No. HP/NIK atau password salah.',
        }),
      );
      final api = ApiClient(
        baseUrl: 'http://test',
        tokens: MemoryTokenStore(_old),
        adapter: adapter,
      );

      await expectLater(
        api.postJson('/warga/auth/login', body: const {}, public: true),
        throwsA(
          isA<ApiException>().having((e) => e.code, 'code', 'UNAUTHORIZED'),
        ),
      );
      expect(_bearer(adapter.requests.single), isNull);
      expect(adapter.count('/warga/auth/refresh'), 0);
    });

    test('403 status akun memanggil onAccessStateChanged', () async {
      final adapter = FakeAdapter(
        (o) => const FakeResponse(403, {
          'code': 'VERIFICATION_PENDING',
          'message': 'Akun menunggu persetujuan RT.',
        }),
      );
      final api = ApiClient(
        baseUrl: 'http://test',
        tokens: MemoryTokenStore(_old),
        adapter: adapter,
      );
      String? code;
      api.onAccessStateChanged = (c) => code = c;

      await expectLater(
        api.getJson('/warga/letters'),
        throwsA(isA<ApiException>()),
      );
      expect(code, 'VERIFICATION_PENDING');
    });
  });

  group('ApiException', () {
    test('memetakan details validasi ke fieldErrors', () {
      final e = ApiException.fromResponse(422, {
        'code': 'VALIDATION_ERROR',
        'message': 'Periksa isian.',
        'details': [
          {'path': 'nik', 'message': 'NIK harus 16 digit.'},
        ],
      });
      expect(e.code, 'VALIDATION_ERROR');
      expect(e.fieldErrors['nik'], 'NIK harus 16 digit.');
    });

    test('membaca reason pendaftaran ditolak', () {
      final e = ApiException.fromResponse(403, {
        'code': 'REGISTRATION_REJECTED',
        'message': 'Pendaftaran ditolak.',
        'details': {'reason': 'NIK tidak sesuai KK.'},
      });
      expect(e.reason, 'NIK tidak sesuai KK.');
    });

    test('body unduhan berupa bytes tetap terbaca', () {
      final e = ApiException.fromResponse(
        404,
        '{"code":"NOT_FOUND","message":"Dokumen belum tersedia."}'.codeUnits,
      );
      expect(e.message, 'Dokumen belum tersedia.');
    });

    test('tanpa body memakai pesan bawaan per status', () {
      expect(ApiException.fromResponse(429, null).code, 'TOO_MANY_REQUESTS');
      expect(
        ApiException.fromResponse(503, null).message,
        contains('gangguan di server'),
      );
    });
  });

  test('nama berkas dari Content-Disposition', () {
    expect(
      fileNameFromDisposition('attachment; filename="SKD-0001.pdf"'),
      'SKD-0001.pdf',
    );
    expect(
      fileNameFromDisposition(
        "attachment; filename*=UTF-8''Surat%20Domisili.pdf",
      ),
      'Surat Domisili.pdf',
    );
    expect(fileNameFromDisposition(null), isNull);
  });
}
