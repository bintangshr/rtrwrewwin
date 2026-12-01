import 'package:flutter/material.dart';

/// Soft opacity pulse matching Stitch `animate-pulse` (kept per product request).
class CivicPulse extends StatefulWidget {
  const CivicPulse({super.key, required this.child, this.period = const Duration(milliseconds: 1400)});

  final Widget child;
  final Duration period;

  @override
  State<CivicPulse> createState() => _CivicPulseState();
}

class _CivicPulseState extends State<CivicPulse>
    with SingleTickerProviderStateMixin {
  late final AnimationController _controller = AnimationController(
    vsync: this,
    duration: widget.period,
  )..repeat(reverse: true);

  @override
  void dispose() {
    _controller.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    return FadeTransition(
      opacity: Tween<double>(begin: 0.55, end: 1).animate(
        CurvedAnimation(parent: _controller, curve: Curves.easeInOut),
      ),
      child: widget.child,
    );
  }
}
