import 'package:flutter/material.dart';

/// Rewwin Civic Prestige tokens (Stitch DESIGN.md).
abstract final class AppColors {
  /// Primary `#003178` — brand actions, headers, active tabs.
  static const navy = Color(0xFF003178);
  static const navyDeep = Color(0xFF001945);
  static const navyInk = Color(0xFF003178);
  static const primaryContainer = Color(0xFF0D47A1);
  static const primaryFixed = Color(0xFFD9E2FF);
  static const primaryFixedDim = Color(0xFFB0C6FF);

  /// Soft surfaces from MD3 civic palette.
  static const blueSoft = Color(0xFFD9E2FF);
  static const blueSurface = Color(0xFFFAF8FF);
  static const surfaceContainer = Color(0xFFEAEDFF);
  static const surfaceContainerLow = Color(0xFFF2F3FF);
  static const surfaceContainerHigh = Color(0xFFE2E7FF);
  static const surfaceContainerHighest = Color(0xFFDAE2FD);

  /// Civic crimson — SOS, alerts, urgent CTAs.
  static const red = Color(0xFFBB0318);
  static const redContainer = Color(0xFFDF2A2E);
  static const redSoft = Color(0xFFFFDAD6);

  static const ink = Color(0xFF131B2E);
  static const muted = Color(0xFF434652);
  /// Teks/ikon di atas permukaan gelap (navy, crimson, ink, hitam).
  static const onDark = Color(0xFFFFFFFF);
  static const outline = Color(0xFFC3C6D4);
  static const outlineStrong = Color(0xFF737783);
  static const neutralSoft = Color(0xFFF2F3FF);

  /// Emerald clearance — lunas / selesai / verified.
  static const success = Color(0xFF00573B);
  static const successSoft = Color(0xFFECFDF5);
  static const tertiaryFixed = Color(0xFF85F8C4);

  /// Cool attention — menunggu / proses (bukan amber).
  static const warning = Color(0xFF2C4A7C);
  static const warningSoft = Color(0xFFE8EEF7);

  static const error = Color(0xFFBA1A1A);
  static const errorSoft = Color(0xFFFFDAD6);

  static const radiusCard = 24.0;
  static const radiusCta = 999.0;
  static const radiusInput = 16.0;
  static const radiusWell = 999.0;
  static const radiusSm = 8.0;

  static const gutterMobile = 12.0;
  static const marginMobile = 16.0;

  /// Hero / primary gradient (royal blue only).
  static const heroGradient = LinearGradient(
    begin: Alignment.topLeft,
    end: Alignment.bottomRight,
    colors: [primaryContainer, navy, Color(0xFF2B5BB5)],
  );

  /// SOS banner gradient (navy → crimson).
  static const sosGradient = LinearGradient(
    begin: Alignment.topLeft,
    end: Alignment.bottomRight,
    colors: [primaryContainer, navy, red],
  );

  /// Soft hairline on elevated cards (Stitch Level 1).
  static Border get cardBorder => Border.all(
    color: ink.withValues(alpha: 0.06),
  );

  /// Level 1 card elevation (DESIGN.md) — cukup terasa, tidak flat.
  static List<BoxShadow> get cardShadow => [
    BoxShadow(
      color: ink.withValues(alpha: 0.07),
      blurRadius: 18,
      offset: const Offset(0, 6),
      spreadRadius: -4,
    ),
    BoxShadow(
      color: primaryContainer.withValues(alpha: 0.06),
      blurRadius: 28,
      offset: const Offset(0, 14),
      spreadRadius: -8,
    ),
  ];

  /// Level 2 glass floating.
  static List<BoxShadow> get glassShadow => [
    BoxShadow(
      color: primaryContainer.withValues(alpha: 0.12),
      blurRadius: 28,
      offset: const Offset(0, 12),
      spreadRadius: -6,
    ),
  ];

  /// Bayangan SOS biasa (tanpa neon/glow crimson).
  static List<BoxShadow> get sosGlow => [
    BoxShadow(
      color: ink.withValues(alpha: 0.16),
      blurRadius: 10,
      offset: const Offset(0, 4),
    ),
  ];
}
