import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:go_router/go_router.dart';
import 'package:rewwin/app/app_router.dart';
import 'package:rewwin/app/leave_page.dart';

GoRouter _router({required String initial}) {
  return GoRouter(
    initialLocation: initial,
    routes: [
      GoRoute(
        path: AppRoutes.home,
        builder: (_, _) => const Scaffold(body: Text('beranda')),
      ),
      GoRoute(
        path: AppRoutes.household,
        builder: (_, _) => Scaffold(
          body: Builder(
            builder: (context) => TextButton(
              onPressed: () => leavePage(context, result: true),
              child: const Text('simpan'),
            ),
          ),
        ),
      ),
    ],
  );
}

void main() {
  testWidgets('leavePage pop jika ada halaman di bawahnya', (tester) async {
    final router = GoRouter(
      initialLocation: AppRoutes.home,
      routes: [
        GoRoute(
          path: AppRoutes.home,
          builder: (_, _) => Scaffold(
            body: Builder(
              builder: (context) => TextButton(
                onPressed: () => context.push(AppRoutes.household),
                child: const Text('buka'),
              ),
            ),
          ),
        ),
        GoRoute(
          path: AppRoutes.household,
          builder: (_, _) => Scaffold(
            body: Builder(
              builder: (context) => TextButton(
                onPressed: () => leavePage(context, result: true),
                child: const Text('simpan'),
              ),
            ),
          ),
        ),
      ],
    );
    await tester.pumpWidget(MaterialApp.router(routerConfig: router));
    await tester.tap(find.text('buka'));
    await tester.pumpAndSettle();
    expect(find.text('simpan'), findsOneWidget);

    await tester.tap(find.text('simpan'));
    await tester.pumpAndSettle();
    expect(find.text('buka'), findsOneWidget);
    expect(find.text('simpan'), findsNothing);
  });

  testWidgets('leavePage ke beranda jika form adalah rute satu-satunya', (
    tester,
  ) async {
    final router = _router(initial: AppRoutes.household);
    await tester.pumpWidget(MaterialApp.router(routerConfig: router));
    expect(find.text('simpan'), findsOneWidget);

    await tester.tap(find.text('simpan'));
    await tester.pumpAndSettle();
    expect(find.text('beranda'), findsOneWidget);
    expect(find.text('simpan'), findsNothing);
  });
}
