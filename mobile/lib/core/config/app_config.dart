import 'package:flutter/foundation.dart';

/// Konfigurasi build lewat `--dart-define`.
///
/// ```sh
/// flutter run --dart-define=API_BASE_URL=https://api.contoh.id/api/v1
/// ```
abstract final class AppConfig {
  static const apiBaseUrl = String.fromEnvironment(
    'API_BASE_URL',
    defaultValue: 'http://10.0.2.2:4000/api/v1',
  );

  static bool get usesInsecureTransport => apiBaseUrl.startsWith('http://');

  /// Origin dashboard (tautan "Buka dashboard" di akun pengurus).
  /// Override: `--dart-define=DASHBOARD_ORIGIN=https://…`
  static const dashboardOriginOverride = String.fromEnvironment(
    'DASHBOARD_ORIGIN',
  );

  static String get dashboardOrigin => dashboardOriginOverride.isNotEmpty
      ? dashboardOriginOverride
      : Uri.parse(apiBaseUrl).origin;

  /// Nama perangkat untuk `deviceName` saat login pengurus (maks. 80 di server).
  static String get deviceName {
    if (kIsWeb) return 'PWA';
    return switch (defaultTargetPlatform) {
      TargetPlatform.android => 'Android',
      TargetPlatform.iOS => 'iOS',
      _ => 'App',
    };
  }
}
