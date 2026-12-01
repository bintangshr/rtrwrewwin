import 'package:flutter/foundation.dart';
import 'package:flutter/services.dart';
import 'package:flutter/widgets.dart';

/// Mencegah tangkapan layar & pratinjau di daftar aplikasi terbaru selama
/// [child] tampil (Android `FLAG_SECURE`). Platform lain diabaikan.
class SecureScreen extends StatefulWidget {
  const SecureScreen({super.key, required this.child});

  final Widget child;

  static const _channel = MethodChannel('rewwin/secure_screen');
  static int _active = 0;

  static bool get _supported =>
      !kIsWeb && defaultTargetPlatform == TargetPlatform.android;

  static Future<void> _set(bool enabled) async {
    try {
      await _channel.invokeMethod<void>(enabled ? 'enable' : 'disable');
    } on PlatformException catch (e) {
      debugPrint('FLAG_SECURE gagal diatur: ${e.message}');
    } on MissingPluginException {
      // Tes widget & build tanpa MainActivity kustom.
    }
  }

  @override
  State<SecureScreen> createState() => _SecureScreenState();
}

class _SecureScreenState extends State<SecureScreen> {
  @override
  void initState() {
    super.initState();
    if (SecureScreen._supported && SecureScreen._active++ == 0) {
      SecureScreen._set(true);
    }
  }

  @override
  void dispose() {
    if (SecureScreen._supported && --SecureScreen._active == 0) {
      SecureScreen._set(false);
    }
    super.dispose();
  }

  @override
  Widget build(BuildContext context) => widget.child;
}
