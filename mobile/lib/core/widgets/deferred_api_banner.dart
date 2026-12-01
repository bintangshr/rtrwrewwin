import 'package:flutter/material.dart';

import '../theme/app_colors.dart';
import 'form_parts.dart';

/// Banner jujur untuk modul shell yang belum terhubung API.
class DeferredModuleNotice extends StatelessWidget {
  const DeferredModuleNotice({
    super.key,
    this.message =
        'Modul ini masih pratinjau — data dan unggahan belum aktif. '
        'Hubungi pengurus RT untuk urusan yang mendesak.',
  });

  final String message;

  @override
  Widget build(BuildContext context) {
    return NoticeBanner(
      icon: Icons.construction_outlined,
      background: AppColors.primaryFixed,
      foreground: AppColors.navy,
      message: message,
    );
  }
}

/// Chip status singkat di samping judul stub.
class DeferredBadge extends StatelessWidget {
  const DeferredBadge({super.key, this.label = 'Segera hadir'});

  final String label;

  @override
  Widget build(BuildContext context) {
    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 4),
      decoration: BoxDecoration(
        color: AppColors.primaryFixed,
        borderRadius: BorderRadius.circular(999),
        border: Border.all(color: AppColors.navy.withValues(alpha: 0.2)),
      ),
      child: Text(
        label,
        style: Theme.of(context).textTheme.labelSmall?.copyWith(
          color: AppColors.navy,
          fontWeight: FontWeight.w800,
        ),
      ),
    );
  }
}

/// Kartu list/placeholder untuk modul yang belum punya payload.
class DeferredPlaceholderCard extends StatelessWidget {
  const DeferredPlaceholderCard({
    super.key,
    required this.title,
    this.subtitle,
    this.trailing,
    this.onTap,
    this.child,
  });

  final String title;
  final String? subtitle;
  final Widget? trailing;
  final VoidCallback? onTap;
  final Widget? child;

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    return Padding(
      padding: const EdgeInsets.only(bottom: 10),
      child: DecoratedBox(
        decoration: BoxDecoration(
          color: Colors.white,
          borderRadius: BorderRadius.circular(AppColors.radiusCard),
          border: AppColors.cardBorder,
          boxShadow: AppColors.cardShadow,
        ),
        child: Material(
          color: Colors.transparent,
          child: InkWell(
            onTap: onTap,
            borderRadius: BorderRadius.circular(AppColors.radiusCard),
            child: Padding(
              padding: const EdgeInsets.all(16),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.stretch,
                children: [
                  Row(
                    children: [
                      Expanded(
                        child: Column(
                          crossAxisAlignment: CrossAxisAlignment.start,
                          children: [
                            Text(
                              title,
                              style: theme.textTheme.titleMedium?.copyWith(
                                fontWeight: FontWeight.w700,
                              ),
                            ),
                            if (subtitle != null) ...[
                              const SizedBox(height: 4),
                              Text(
                                subtitle!,
                                style: theme.textTheme.bodyMedium?.copyWith(
                                  color: AppColors.muted,
                                ),
                              ),
                            ],
                          ],
                        ),
                      ),
                      ?trailing,
                    ],
                  ),
                  if (child != null) ...[
                    const SizedBox(height: 12),
                    child!,
                  ],
                ],
              ),
            ),
          ),
        ),
      ),
    );
  }
}
