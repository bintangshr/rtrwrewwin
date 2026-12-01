import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:rewwin/app/app_services.dart';
import 'package:rewwin/core/network/api_exception.dart';
import 'package:rewwin/core/widgets/async_view.dart';

void main() {
  testWidgets('sinyal refreshOn memuat ulang data tanpa ditarik', (
    tester,
  ) async {
    final signal = RefreshSignal();
    var calls = 0;
    await tester.pumpWidget(
      MaterialApp(
        home: Scaffold(
          body: AsyncView<int>(
            load: () async => ++calls,
            refreshOn: signal,
            builder: (context, value, _) => Text('nilai $value'),
          ),
        ),
      ),
    );
    await tester.pumpAndSettle();
    expect(find.text('nilai 1'), findsOneWidget);

    signal.ping();
    await tester.pumpAndSettle();
    expect(find.text('nilai 2'), findsOneWidget);
  });

  testWidgets('muat ulang dari sinyal yang gagal tidak memunculkan snackbar', (
    tester,
  ) async {
    final signal = RefreshSignal();
    var fail = false;
    await tester.pumpWidget(
      MaterialApp(
        home: Scaffold(
          body: AsyncView<String>(
            load: () async {
              if (fail) {
                throw const ApiException(
                  statusCode: 0,
                  code: 'NETWORK',
                  message: 'Tidak ada koneksi',
                );
              }
              return 'data lama';
            },
            refreshOn: signal,
            builder: (context, value, _) => Text(value),
          ),
        ),
      ),
    );
    await tester.pumpAndSettle();

    fail = true;
    signal.ping();
    await tester.pumpAndSettle();
    expect(find.text('data lama'), findsOneWidget);
    expect(find.byType(SnackBar), findsNothing);
  });
}
