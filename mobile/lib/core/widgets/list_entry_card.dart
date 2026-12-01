import 'package:flutter/material.dart';

import '../theme/app_colors.dart';

class IconWell extends StatelessWidget {
  const IconWell({
    super.key,
    required this.icon,
    this.color,
    this.background,
    this.size = 48,
    this.iconSize = 22,
    this.radius = AppColors.radiusWell,
  });

  final IconData icon;
  final Color? color;
  final Color? background;
  final double size;
  final double iconSize;
  final double radius;

  @override
  Widget build(BuildContext context) {
    final fg = color ?? AppColors.navy;
    final isPill = radius >= size / 2;
    return Container(
      width: size,
      height: size,
      decoration: BoxDecoration(
        color: background ?? AppColors.primaryFixed.withValues(alpha: 0.55),
        shape: isPill ? BoxShape.circle : BoxShape.rectangle,
        borderRadius: isPill ? null : BorderRadius.circular(radius),
      ),
      child: Icon(icon, color: fg, size: iconSize),
    );
  }
}

/// Kartu list dengan icon-well — shadow-only, radius 24.
class ListEntryCard extends StatelessWidget {
  const ListEntryCard({
    super.key,
    required this.icon,
    required this.title,
    this.subtitle,
    this.trailing,
    this.onTap,
    this.iconColor,
    this.iconBackground,
    this.emphasizedTitle = false,
    this.highlight = false,
    this.margin = const EdgeInsets.only(bottom: 12),
    this.padding = const EdgeInsets.fromLTRB(16, 16, 14, 16),
  });

  final IconData icon;
  final String title;
  final Widget? subtitle;
  final Widget? trailing;
  final VoidCallback? onTap;
  final Color? iconColor;
  final Color? iconBackground;
  final bool emphasizedTitle;
  final bool highlight;
  final EdgeInsetsGeometry margin;
  final EdgeInsetsGeometry padding;

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    return Padding(
      padding: margin,
      child: DecoratedBox(
        decoration: BoxDecoration(
          color: highlight
              ? AppColors.primaryFixed.withValues(alpha: 0.45)
              : Colors.white,
          borderRadius: BorderRadius.circular(AppColors.radiusCard),
          border: highlight ? null : AppColors.cardBorder,
          boxShadow: AppColors.cardShadow,
        ),
        child: Material(
          color: Colors.transparent,
          borderRadius: BorderRadius.circular(AppColors.radiusCard),
          clipBehavior: Clip.antiAlias,
          child: InkWell(
            onTap: onTap,
            child: Padding(
              padding: padding,
              child: Row(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  IconWell(
                    icon: icon,
                    color: iconColor,
                    background: iconBackground,
                  ),
                  const SizedBox(width: 14),
                  Expanded(
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Text(
                          title,
                          style: theme.textTheme.titleMedium?.copyWith(
                            fontWeight: emphasizedTitle
                                ? FontWeight.w700
                                : FontWeight.w600,
                          ),
                        ),
                        if (subtitle != null) ...[
                          const SizedBox(height: 4),
                          DefaultTextStyle(
                            style: theme.textTheme.bodyMedium!.copyWith(
                              color: AppColors.muted,
                              height: 1.4,
                            ),
                            child: subtitle!,
                          ),
                        ],
                      ],
                    ),
                  ),
                  if (trailing != null) ...[
                    const SizedBox(width: 8),
                    trailing!,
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
