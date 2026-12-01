import 'package:flutter/material.dart';

import '../../../../core/config/app_config.dart';
import '../../../../core/theme/app_colors.dart';
import '../../../../core/widgets/app_logo.dart';
import '../../../../core/widgets/form_parts.dart';

/// Kerangka auth Civic Prestige: kartu putih di atas surface soft (Stitch login).
class AuthCard extends StatelessWidget {
  const AuthCard({
    super.key,
    required this.title,
    required this.subtitle,
    required this.children,
    this.showLogo = true,
    this.badge,
    this.roleSwitcher,
  });

  final String title;
  final String subtitle;
  final List<Widget> children;
  final bool showLogo;
  final String? badge;
  final Widget? roleSwitcher;

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    return ColoredBox(
      color: AppColors.blueSurface,
      child: SafeArea(
        child: Center(
          child: SingleChildScrollView(
            padding: const EdgeInsets.symmetric(
              horizontal: AppColors.gutterMobile,
              vertical: AppColors.marginMobile,
            ),
            child: ConstrainedBox(
              constraints: const BoxConstraints(maxWidth: 440),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.stretch,
                children: [
                  if (showLogo) ...[
                    DecoratedBox(
                      decoration: BoxDecoration(
                        color: Colors.white,
                        borderRadius: BorderRadius.circular(AppColors.radiusCard),
                        border: AppColors.cardBorder,
                        boxShadow: AppColors.glassShadow,
                      ),
                      child: ClipRRect(
                        borderRadius: BorderRadius.circular(AppColors.radiusCard),
                        child: Stack(
                          children: [
                            Positioned(
                              top: -48,
                              right: -48,
                              child: Container(
                                width: 150,
                                height: 150,
                                decoration: BoxDecoration(
                                  shape: BoxShape.circle,
                                  color: AppColors.primaryFixed.withValues(
                                    alpha: 0.45,
                                  ),
                                ),
                              ),
                            ),
                            Positioned(
                              bottom: -52,
                              left: -52,
                              child: Container(
                                width: 150,
                                height: 150,
                                decoration: BoxDecoration(
                                  shape: BoxShape.circle,
                                  color: AppColors.redSoft.withValues(
                                    alpha: 0.5,
                                  ),
                                ),
                              ),
                            ),
                            Padding(
                              padding: const EdgeInsets.fromLTRB(24, 28, 24, 24),
                              child: Column(
                                children: [
                                  DecoratedBox(
                                    decoration: BoxDecoration(
                                      shape: BoxShape.circle,
                                      color: Colors.white,
                                      boxShadow: AppColors.cardShadow,
                                    ),
                                    // Emblem padat mengisi lingkaran — full lockup
                                    // di sini hanya terlihat kecil + area putih kosong.
                                    child: const Padding(
                                      padding: EdgeInsets.all(10),
                                      child: AppLogo(
                                        size: 72,
                                        compact: true,
                                      ),
                                    ),
                                  ),
                                  const SizedBox(height: 14),
                                  if (badge != null) ...[
                                    Container(
                                      padding: const EdgeInsets.symmetric(
                                        horizontal: 12,
                                        vertical: 5,
                                      ),
                                      decoration: BoxDecoration(
                                        color: AppColors.surfaceContainerHigh,
                                        borderRadius: BorderRadius.circular(
                                          AppColors.radiusCta,
                                        ),
                                      ),
                                      child: Row(
                                        mainAxisSize: MainAxisSize.min,
                                        children: [
                                          const Icon(
                                            Icons.verified,
                                            size: 15,
                                            color: AppColors.navy,
                                          ),
                                          const SizedBox(width: 6),
                                          Flexible(
                                            child: Text(
                                              badge!,
                                              style: theme
                                                  .textTheme.labelSmall
                                                  ?.copyWith(
                                                color: AppColors.muted,
                                                fontWeight: FontWeight.w600,
                                              ),
                                            ),
                                          ),
                                        ],
                                      ),
                                    ),
                                    const SizedBox(height: 12),
                                  ],
                                  Text(
                                    title,
                                    textAlign: TextAlign.center,
                                    style: theme.textTheme.headlineSmall
                                        ?.copyWith(
                                      fontWeight: FontWeight.w800,
                                      letterSpacing: -0.3,
                                    ),
                                  ),
                                  const SizedBox(height: 6),
                                  Text(
                                    subtitle,
                                    textAlign: TextAlign.center,
                                    style: theme.textTheme.bodyMedium?.copyWith(
                                      color: AppColors.muted,
                                      height: 1.4,
                                    ),
                                  ),
                                  const SizedBox(height: 10),
                                  Text(
                                    'PORTAL TERPADU PELAYANAN WARGA & PENGURUS',
                                    textAlign: TextAlign.center,
                                    style: theme.textTheme.labelMedium?.copyWith(
                                      color: AppColors.navy,
                                      fontWeight: FontWeight.w700,
                                      letterSpacing: 0.5,
                                      fontSize: 11,
                                    ),
                                  ),
                                ],
                              ),
                            ),
                          ],
                        ),
                      ),
                    ),
                    const SizedBox(height: 12),
                  ],
                  if (roleSwitcher != null) ...[
                    roleSwitcher!,
                    const SizedBox(height: 12),
                  ],
                  DecoratedBox(
                    decoration: BoxDecoration(
                      color: Colors.white,
                      borderRadius: BorderRadius.circular(AppColors.radiusCard),
                      border: AppColors.cardBorder,
                      boxShadow: AppColors.cardShadow,
                    ),
                    child: Padding(
                      padding: const EdgeInsets.fromLTRB(24, 24, 24, 24),
                      child: AutofillGroup(
                        child: Column(
                          crossAxisAlignment: CrossAxisAlignment.stretch,
                          children: [
                            if (!showLogo) ...[
                              Semantics(
                                header: true,
                                child: Text(
                                  title,
                                  style: theme.textTheme.headlineSmall?.copyWith(
                                    fontWeight: FontWeight.w700,
                                  ),
                                ),
                              ),
                              const SizedBox(height: 8),
                              Text(
                                subtitle,
                                style: theme.textTheme.bodyMedium?.copyWith(
                                  color: AppColors.muted,
                                  height: 1.45,
                                ),
                              ),
                              const SizedBox(height: 20),
                            ],
                            if (AppConfig.usesInsecureTransport) ...[
                              const NoticeBanner(
                                icon: Icons.science_outlined,
                                background: AppColors.primaryFixed,
                                foreground: AppColors.navy,
                                message:
                                    'Server uji (tanpa HTTPS). Gunakan data uji, bukan data asli warga.',
                              ),
                              const SizedBox(height: 16),
                            ],
                            ...children,
                          ],
                        ),
                      ),
                    ),
                  ),
                ],
              ),
            ),
          ),
        ),
      ),
    );
  }
}
