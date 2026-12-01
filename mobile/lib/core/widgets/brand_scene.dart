import 'dart:math' as math;

import 'package:flutter/material.dart';

import '../theme/app_colors.dart';

/// Motif visual brand — mark khusus Rewwin + ikon minimal untuk konteks lain.
enum BrandSceneKind {
  community,
  letters,
  announcements,
  empty,
  emergency,
  account,
  success,
}

/// Panel visual untuk hero, empty state, splash.
class BrandScene extends StatelessWidget {
  const BrandScene({
    super.key,
    required this.kind,
    this.size = 140,
    this.compact = false,
    this.onDark = false,
  });

  final BrandSceneKind kind;
  final double size;
  final bool compact;
  /// Di atas permukaan navy (hero).
  final bool onDark;

  IconData get _icon => switch (kind) {
    BrandSceneKind.community => Icons.home_outlined, // diganti mark custom di build
    BrandSceneKind.letters => Icons.description_outlined,
    BrandSceneKind.announcements => Icons.campaign_outlined,
    BrandSceneKind.empty => Icons.inbox_outlined,
    BrandSceneKind.emergency => Icons.warning_amber_outlined,
    BrandSceneKind.account => Icons.badge_outlined,
    BrandSceneKind.success => Icons.task_alt_outlined,
  };

  Color get _accent => switch (kind) {
    BrandSceneKind.emergency => AppColors.red,
    BrandSceneKind.success => AppColors.success,
    _ => AppColors.navy,
  };

  @override
  Widget build(BuildContext context) {
    final side = compact ? size * 0.92 : size;

    if (kind == BrandSceneKind.community) {
      return Semantics(
        label: _label(kind),
        image: true,
        child: SizedBox(
          width: side,
          height: side,
          child: CustomPaint(
            painter: _RewwinClusterPainter(onDark: onDark),
          ),
        ),
      );
    }

    final iconSize = side * 0.42;
    final well = onDark
        ? Colors.white.withValues(alpha: 0.14)
        : _accent.withValues(alpha: 0.1);
    final fg = onDark ? Colors.white : _accent;

    return Semantics(
      label: _label(kind),
      image: true,
      child: SizedBox(
        width: side,
        height: side,
        child: DecoratedBox(
          decoration: BoxDecoration(
            color: well,
            borderRadius: BorderRadius.circular(18),
            border: onDark
                ? Border.all(color: Colors.white.withValues(alpha: 0.2))
                : null,
          ),
          child: Icon(_icon, size: iconSize, color: fg),
        ),
      ),
    );
  }

  static String _label(BrandSceneKind kind) => switch (kind) {
    BrandSceneKind.community => 'Motif perumahan RW 08 Rewwin',
    BrandSceneKind.letters => 'Ikon surat',
    BrandSceneKind.announcements => 'Ikon pengumuman',
    BrandSceneKind.empty => 'Ikon daftar kosong',
    BrandSceneKind.emergency => 'Ikon darurat',
    BrandSceneKind.account => 'Ikon akun',
    BrandSceneKind.success => 'Ikon berhasil',
  };
}

/// Mark cluster rumah Rewwin — geometri editorial, bukan Material / kartun.
/// Tiga atap berirama + badge 08: khas perumahan RW, tetap dewasa.
class _RewwinClusterPainter extends CustomPainter {
  _RewwinClusterPainter({required this.onDark});

  final bool onDark;

  @override
  void paint(Canvas canvas, Size size) {
    final s = size.shortestSide;
    final c = Offset(size.width / 2, size.height / 2);

    // Soft atmosphere — bukan kotak icon-well kaku.
    final glow = Paint()
      ..shader = RadialGradient(
        colors: onDark
            ? [
                Colors.white.withValues(alpha: 0.16),
                Colors.white.withValues(alpha: 0.04),
                Colors.transparent,
              ]
            : [
                AppColors.blueSoft,
                AppColors.blueSoft.withValues(alpha: 0.35),
                Colors.transparent,
              ],
        stops: const [0.0, 0.55, 1.0],
      ).createShader(Rect.fromCircle(center: c, radius: s * 0.52));
    canvas.drawCircle(c, s * 0.52, glow);

    final ink = onDark ? Colors.white : AppColors.navyDeep;
    final mid = onDark
        ? Colors.white.withValues(alpha: 0.78)
        : AppColors.navy;
    final soft = onDark
        ? Colors.white.withValues(alpha: 0.22)
        : AppColors.navy.withValues(alpha: 0.12);
    final glass = onDark
        ? Colors.white.withValues(alpha: 0.35)
        : AppColors.blueSoft;
    final accent = onDark
        ? const Color(0xFFFF8A9A)
        : AppColors.red;

    // Ground sweep — jalan perumahan.
    final ground = Path()
      ..moveTo(c.dx - s * 0.38, c.dy + s * 0.28)
      ..quadraticBezierTo(
        c.dx,
        c.dy + s * 0.36,
        c.dx + s * 0.38,
        c.dy + s * 0.28,
      )
      ..lineTo(c.dx + s * 0.34, c.dy + s * 0.32)
      ..quadraticBezierTo(
        c.dx,
        c.dy + s * 0.4,
        c.dx - s * 0.34,
        c.dy + s * 0.32,
      )
      ..close();
    canvas.drawPath(ground, Paint()..color = soft);

    // Left wing house (lebih rendah, mundur).
    _house(
      canvas,
      origin: Offset(c.dx - s * 0.28, c.dy + s * 0.06),
      width: s * 0.22,
      bodyH: s * 0.16,
      roofH: s * 0.1,
      fill: mid.withValues(alpha: onDark ? 0.55 : 0.55),
      roof: ink.withValues(alpha: onDark ? 0.7 : 0.85),
      window: glass,
      pitch: 0.42,
    );

    // Right wing house.
    _house(
      canvas,
      origin: Offset(c.dx + s * 0.06, c.dy + s * 0.04),
      width: s * 0.24,
      bodyH: s * 0.18,
      roofH: s * 0.11,
      fill: mid.withValues(alpha: onDark ? 0.62 : 0.62),
      roof: ink.withValues(alpha: onDark ? 0.78 : 0.9),
      window: glass,
      pitch: 0.4,
    );

    // Center home — fokus, aksen merah tipis di bubungan (brand).
    _house(
      canvas,
      origin: Offset(c.dx - s * 0.12, c.dy - s * 0.02),
      width: s * 0.26,
      bodyH: s * 0.22,
      roofH: s * 0.13,
      fill: onDark ? Colors.white.withValues(alpha: 0.92) : Colors.white,
      roof: ink,
      window: onDark
          ? AppColors.navy.withValues(alpha: 0.35)
          : AppColors.navy.withValues(alpha: 0.14),
      pitch: 0.48,
      door: true,
      doorColor: onDark
          ? AppColors.navy.withValues(alpha: 0.45)
          : AppColors.navy.withValues(alpha: 0.2),
      ridgeAccent: accent,
    );

    // Badge 08 — jangkar identitas Rewwin RW.
    final badgeC = Offset(c.dx + s * 0.02, c.dy - s * 0.18);
    final badgeR = s * 0.095;
    canvas.drawCircle(
      badgeC,
      badgeR + s * 0.012,
      Paint()
        ..color = onDark
            ? Colors.white.withValues(alpha: 0.2)
            : AppColors.navy.withValues(alpha: 0.08),
    );
    canvas.drawCircle(badgeC, badgeR, Paint()..color = ink);
    final tp = TextPainter(
      text: TextSpan(
        text: '08',
        style: TextStyle(
          color: onDark ? AppColors.navyDeep : Colors.white,
          fontSize: s * 0.085,
          fontWeight: FontWeight.w800,
          height: 1,
          letterSpacing: -0.5,
        ),
      ),
      textDirection: TextDirection.ltr,
    )..layout();
    tp.paint(
      canvas,
      Offset(badgeC.dx - tp.width / 2, badgeC.dy - tp.height / 2),
    );

    // Soft arc — rasa “rukun / payung komunitas”, tipis.
    final arc = Paint()
      ..color = accent.withValues(alpha: onDark ? 0.55 : 0.35)
      ..style = PaintingStyle.stroke
      ..strokeWidth = s * 0.018
      ..strokeCap = StrokeCap.round;
    canvas.drawArc(
      Rect.fromCircle(center: Offset(c.dx, c.dy + s * 0.02), radius: s * 0.4),
      math.pi * 1.15,
      math.pi * 0.7,
      false,
      arc,
    );
  }

  void _house(
    Canvas canvas, {
    required Offset origin,
    required double width,
    required double bodyH,
    required double roofH,
    required Color fill,
    required Color roof,
    required Color window,
    required double pitch,
    bool door = false,
    Color? doorColor,
    Color? ridgeAccent,
  }) {
    final left = origin.dx;
    final base = origin.dy + bodyH;
    final right = left + width;
    final eaveY = origin.dy;
    final peak = Offset(left + width * 0.5, eaveY - roofH);

    final body = RRect.fromRectAndRadius(
      Rect.fromLTRB(left, eaveY, right, base),
      Radius.circular(width * 0.08),
    );
    canvas.drawRRect(body, Paint()..color = fill);

    final roofPath = Path()
      ..moveTo(left - width * 0.06, eaveY + width * 0.02)
      ..lineTo(peak.dx, peak.dy)
      ..lineTo(right + width * 0.06, eaveY + width * 0.02)
      ..lineTo(right - width * 0.02, eaveY + roofH * pitch * 0.15)
      ..lineTo(left + width * 0.02, eaveY + roofH * pitch * 0.15)
      ..close();
    canvas.drawPath(roofPath, Paint()..color = roof);

    if (ridgeAccent != null) {
      canvas.drawLine(
        Offset(peak.dx - width * 0.08, peak.dy + roofH * 0.22),
        Offset(peak.dx + width * 0.08, peak.dy + roofH * 0.22),
        Paint()
          ..color = ridgeAccent
          ..strokeWidth = width * 0.06
          ..strokeCap = StrokeCap.round,
      );
    }

    // Jendela — slit arsitektural, bukan “mata” kartun.
    final winW = width * 0.14;
    final winH = bodyH * 0.28;
    final winY = eaveY + bodyH * 0.22;
    final gap = width * 0.08;
    final startX = left + width * 0.18;
    for (var i = 0; i < 2; i++) {
      final r = RRect.fromRectAndRadius(
        Rect.fromLTWH(startX + i * (winW + gap), winY, winW, winH),
        Radius.circular(winW * 0.25),
      );
      canvas.drawRRect(r, Paint()..color = window);
    }

    if (door) {
      final dw = width * 0.22;
      final dh = bodyH * 0.42;
      final doorRect = RRect.fromRectAndRadius(
        Rect.fromLTWH(
          left + (width - dw) / 2,
          base - dh,
          dw,
          dh,
        ),
        Radius.circular(dw * 0.18),
      );
      canvas.drawRRect(doorRect, Paint()..color = doorColor ?? window);
    }
  }

  @override
  bool shouldRepaint(covariant _RewwinClusterPainter oldDelegate) =>
      oldDelegate.onDark != onDark;
}

/// Ikon aksi di kartu (beranda / menu).
class FeatureIcon extends StatelessWidget {
  const FeatureIcon({
    super.key,
    required this.icon,
    this.color = AppColors.navy,
    this.background,
    this.size = 52,
    this.iconSize = 24,
  });

  final IconData icon;
  final Color color;
  final Color? background;
  final double size;
  final double iconSize;

  @override
  Widget build(BuildContext context) {
    return Container(
      width: size,
      height: size,
      decoration: BoxDecoration(
        color: background ?? color.withValues(alpha: 0.1),
        borderRadius: BorderRadius.circular(14),
      ),
      child: Icon(icon, color: color, size: iconSize),
    );
  }
}
