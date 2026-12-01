import 'package:flutter/material.dart';
import 'package:flutter/services.dart';

/// Di shell utama (beranda warga / pengurus): Back tidak langsung menutup app.
/// 1) Kalau bukan tab pertama → pindah ke tab pertama.
/// 2) Di tab pertama → [onLeaveShell] bila ada (mis. pengurus → warga),
///    atau tekan Back lagi dalam 2 detik untuk keluar.
class RootBackScope extends StatefulWidget {
  const RootBackScope({
    super.key,
    required this.child,
    required this.atRootTab,
    required this.goToRootTab,
    this.onLeaveShell,
  });

  final Widget child;
  final bool atRootTab;
  final VoidCallback goToRootTab;

  /// Dipanggil sekali di tab root (menggantikan double-back keluar).
  /// Contoh: mode pengurus dengan sesi warga → pindah ke aplikasi warga.
  final Future<void> Function()? onLeaveShell;

  @override
  State<RootBackScope> createState() => _RootBackScopeState();
}

class _RootBackScopeState extends State<RootBackScope> {
  DateTime? _lastBack;

  Future<void> _onBack() async {
    if (!widget.atRootTab) {
      widget.goToRootTab();
      return;
    }
    final leave = widget.onLeaveShell;
    if (leave != null) {
      await leave();
      return;
    }
    final now = DateTime.now();
    final again =
        _lastBack != null &&
        now.difference(_lastBack!) < const Duration(seconds: 2);
    if (again) {
      await SystemNavigator.pop();
      return;
    }
    _lastBack = now;
    if (!mounted) return;
    ScaffoldMessenger.of(context)
      ..hideCurrentSnackBar()
      ..showSnackBar(
        const SnackBar(
          content: Text('Tekan sekali lagi untuk keluar'),
          duration: Duration(seconds: 2),
        ),
      );
  }

  @override
  Widget build(BuildContext context) {
    return PopScope(
      canPop: false,
      onPopInvokedWithResult: (didPop, _) {
        if (didPop) return;
        _onBack();
      },
      child: widget.child,
    );
  }
}
