import 'package:flutter/material.dart';

import '../../theme/app_colors.dart';

/// Membatasi lebar konten di web agar tetap terasa seperti app HP.
class AppViewport extends StatelessWidget {
  const AppViewport({super.key, required this.child, this.maxWidth = 720});

  final Widget child;
  final double maxWidth;

  @override
  Widget build(BuildContext context) {
    return ColoredBox(
      color: AppColors.blueSurface,
      child: Align(
        alignment: Alignment.topCenter,
        child: ConstrainedBox(
          constraints: BoxConstraints(maxWidth: maxWidth),
          child: child,
        ),
      ),
    );
  }
}
