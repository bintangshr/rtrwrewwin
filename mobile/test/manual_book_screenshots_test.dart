import 'dart:io';
import 'dart:typed_data';
import 'dart:ui' as ui;

import 'package:dio/dio.dart';
import 'package:flutter/material.dart';
import 'package:flutter/rendering.dart';
import 'package:flutter_secure_storage/flutter_secure_storage.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:google_fonts/google_fonts.dart';
import 'package:intl/date_symbol_data_local.dart';
import 'package:rewwin/app/app.dart';
import 'package:rewwin/app/app_services.dart';
import 'package:rewwin/core/network/api_client.dart';
import 'package:rewwin/core/network/token_store.dart';

import 'support/fake_adapter.dart';

const _shotDir = '/Users/chon/be_perumahan-1/docs/uat/screenshots';

const _emptyPaged = {
  'data': <Map<String, dynamic>>[],
  'meta': {
    'page': 1,
    'pageSize': 20,
    'total': 0,
    'unread': 0,
    'active': 0,
    'waitingForMe': 0,
  },
};

const _wargaMe = {
  'mustChangePassword': false,
  'approval': 'APPROVED',
  'householdLocked': false,
  'household': {
    'id': 'hh-demo',
    'rt': {'code': 'RT 01'},
    'headName': 'Andi Warga',
    'nikMasked': '3515***********001',
    'phone': '+6281230000001',
    'houseNo': '12',
    'street': 'Jl. Melati',
    'residenceStatus': 'OWNED',
    'memberCount': 1,
    'completeness': {'complete': true, 'missing': <Map<String, dynamic>>[]},
    'kkNumberMasked': '3515***********001',
    'headDob': '1988-01-15',
    'job': 'Karyawan',
    'hasKtp': true,
    'members': <Map<String, dynamic>>[],
  },
};

const _ketuaMe = {
  'name': 'Siti Ketua RW',
  'role': 'RW_ADMIN',
  'position': 'KETUA',
  'title': 'Ketua RW 08',
  'mustChangePassword': false,
  'hasActiveSignature': true,
  'modules': [
    'dashboard',
    'letters',
    'announcements',
    'complaints',
    'emergencies',
    'security',
  ],
  'permissions': <String>[],
  'rt': null,
};

late Map<String, dynamic> _staffUser;

const _satpamMe = {
  'name': 'Budi Satpam',
  'role': 'SECURITY',
  'position': 'KEAMANAN',
  'title': 'Satpam',
  'mustChangePassword': false,
  'hasActiveSignature': false,
  'modules': ['emergencies'],
  'permissions': <String>[],
};

Map<String, Object> _onDuty() {
  final start = DateTime.now().toUtc().subtract(const Duration(hours: 1));
  final end = DateTime.now().toUtc().add(const Duration(hours: 7));
  final shift = {
    'id': 'shift-demo',
    'guard': {
      'id': 'g1',
      'name': 'Budi Satpam',
      'phone': '+628111000111',
      'active': true,
    },
    'startsAt': start.toIso8601String(),
    'endsAt': end.toIso8601String(),
    'allRts': true,
    'rts': <Map<String, dynamic>>[],
    'note': null,
  };
  return {
    'at': DateTime.now().toUtc().toIso8601String(),
    'current': [shift],
    'next': <Map<String, dynamic>>[],
  };
}

Map<String, Object> _dutyMe() {
  final duty = _onDuty();
  return {
    'onDuty': true,
    'shift': (duty['current'] as List).first,
  };
}

FakeResponse _api(RequestOptions o) {
  final path = o.path;
  final data = o.data;
  if (path == '/warga/auth/rts') {
    return const FakeResponse(200, {
      'rw': {'name': 'RW 08'},
      'data': [
        {'id': 'rt-01', 'code': 'RT 01', 'name': 'Melati'},
        {'id': 'rt-02', 'code': 'RT 02', 'name': 'Mawar'},
      ],
    });
  }
  if (path == '/warga/auth/login') {
    return const FakeResponse(200, {
      'accessToken': 'warga-access',
      'refreshToken': 'warga-refresh',
      'mustChangePassword': false,
      'approval': 'APPROVED',
    });
  }
  if (path == '/auth/mobile/login') {
    final identifier = data is Map ? '${data['identifier']}' : '';
    _staffUser = Map<String, dynamic>.from(
      identifier.contains('0801') ? _satpamMe : _ketuaMe,
    );
    return FakeResponse(200, {
      'accessToken': 'staff-access',
      'refreshToken': 'staff-refresh',
      'user': _staffUser,
    });
  }
  if (path == '/warga/me') return const FakeResponse(200, _wargaMe);
  if (path == '/me') return FakeResponse(200, _staffUser);
  if (path == '/warga/home') {
    return const FakeResponse(200, {
      'registration': {'status': 'APPROVED'},
      'household': {
        'name': 'Andi Warga',
        'rt': 'RT 01',
        'houseNo': '12',
        'complete': true,
        'missing': <Map<String, dynamic>>[],
      },
      'letters': {'inProgress': 0, 'needFix': 0, 'done': 0},
      'complaints': {'open': 0},
      'announcements': {'unread': 0},
      'notifications': {'unread': 0},
    });
  }
  if (path == '/warga/security/on-duty') {
    return FakeResponse(200, _onDuty());
  }
  if (path == '/security/me') return FakeResponse(200, _dutyMe());
  if (path == '/security/shifts') {
    return FakeResponse(200, {
      'data': _onDuty()['current'],
      'meta': {'page': 1, 'pageSize': 20, 'total': 1},
    });
  }
  if (path == '/warga/rt') {
    return const FakeResponse(200, {
      'rt': {'code': 'RT 01'},
      'rw': {
        'name': 'RW 08',
        'kelurahan': 'Wedoro',
        'kecamatan': 'Waru',
        'kota': 'Sidoarjo',
      },
      'officers': [
        {
          'label': 'Ketua RT 01',
          'name': 'Pak RT',
          'phone': '+6281230000099',
          'whatsappUrl': 'https://wa.me/6281230000099',
        },
      ],
    });
  }
  if (path == '/warga/letters' ||
      path == '/warga/letter-templates' ||
      path == '/warga/notifications' ||
      path == '/warga/announcements' ||
      path == '/warga/complaints' ||
      path == '/warga/emergencies' ||
      path == '/letters' ||
      path == '/emergencies' ||
      path == '/announcements' ||
      path == '/complaints' ||
      path == '/me/notifications') {
    return const FakeResponse(200, _emptyPaged);
  }
  if (o.method == 'GET') return const FakeResponse(200, _emptyPaged);
  return const FakeResponse(204);
}

void main() {
  setUpAll(() async {
    TestWidgetsFlutterBinding.ensureInitialized();
    FlutterSecureStorage.setMockInitialValues({});
    GoogleFonts.config.allowRuntimeFetching = false;
    await initializeDateFormatting('id_ID');
    await _loadManualFonts();
  });

  testWidgets('ambil screenshot alur mobile untuk buku manual', (tester) async {
    final previousOnError = FlutterError.onError;
    FlutterError.onError = (details) {
      final text = details.exceptionAsString();
      if (text.contains('ListTile background color') ||
          text.contains('A RenderFlex overflowed')) {
        return;
      }
      previousOnError?.call(details);
    };
    addTearDown(() => FlutterError.onError = previousOnError);

    Directory(_shotDir).createSync(recursive: true);
    _staffUser = Map<String, dynamic>.from(_ketuaMe);

    final adapter = FakeAdapter(_api);
    final services = AppServices(
      api: ApiClient(
        baseUrl: 'http://test/api/v1',
        tokens: MemoryTokenStore(),
        adapter: adapter,
      ),
      staffApi: ApiClient(
        baseUrl: 'http://test/api/v1',
        tokens: MemoryTokenStore(),
        adapter: adapter,
      ),
    );
    tester.view
      ..physicalSize = const Size(412, 915)
      ..devicePixelRatio = 1;
    addTearDown(tester.view.reset);

    await tester.pumpWidget(RewwinApp(services: services));
    await services.session.bootstrap();
    await _settle(tester);
    expect(find.text('No. WhatsApp terdaftar'), findsOneWidget);
    await _save(tester, '12-app-login-warga.png');

    await tester.ensureVisible(find.text('Registrasi mandiri'));
    await tester.tap(find.text('Registrasi mandiri'));
    await _settle(tester);
    expect(find.text('Nama kepala keluarga'), findsOneWidget);
    await _save(tester, '14-app-register.png');

    await tester.tap(find.byIcon(Icons.arrow_back));
    await _settle(tester);
    await tester.ensureVisible(find.text('Lupa password?'));
    await tester.tap(find.text('Lupa password?'));
    await _settle(tester);
    expect(find.text('Atur ulang password'), findsOneWidget);
    await _save(tester, '15-app-lupa-password.png');

    await tester.tap(find.byIcon(Icons.arrow_back));
    await _settle(tester);
    await tester.ensureVisible(find.text('Satpam'));
    await tester.tap(find.text('Satpam'));
    await _settle(tester);
    await tester.tap(find.text('Satpam'));
    await _settle(tester);
    expect(find.text('No. HP'), findsWidgets);
    await _save(tester, '16-app-login-satpam.png');

    await tester.tap(find.text('Saya warga, kembali'));
    await _settle(tester);

    await tester.enterText(find.byType(TextFormField).at(0), '081230000001');
    await tester.enterText(find.byType(TextFormField).at(1), 'RewwinClient1');
    await tester.tap(find.widgetWithText(FilledButton, 'Masuk ke Sistem'));
    await _settle(tester);
    expect(find.text('Beranda'), findsWidgets);
    await _save(tester, '17-app-warga-beranda.png');

    await tester.tap(find.text('Surat'));
    await _settle(tester);
    expect(find.text('Ajukan surat'), findsWidgets);
    await _save(tester, '18-app-warga-surat.png');

    await tester.tap(find.text('Iuran'));
    await _settle(tester);
    expect(find.text('Iuran RT ke Kas RW'), findsOneWidget);
    await _save(tester, '19-app-warga-iuran.png');

    await tester.tap(find.text('Akun'));
    await _settle(tester);
    await tester.ensureVisible(find.text('Data KK & tempat tinggal'));
    expect(find.text('Data KK & tempat tinggal'), findsOneWidget);
    await _save(tester, '20-app-warga-akun.png');

    await tester.tap(find.byTooltip('Buka formulir SOS (belum terkirim)'));
    await _settle(tester);
    await _save(tester, '21-app-warga-sos.png');

    await tester.tap(find.byType(BackButton));
    await _settle(tester);
    await tester.ensureVisible(find.text('Satpam bertugas'));
    await tester.tap(find.text('Satpam bertugas'));
    await _settle(tester);
    expect(find.text('Satpam yang sedang jaga'), findsOneWidget);
    await _save(tester, '22-app-warga-satpam.png');

    await tester.tap(find.byType(BackButton));
    await _settle(tester);
    await tester.ensureVisible(find.text('Keluar dari akun'));
    await tester.tap(find.text('Keluar dari akun'));
    await _settle(tester);
    await tester.tap(find.widgetWithText(FilledButton, 'Keluar'));
    await _settle(tester);

    await tester.tap(find.text('Satpam'));
    await _settle(tester);
    await tester.enterText(find.byType(TextFormField).at(0), '081200000801');
    await tester.enterText(find.byType(TextFormField).at(1), 'RewwinClient1');
    await tester.tap(find.widgetWithText(FilledButton, 'Masuk ke Sistem'));
    await _settle(tester);
    expect(find.text('Darurat'), findsWidgets);
    await _save(tester, '23-app-satpam-darurat.png');

    await tester.tap(find.text('Jadwal'));
    await _settle(tester);
    expect(find.text('Jadwal jaga Anda'), findsOneWidget);
    await _save(tester, '24-app-satpam-jadwal.png');

    await tester.tap(find.text('Akun'));
    await _settle(tester);
    expect(find.text('Profil satpam'), findsOneWidget);
    await _save(tester, '25-app-satpam-akun.png');

    await tester.ensureVisible(find.text('Keluar dari akun satpam'));
    await tester.tap(find.text('Keluar dari akun satpam'));
    await _settle(tester);
    await tester.tap(find.widgetWithText(FilledButton, 'Keluar'));
    await _settle(tester);

    await tester.tap(find.text('Pengurus'));
    await _settle(tester);
    await tester.enterText(find.byType(TextFormField).at(0), '081200000800');
    await tester.enterText(find.byType(TextFormField).at(1), 'RewwinClient1');
    await tester.tap(find.widgetWithText(FilledButton, 'Masuk ke Sistem'));
    await _settle(tester);
    expect(find.text('Surat'), findsWidgets);
    await _save(tester, '26-app-pengurus-surat.png');

    await tester.tap(find.text('Darurat'));
    await _settle(tester);
    expect(find.text('Peringatan darurat se-RW'), findsOneWidget);
    await _save(tester, '27-app-pengurus-darurat.png');
  }, skip: Platform.environment['MANUAL_SHOTS'] != '1');
}

Future<void> _loadManualFonts() async {
  Future<void> family(String name, String path) async {
    final bytes = await File(path).readAsBytes();
    await ui.loadFontFromList(Uint8List.fromList(bytes), fontFamily: name);
  }

  const dir = '/tmp/rw08-fonts';
  const mapped = {
    'PlusJakartaSans_regular': '$dir/PlusJakartaSans-Regular.ttf',
    'PlusJakartaSans_500': '$dir/PlusJakartaSans-Medium.ttf',
    'PlusJakartaSans_600': '$dir/PlusJakartaSans-SemiBold.ttf',
    'PlusJakartaSans_700': '$dir/PlusJakartaSans-Bold.ttf',
    'PlusJakartaSans_800': '$dir/PlusJakartaSans-ExtraBold.ttf',
    'PlusJakartaSans': '$dir/PlusJakartaSans-Regular.ttf',
    'Inter_regular': '$dir/Inter-Regular.ttf',
    'Inter_500': '$dir/Inter-Medium.ttf',
    'Inter_600': '$dir/Inter-SemiBold.ttf',
    'Inter_700': '$dir/Inter-Bold.ttf',
    'Inter': '$dir/Inter-Regular.ttf',
  };
  for (final entry in mapped.entries) {
    await family(entry.key, entry.value);
  }
  await family(
    'MaterialIcons',
    '/Users/chon/flutter/bin/cache/artifacts/material_fonts/MaterialIcons-Regular.otf',
  );
}

Future<void> _settle(WidgetTester tester) async {
  await tester.pump();
  for (var i = 0; i < 20; i++) {
    await tester.pump(const Duration(milliseconds: 50));
  }
}

Future<void> _save(WidgetTester tester, String name) async {
  await tester.runAsync(() async {
    for (final element in find.byType(Image).evaluate()) {
      final widget = element.widget as Image;
      await precacheImage(widget.image, element);
    }
  });
  await tester.pump();
  await tester.runAsync(() async {
    final boundary = tester.renderObject<RenderRepaintBoundary>(
      find.byType(RepaintBoundary).first,
    );
    final image = await boundary.toImage(pixelRatio: 2);
    final bytes = await image.toByteData(format: ui.ImageByteFormat.png);
    File('$_shotDir/$name').writeAsBytesSync(bytes!.buffer.asUint8List());
  });
}
