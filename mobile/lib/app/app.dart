import 'package:flutter/material.dart';
import 'package:flutter_localizations/flutter_localizations.dart';
import 'package:go_router/go_router.dart';

import '../core/theme/app_theme.dart';
import '../features/account/domain/session_controller.dart';
import 'app_router.dart';
import 'app_services.dart';

class RewwinApp extends StatefulWidget {
  const RewwinApp({super.key, required this.services});

  final AppServices services;

  @override
  State<RewwinApp> createState() => _RewwinAppState();
}

class _RewwinAppState extends State<RewwinApp> {
  late final GoRouter _router = buildRouter(widget.services.session);
  late final AppLifecycleListener _lifecycle;

  @override
  void initState() {
    super.initState();
    widget.services.push?.start(_router);
    // Push yang masuk saat aplikasi di latar belakang tidak memperbarui badge.
    _lifecycle = AppLifecycleListener(onResume: _onResume);
  }

  void _onResume() {
    final services = widget.services;
    if (services.session.status == SessionStatus.signedIn) {
      services.dataChanged.ping();
      if (services.session.hasWarga) services.notifications.refreshUnread();
      if (services.session.hasStaff) {
        services.notifications.refreshStaffUnread();
      }
      // Status persetujuan / izin pengurus bisa berubah saat di latar belakang.
      services.session.refreshProfile().catchError((Object _) {});
    }
  }

  @override
  void dispose() {
    _lifecycle.dispose();
    _router.dispose();
    widget.services.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final services = widget.services;
    return AppScope(
      services: services,
      child: SessionScope(
        session: services.session,
        child: MaterialApp.router(
          debugShowCheckedModeBanner: false,
          title: 'Rewwin RW 8',
          theme: buildRewwinTheme(),
          locale: const Locale('id', 'ID'),
          supportedLocales: const [Locale('id', 'ID')],
          localizationsDelegates: GlobalMaterialLocalizations.delegates,
          routerConfig: _router,
        ),
      ),
    );
  }
}
