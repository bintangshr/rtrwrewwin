import 'package:flutter/material.dart';

import '../theme/app_colors.dart';
import 'civic_circle_button.dart';

class CivicNavItem {
  const CivicNavItem({
    required this.label,
    required this.icon,
    required this.selectedIcon,
  });

  final String label;
  final IconData icon;
  final IconData selectedIcon;
}

/// Bottom nav Stitch: 4 tab + FAB SOS mengambang tanpa splash/clip kotak.
class CivicBottomNav extends StatelessWidget {
  const CivicBottomNav({
    super.key,
    required this.items,
    required this.selectedIndex,
    required this.onSelect,
    required this.onSos,
    this.sosLabel = 'DARURAT',
    this.showSos = true,
  });

  final List<CivicNavItem> items;
  final int selectedIndex;
  final ValueChanged<int> onSelect;
  final VoidCallback onSos;
  final String sosLabel;
  final bool showSos;

  static const double barHeight = 72;
  /// Diameter tombol SOS — cukup menonjol di antara 4 tab.
  static const double fabSize = 68;
  /// Seberapa jauh FAB naik di atas garis bar (~setengah diameter).
  static const double fabOverhang = 34;

  /// Padding bawah list di tab shell warga.
  ///
  /// Dengan SOS, [Scaffold.extendBody] sudah memasukkan tinggi nav ke
  /// `MediaQuery.padding.bottom`. Jangan ditambah [barHeight] lagi.
  /// Tanpa SOS, body sudah dipotong di atas NavigationBar.
  static double contentClearance(
    BuildContext context, {
    required bool withSosFab,
    double extra = 12,
  }) {
    if (!withSosFab) return extra;
    return MediaQuery.paddingOf(context).bottom + extra;
  }

  /// Padding bawah halaman yang di-push (bukan tab shell).
  static double pageClearance(BuildContext context, {double extra = 16}) {
    return extra + MediaQuery.paddingOf(context).bottom;
  }

  /// Padding bawah daftar di shell pengurus (tanpa extendBody).
  static double staffContentClearance(
    BuildContext context, {
    double extra = 12,
  }) {
    return extra;
  }

  @override
  Widget build(BuildContext context) {
    assert(
      !showSos || items.length == 4,
      'CivicBottomNav expects 4 side items when SOS is shown',
    );
    final bottom = MediaQuery.paddingOf(context).bottom;
    final left = showSos ? items.sublist(0, 2) : items;
    final right = showSos ? items.sublist(2) : const <CivicNavItem>[];

    return SizedBox(
      height: barHeight + bottom + (showSos ? fabOverhang : 0),
      child: Stack(
        clipBehavior: Clip.none,
        alignment: Alignment.bottomCenter,
        children: [
          Positioned(
            left: 0,
            right: 0,
            bottom: 0,
            child: DecoratedBox(
              decoration: BoxDecoration(
                color: Colors.white.withValues(alpha: 0.96),
                border: Border(
                  top: BorderSide(
                    color: AppColors.outline.withValues(alpha: 0.4),
                  ),
                ),
                boxShadow: [
                  BoxShadow(
                    color: AppColors.ink.withValues(alpha: 0.09),
                    blurRadius: 24,
                    offset: const Offset(0, -6),
                  ),
                ],
              ),
              child: Padding(
                padding: EdgeInsets.only(bottom: bottom),
                child: SizedBox(
                  height: barHeight,
                  child: Padding(
                    padding: const EdgeInsets.symmetric(horizontal: 4),
                    child: Row(
                      children: [
                        for (var i = 0; i < left.length; i++)
                          Expanded(
                            child: _NavTile(
                              item: left[i],
                              selected: selectedIndex == i,
                              onTap: () => onSelect(i),
                            ),
                          ),
                        if (showSos)
                          SizedBox(
                            width: fabSize + 16,
                            child: Align(
                              alignment: Alignment.bottomCenter,
                              child: Padding(
                                padding: const EdgeInsets.only(bottom: 8),
                                child: Text(
                                  sosLabel,
                                  style: Theme.of(context)
                                      .textTheme
                                      .labelSmall
                                      ?.copyWith(
                                    color: AppColors.red,
                                    fontWeight: FontWeight.w800,
                                    fontSize: 11,
                                    letterSpacing: 0.5,
                                  ),
                                ),
                              ),
                            ),
                          ),
                        for (var i = 0; i < right.length; i++)
                          Expanded(
                            child: _NavTile(
                              item: right[i],
                              selected: selectedIndex == left.length + i,
                              onTap: () => onSelect(left.length + i),
                            ),
                          ),
                      ],
                    ),
                  ),
                ),
              ),
            ),
          ),
          if (showSos)
            Positioned(
              // Tengah FAB sedikit di atas tepi atas bar.
              bottom: bottom + barHeight - (fabSize / 2) + 2,
              child: CivicCircleButton(
                onPressed: onSos,
                size: fabSize,
                pulse: true,
                tooltip: 'Buka formulir SOS (belum terkirim)',
                child: const Icon(
                  Icons.sos_rounded,
                  color: Colors.white,
                  size: 34,
                ),
              ),
            ),
        ],
      ),
    );
  }
}

class _NavTile extends StatelessWidget {
  const _NavTile({
    required this.item,
    required this.selected,
    required this.onTap,
  });

  final CivicNavItem item;
  final bool selected;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) {
    final color = selected ? AppColors.navy : AppColors.muted;
    return InkWell(
      onTap: onTap,
      borderRadius: BorderRadius.circular(16),
      splashColor: AppColors.primaryFixed.withValues(alpha: 0.4),
      child: Column(
        mainAxisAlignment: MainAxisAlignment.center,
        children: [
          AnimatedContainer(
            duration: const Duration(milliseconds: 180),
            padding: const EdgeInsets.all(7),
            decoration: BoxDecoration(
              color: selected
                  ? AppColors.primaryFixed.withValues(alpha: 0.65)
                  : Colors.transparent,
              shape: BoxShape.circle,
            ),
            child: Icon(
              selected ? item.selectedIcon : item.icon,
              size: 22,
              color: color,
            ),
          ),
          const SizedBox(height: 2),
          Text(
            item.label,
            maxLines: 1,
            overflow: TextOverflow.ellipsis,
            style: Theme.of(context).textTheme.labelSmall?.copyWith(
              color: color,
              fontWeight: selected ? FontWeight.w800 : FontWeight.w500,
              fontSize: 11,
            ),
          ),
        ],
      ),
    );
  }
}
