import 'package:flutter/material.dart';

import '../../../../app/app_services.dart';
import '../../../../core/theme/app_colors.dart';
import '../../../../core/widgets/app_logo.dart';
import '../../../../core/widgets/app_states.dart';

class SplashScreen extends StatelessWidget {
  const SplashScreen({super.key});

  @override
  Widget build(BuildContext context) {
    final session = SessionScope.of(context);
    final error = session.bootstrapError;
    final theme = Theme.of(context);
    return Scaffold(
      backgroundColor: AppColors.blueSurface,
      body: Center(
        child: SingleChildScrollView(
          padding: const EdgeInsets.all(24),
          child: ConstrainedBox(
            constraints: const BoxConstraints(maxWidth: 360),
            child: DecoratedBox(
              decoration: BoxDecoration(
                color: Colors.white,
                borderRadius: BorderRadius.circular(AppColors.radiusCard),
                boxShadow: AppColors.cardShadow,
              ),
              child: Padding(
                padding: const EdgeInsets.fromLTRB(24, 32, 24, 28),
                child: Column(
                  mainAxisSize: MainAxisSize.min,
                  children: [
                    const AppLogo(size: 88, showWordmark: false),
                    const SizedBox(height: 16),
                    Text(
                      'Sistem Digital RW 08 Rewwin',
                      textAlign: TextAlign.center,
                      style: theme.textTheme.titleLarge?.copyWith(
                        color: AppColors.navy,
                        fontWeight: FontWeight.w700,
                      ),
                    ),
                    const SizedBox(height: 6),
                    Text(
                      'Wisma Waru Indah · Portal warga & pengurus',
                      textAlign: TextAlign.center,
                      style: theme.textTheme.bodyMedium?.copyWith(
                        color: AppColors.muted,
                      ),
                    ),
                    const SizedBox(height: 24),
                    if (error == null)
                      const AppLoadingState(
                        label: 'Menyiapkan layanan warga…',
                        compact: true,
                      )
                    else
                      AppErrorState(
                        message: error,
                        onRetry: session.bootstrap,
                      ),
                  ],
                ),
              ),
            ),
          ),
        ),
      ),
    );
  }
}
