import 'package:flutter/material.dart';

import '../theme/app_colors.dart';
import 'civic_pulse.dart';

/// Tombol lingkaran tanpa splash kotak (Material clip ke CircleBorder).
class CivicCircleButton extends StatelessWidget {
  const CivicCircleButton({
    super.key,
    required this.onPressed,
    required this.child,
    this.size = 56,
    this.color = AppColors.red,
    this.shadows,
    this.pulse = false,
    this.tooltip,
  });

  final VoidCallback? onPressed;
  final Widget child;
  final double size;
  final Color color;
  final List<BoxShadow>? shadows;
  final bool pulse;
  final String? tooltip;

  @override
  Widget build(BuildContext context) {
    final enabled = onPressed != null;
    final button = Material(
      color: enabled ? color : color.withValues(alpha: 0.45),
      shape: const CircleBorder(),
      clipBehavior: Clip.antiAlias,
      elevation: 0,
      child: InkWell(
        onTap: onPressed,
        customBorder: const CircleBorder(),
        child: SizedBox(
          width: size,
          height: size,
          child: Center(child: pulse ? CivicPulse(child: child) : child),
        ),
      ),
    );

    final decorated = DecoratedBox(
      decoration: BoxDecoration(
        shape: BoxShape.circle,
        boxShadow: shadows ?? AppColors.sosGlow,
      ),
      child: button,
    );

    if (tooltip == null) return decorated;
    return Tooltip(message: tooltip!, child: decorated);
  }
}
