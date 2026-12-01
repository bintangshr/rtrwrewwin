import 'package:flutter/foundation.dart';
import 'package:flutter/material.dart';
import 'package:intl/date_symbol_data_local.dart';

import 'app/app.dart';
import 'app/app_services.dart';
import 'core/config/app_config.dart';

Future<void> main() async {
  WidgetsFlutterBinding.ensureInitialized();
  if (kReleaseMode && AppConfig.usesInsecureTransport) {
    throw StateError(
      'Build rilis wajib --dart-define=API_BASE_URL=https://... (HTTP hanya untuk debug).',
    );
  }
  await initializeDateFormatting('id_ID');
  final services = AppServices.create();
  runApp(RewwinApp(services: services));
  services.session.bootstrap();
}
