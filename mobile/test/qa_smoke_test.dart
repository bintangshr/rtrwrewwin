import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:google_fonts/google_fonts.dart';
import 'package:intl/date_symbol_data_local.dart';
import 'package:rewwin/app/app_router.dart';
import 'package:rewwin/core/network/api_client.dart';
import 'package:rewwin/core/network/token_store.dart';
import 'package:rewwin/core/theme/app_theme.dart';
import 'package:rewwin/features/account/data/account_repository.dart';
import 'package:rewwin/features/account/domain/account_models.dart';
import 'package:rewwin/features/account/domain/session_controller.dart';
import 'package:rewwin/features/billing/presentation/iuran_hub_screen.dart';
import 'package:rewwin/features/billing/presentation/iuran_pay_screen.dart';
import 'package:rewwin/features/billing/presentation/staff_billing_screen.dart';
import 'package:rewwin/features/residents/presentation/staff_residents_book_screen.dart';
import 'package:rewwin/features/security/domain/shift_models.dart';
import 'package:rewwin/features/security/presentation/cctv_stub_screen.dart';
import 'package:rewwin/features/security/presentation/duty_widgets.dart';

/// QA smoke: shell UI deferred + redirect rules (uji coba tanpa BE palsu).
void main() {
  setUpAll(() async {
    GoogleFonts.config.allowRuntimeFetching = false;
    await initializeDateFormatting('id_ID');
  });

  SessionController signedIn({Approval approval = Approval.approved}) {
    final api = ApiClient(baseUrl: 'http://test', tokens: MemoryTokenStore());
    return SessionController(api: api, account: AccountRepository(api))
      ..status = SessionStatus.signedIn
      ..profile = WargaProfile(
        mustChangePassword: false,
        approval: approval,
        householdLocked: false,
        household: Household.fromJson(const {}),
      );
  }

  test('redirect: shell iuran/cctv/satpam butuh approved', () {
    final pending = signedIn(approval: Approval.pending);
    expect(resolveRedirect(pending, AppRoutes.iuran), AppRoutes.home);
    expect(resolveRedirect(pending, AppRoutes.cctv), AppRoutes.home);
    expect(resolveRedirect(pending, AppRoutes.satpam), AppRoutes.home);

    final ok = signedIn();
    expect(resolveRedirect(ok, AppRoutes.iuran), isNull);
    expect(resolveRedirect(ok, AppRoutes.iuranPay), isNull);
    expect(resolveRedirect(ok, AppRoutes.cctv), isNull);
    expect(resolveRedirect(ok, AppRoutes.satpam), isNull);
    expect(resolveRedirect(ok, AppRoutes.announcements), isNull);
  });

  test('redirect: belum login → login?from= untuk shell baru', () {
    final out = signedIn()..status = SessionStatus.signedOut;
    out.profile = null;
    expect(
      resolveRedirect(out, AppRoutes.iuran),
      '${AppRoutes.login}?from=%2Fiuran',
    );
    expect(
      resolveRedirect(out, AppRoutes.satpam),
      '${AppRoutes.login}?from=%2Fsatpam',
    );
  });

  Future<void> pumpScreen(WidgetTester tester, Widget screen) async {
    tester.view
      ..physicalSize = const Size(1080, 2400)
      ..devicePixelRatio = 3;
    addTearDown(tester.view.reset);
    await tester.pumpWidget(
      MaterialApp(
        theme: buildRewwinTheme(),
        home: screen,
      ),
    );
    await tester.pumpAndSettle();
  }

  testWidgets('UI shell iuran hub + bayar tampil tanpa crash', (tester) async {
    await pumpScreen(tester, const IuranHubScreen());
    expect(find.text('Unggah bukti — segera hadir'), findsOneWidget);
    expect(find.text('Iuran RT ke Kas RW'), findsOneWidget);

    await pumpScreen(tester, const IuranPayScreen());
    expect(find.textContaining('Konfirmasi'), findsWidgets);
    expect(find.textContaining('struk'), findsWidgets);
  });

  testWidgets('UI shell satpam + cctv + bendahara + buku warga', (tester) async {
    await pumpScreen(
      tester,
      Scaffold(
        body: OnDutyCard(
          duty: WargaOnDuty.fromJson({
            'at': '2026-10-21T16:00:00.000Z',
            'current': [
              {
                'id': 'sh1',
                'guard': {'name': 'Joko Satpam', 'phone': '+628111'},
                'startsAt': '2026-10-21T15:00:00.000Z',
                'endsAt': '2026-10-21T23:00:00.000Z',
                'allRts': true,
                'rts': <Map<String, dynamic>>[],
              },
            ],
            'next': <Map<String, dynamic>>[],
          }),
        ),
      ),
    );
    expect(find.text('SATPAM BERTUGAS'), findsOneWidget);
    expect(find.text('Joko Satpam'), findsWidgets);

    await pumpScreen(tester, const CctvStubScreen());
    expect(find.text('Stream belum terhubung'), findsOneWidget);

    await pumpScreen(tester, const StaffBillingScreen());
    expect(find.text('Setujui & kwitansi'), findsOneWidget);

    await pumpScreen(tester, const StaffResidentsBookScreen());
    expect(find.textContaining('master KK per RT'), findsOneWidget);
  });
}
