import 'package:flutter/material.dart';

import '../theme/app_colors.dart';

/// Chip pilihan dengan kontras aman: permukaan gelap → teks/ikon putih.
class CivicSelectChip extends StatelessWidget {
  const CivicSelectChip({
    super.key,
    required this.label,
    required this.selected,
    required this.onSelected,
    this.icon,
    this.selectedColor = AppColors.navy,
  });

  final String label;
  final bool selected;
  final ValueChanged<bool> onSelected;
  final IconData? icon;
  final Color selectedColor;

  @override
  Widget build(BuildContext context) {
    final bg = selected ? selectedColor : AppColors.surfaceContainer;
    final fg = selected ? AppColors.onDark : AppColors.ink;

    return Material(
      color: bg,
      borderRadius: BorderRadius.circular(AppColors.radiusCta),
      clipBehavior: Clip.antiAlias,
      child: InkWell(
        onTap: () => onSelected(!selected),
        borderRadius: BorderRadius.circular(AppColors.radiusCta),
        child: Padding(
          padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 10),
          child: Row(
            mainAxisSize: MainAxisSize.min,
            children: [
              if (icon != null) ...[
                Icon(icon, size: 16, color: fg),
                const SizedBox(width: 6),
              ],
              Text(
                label,
                style: Theme.of(context).textTheme.labelMedium?.copyWith(
                  color: fg,
                  fontWeight: FontWeight.w700,
                ),
              ),
            ],
          ),
        ),
      ),
    );
  }
}
