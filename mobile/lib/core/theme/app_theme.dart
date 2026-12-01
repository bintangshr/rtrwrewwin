import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:google_fonts/google_fonts.dart';

import 'app_colors.dart';

ThemeData buildRewwinTheme() {
  final jakarta = GoogleFonts.plusJakartaSansTextTheme();
  final inter = GoogleFonts.interTextTheme();
  final scheme =
      ColorScheme.fromSeed(
        seedColor: AppColors.navy,
        brightness: Brightness.light,
      ).copyWith(
        primary: AppColors.navy,
        onPrimary: AppColors.onDark,
        primaryContainer: AppColors.primaryContainer,
        onPrimaryContainer: AppColors.primaryFixedDim,
        secondary: AppColors.red,
        onSecondary: AppColors.onDark,
        secondaryContainer: AppColors.redContainer,
        onSecondaryContainer: AppColors.onDark,
        tertiary: AppColors.success,
        onTertiary: AppColors.onDark,
        tertiaryContainer: AppColors.successSoft,
        onTertiaryContainer: AppColors.success,
        surface: AppColors.blueSurface,
        surfaceContainerLowest: Colors.white,
        surfaceContainerLow: AppColors.surfaceContainerLow,
        surfaceContainer: AppColors.surfaceContainer,
        surfaceContainerHigh: AppColors.surfaceContainerHigh,
        surfaceContainerHighest: AppColors.surfaceContainerHighest,
        error: AppColors.error,
        onSurface: AppColors.ink,
        onSurfaceVariant: AppColors.muted,
        outline: AppColors.outlineStrong,
        outlineVariant: AppColors.outline,
      );

  final ctaShape = RoundedRectangleBorder(
    borderRadius: BorderRadius.circular(AppColors.radiusCta),
  );
  final ctaText = GoogleFonts.inter(
    fontSize: 14,
    fontWeight: FontWeight.w600,
    color: AppColors.onDark,
    height: 20 / 14,
  );

  return ThemeData(
    useMaterial3: true,
    colorScheme: scheme,
    scaffoldBackgroundColor: AppColors.blueSurface,
    textTheme: jakarta.copyWith(
      displaySmall: jakarta.displaySmall?.copyWith(
        fontSize: 28,
        fontWeight: FontWeight.w800,
        letterSpacing: -0.4,
        height: 36 / 28,
        color: AppColors.ink,
      ),
      headlineSmall: jakarta.headlineSmall?.copyWith(
        fontSize: 22,
        fontWeight: FontWeight.w700,
        letterSpacing: -0.2,
        height: 30 / 22,
        color: AppColors.ink,
      ),
      titleLarge: jakarta.titleLarge?.copyWith(
        fontSize: 18,
        fontWeight: FontWeight.w600,
        height: 26 / 18,
        color: AppColors.ink,
      ),
      titleMedium: jakarta.titleMedium?.copyWith(
        fontSize: 16,
        fontWeight: FontWeight.w600,
        color: AppColors.ink,
      ),
      bodyLarge: jakarta.bodyLarge?.copyWith(
        fontSize: 16,
        height: 24 / 16,
        color: AppColors.ink,
      ),
      bodyMedium: jakarta.bodyMedium?.copyWith(
        fontSize: 14,
        height: 22 / 14,
        color: AppColors.ink,
      ),
      labelLarge: inter.labelLarge?.copyWith(
        fontSize: 14,
        fontWeight: FontWeight.w600,
        height: 20 / 14,
      ),
      labelMedium: inter.labelMedium?.copyWith(
        fontSize: 12,
        fontWeight: FontWeight.w600,
        height: 16 / 12,
      ),
      labelSmall: inter.labelSmall?.copyWith(
        fontSize: 11,
        fontWeight: FontWeight.w500,
        height: 14 / 11,
      ),
    ),
    appBarTheme: AppBarTheme(
      backgroundColor: AppColors.blueSurface.withValues(alpha: 0.85),
      foregroundColor: AppColors.navy,
      elevation: 0,
      scrolledUnderElevation: 0,
      centerTitle: false,
      toolbarHeight: 64,
      systemOverlayStyle: SystemUiOverlayStyle.dark,
      titleTextStyle: GoogleFonts.plusJakartaSans(
        fontSize: 18,
        fontWeight: FontWeight.w600,
        color: AppColors.navy,
        letterSpacing: -0.2,
      ),
      iconTheme: const IconThemeData(color: AppColors.ink, size: 22),
      actionsIconTheme: const IconThemeData(color: AppColors.muted, size: 22),
    ),
    cardTheme: CardThemeData(
      color: Colors.white,
      elevation: 0,
      margin: EdgeInsets.zero,
      shadowColor: AppColors.ink.withValues(alpha: 0.08),
      surfaceTintColor: Colors.transparent,
      shape: RoundedRectangleBorder(
        borderRadius: BorderRadius.circular(AppColors.radiusCard),
      ),
    ),
    inputDecorationTheme: InputDecorationTheme(
      filled: true,
      fillColor: AppColors.surfaceContainerLow,
      contentPadding: const EdgeInsets.symmetric(horizontal: 16, vertical: 16),
      border: OutlineInputBorder(
        borderRadius: BorderRadius.circular(AppColors.radiusInput),
        borderSide: BorderSide.none,
      ),
      enabledBorder: OutlineInputBorder(
        borderRadius: BorderRadius.circular(AppColors.radiusInput),
        borderSide: BorderSide.none,
      ),
      focusedBorder: OutlineInputBorder(
        borderRadius: BorderRadius.circular(AppColors.radiusInput),
        borderSide: const BorderSide(color: AppColors.navy, width: 2),
      ),
      labelStyle: GoogleFonts.inter(
        color: AppColors.ink,
        fontSize: 12,
        fontWeight: FontWeight.w600,
      ),
      hintStyle: TextStyle(color: AppColors.outlineStrong, fontSize: 14),
    ),
    elevatedButtonTheme: ElevatedButtonThemeData(
      style: ElevatedButton.styleFrom(
        backgroundColor: AppColors.navy,
        foregroundColor: AppColors.onDark,
        disabledForegroundColor: AppColors.onDark.withValues(alpha: 0.7),
        minimumSize: const Size(48, 50),
        elevation: 0,
        shape: ctaShape,
        textStyle: ctaText,
      ),
    ),
    filledButtonTheme: FilledButtonThemeData(
      style: FilledButton.styleFrom(
        backgroundColor: AppColors.navy,
        foregroundColor: AppColors.onDark,
        disabledForegroundColor: AppColors.onDark.withValues(alpha: 0.7),
        disabledBackgroundColor: AppColors.navy.withValues(alpha: 0.45),
        minimumSize: const Size(48, 50),
        shape: ctaShape,
        textStyle: ctaText,
      ),
    ),
    checkboxTheme: CheckboxThemeData(
      fillColor: WidgetStateProperty.resolveWith((states) {
        if (states.contains(WidgetState.selected)) return AppColors.navy;
        return Colors.transparent;
      }),
      checkColor: const WidgetStatePropertyAll(AppColors.onDark),
      side: const BorderSide(color: AppColors.outlineStrong, width: 1.5),
    ),
    switchTheme: SwitchThemeData(
      thumbColor: WidgetStateProperty.resolveWith((states) {
        if (states.contains(WidgetState.selected)) return AppColors.onDark;
        return Colors.white;
      }),
      trackColor: WidgetStateProperty.resolveWith((states) {
        if (states.contains(WidgetState.selected)) return AppColors.navy;
        return AppColors.outline;
      }),
    ),
    outlinedButtonTheme: OutlinedButtonThemeData(
      style: OutlinedButton.styleFrom(
        foregroundColor: AppColors.navy,
        minimumSize: const Size(48, 48),
        backgroundColor: AppColors.surfaceContainerLow,
        side: BorderSide.none,
        shape: ctaShape,
        textStyle: GoogleFonts.inter(
          fontSize: 14,
          fontWeight: FontWeight.w600,
        ),
      ),
    ),
    textButtonTheme: TextButtonThemeData(
      style: TextButton.styleFrom(
        foregroundColor: AppColors.navy,
        textStyle: GoogleFonts.inter(
          fontSize: 12,
          fontWeight: FontWeight.w600,
        ),
      ),
    ),
    segmentedButtonTheme: SegmentedButtonThemeData(
      style: ButtonStyle(
        foregroundColor: WidgetStateProperty.resolveWith((states) {
          if (states.contains(WidgetState.selected)) return AppColors.onDark;
          return AppColors.muted;
        }),
        backgroundColor: WidgetStateProperty.resolveWith((states) {
          if (states.contains(WidgetState.selected)) return AppColors.navy;
          return Colors.transparent;
        }),
        iconColor: WidgetStateProperty.resolveWith((states) {
          if (states.contains(WidgetState.selected)) return AppColors.onDark;
          return AppColors.muted;
        }),
        side: const WidgetStatePropertyAll(BorderSide.none),
        shape: WidgetStatePropertyAll(
          RoundedRectangleBorder(
            borderRadius: BorderRadius.circular(AppColors.radiusCta),
          ),
        ),
        textStyle: WidgetStatePropertyAll(
          GoogleFonts.inter(fontSize: 12, fontWeight: FontWeight.w600),
        ),
      ),
    ),
    // Stadium — cocok FAB.extended ("Tambah"); CircleBorder memotong label.
    floatingActionButtonTheme: FloatingActionButtonThemeData(
      backgroundColor: AppColors.navy,
      foregroundColor: AppColors.onDark,
      elevation: 2,
      extendedPadding: const EdgeInsets.symmetric(horizontal: 20),
      shape: const StadiumBorder(),
    ),
    navigationBarTheme: NavigationBarThemeData(
      backgroundColor: Colors.white.withValues(alpha: 0.9),
      elevation: 0,
      height: 80,
      indicatorColor: Colors.transparent,
      labelBehavior: NavigationDestinationLabelBehavior.alwaysShow,
      labelTextStyle: WidgetStateProperty.resolveWith((states) {
        final selected = states.contains(WidgetState.selected);
        return GoogleFonts.inter(
          fontSize: 10,
          fontWeight: selected ? FontWeight.w700 : FontWeight.w500,
          color: selected ? AppColors.navy : AppColors.muted,
        );
      }),
      iconTheme: WidgetStateProperty.resolveWith((states) {
        final selected = states.contains(WidgetState.selected);
        return IconThemeData(
          size: 24,
          color: selected ? AppColors.navy : AppColors.muted,
        );
      }),
    ),
    chipTheme: ChipThemeData(
      backgroundColor: AppColors.surfaceContainer,
      selectedColor: AppColors.navy,
      disabledColor: AppColors.neutralSoft,
      secondarySelectedColor: AppColors.navy,
      // Idle: gelap di permukaan terang. Terpilih: putih di navy (lihat CivicSelectChip).
      labelStyle: GoogleFonts.inter(
        fontSize: 12,
        fontWeight: FontWeight.w600,
        color: AppColors.ink,
      ),
      secondaryLabelStyle: GoogleFonts.inter(
        fontSize: 12,
        fontWeight: FontWeight.w700,
        color: AppColors.onDark,
      ),
      padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 8),
      shape: RoundedRectangleBorder(
        borderRadius: BorderRadius.circular(AppColors.radiusCta),
        side: BorderSide.none,
      ),
      side: BorderSide.none,
      checkmarkColor: AppColors.onDark,
      showCheckmark: false,
      deleteIconColor: AppColors.muted,
      // Default idle; selected chips harus pakai CivicSelectChip (onDark).
      iconTheme: const IconThemeData(color: AppColors.ink, size: 16),
    ),
    snackBarTheme: SnackBarThemeData(
      behavior: SnackBarBehavior.floating,
      backgroundColor: AppColors.ink,
      contentTextStyle: GoogleFonts.plusJakartaSans(
        color: AppColors.onDark,
        fontSize: 14,
        fontWeight: FontWeight.w500,
      ),
      actionTextColor: AppColors.primaryFixed,
      shape: RoundedRectangleBorder(
        borderRadius: BorderRadius.circular(AppColors.radiusInput),
      ),
    ),
    dividerTheme: const DividerThemeData(
      color: AppColors.outline,
      thickness: 1,
      space: 1,
    ),
  );
}
