import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:google_fonts/google_fonts.dart';
import 'package:intl/date_symbol_data_local.dart';
import 'package:rewwin/app/app.dart';
import 'package:rewwin/app/app_services.dart';
import 'package:rewwin/core/network/api_client.dart';
import 'package:rewwin/core/network/token_store.dart';

import 'support/fake_adapter.dart';

void main() {
  setUpAll(() async {
    GoogleFonts.config.allowRuntimeFetching = false;
    await initializeDateFormatting('id_ID');
  });

  Future<FakeAdapter> pumpApp(WidgetTester tester) async {
    final adapter = FakeAdapter(
      (o) => const FakeResponse(401, {
        'code': 'UNAUTHORIZED',
        'message': 'No. HP/NIK atau password salah.',
      }),
    );
    final services = AppServices(
      api: ApiClient(
        baseUrl: 'http://test',
        tokens: MemoryTokenStore(),
        adapter: adapter,
      ),
    );
    tester.view
      ..physicalSize = const Size(1080, 2400)
      ..devicePixelRatio = 3;
    addTearDown(tester.view.reset);
    await tester.pumpWidget(RewwinApp(services: services));
    await services.session.bootstrap();
    await tester.pumpAndSettle();
    return adapter;
  }

  testWidgets('tanpa sesi tersimpan, aplikasi membuka halaman masuk', (
    tester,
  ) async {
    await pumpApp(tester);
    expect(find.text('No. WhatsApp terdaftar'), findsOneWidget);
    expect(find.text('Registrasi mandiri'), findsOneWidget);
  });

  testWidgets('masuk: validasi lokal lalu pesan error dari server', (
    tester,
  ) async {
    final adapter = await pumpApp(tester);
    final submit = find.widgetWithText(FilledButton, 'Masuk ke Sistem');

    await tester.ensureVisible(submit);
    await tester.tap(submit);
    await tester.pumpAndSettle();
    expect(find.text('No. HP atau NIK wajib diisi.'), findsOneWidget);
    expect(find.text('Kata sandi wajib diisi.'), findsOneWidget);
    expect(adapter.requests, isEmpty);

    await tester.enterText(find.byType(TextFormField).at(0), '081234567890');
    await tester.enterText(find.byType(TextFormField).at(1), 'salah123');
    await tester.ensureVisible(submit);
    await tester.tap(submit);
    await tester.pumpAndSettle();

    expect(adapter.requests.single.path, '/warga/auth/login');
    expect(find.text('No. HP/NIK atau password salah.'), findsOneWidget);
  });
}
