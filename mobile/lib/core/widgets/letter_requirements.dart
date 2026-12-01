import 'package:flutter/material.dart';

import '../theme/app_colors.dart';

/// Syarat dokumen layanan surat — list ringan (tanpa ExpansionTile yang blank/jank).
class LetterRequirementsPanel extends StatelessWidget {
  const LetterRequirementsPanel({super.key});

  static const _items = [
    (
      Icons.badge_outlined,
      'Syarat KTP & Kartu Keluarga',
      'Data KK dan foto KTP harus lengkap di akun Anda sebelum pengajuan diterima RT.',
    ),
    (
      Icons.home_work_outlined,
      'Data alamat & status hunian',
      'Alamat rumah, RT, dan status milik/kontrak dipakai otomatis di formulir surat.',
    ),
    (
      Icons.schedule_outlined,
      'Waktu respons verifikasi',
      'RT memeriksa kelengkapan, lalu RW menandatangani. Estimasi tergantung antrean pengurus.',
    ),
  ];

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    return DecoratedBox(
      decoration: BoxDecoration(
        color: Colors.white,
        borderRadius: BorderRadius.circular(AppColors.radiusCard),
        boxShadow: AppColors.cardShadow,
        border: AppColors.cardBorder,
      ),
      child: Padding(
        padding: const EdgeInsets.fromLTRB(14, 14, 14, 14),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.stretch,
          children: [
            Row(
              children: [
                const Icon(Icons.info_outline, color: AppColors.red, size: 20),
                const SizedBox(width: 8),
                Expanded(
                  child: Text(
                    'Ketentuan & Syarat Dokumen',
                    style: theme.textTheme.titleMedium?.copyWith(
                      color: AppColors.ink,
                      fontWeight: FontWeight.w700,
                    ),
                  ),
                ),
              ],
            ),
            for (var i = 0; i < _items.length; i++) ...[
              if (i == 0)
                const SizedBox(height: 12)
              else
                Divider(
                  height: 20,
                  color: AppColors.outline.withValues(alpha: 0.45),
                ),
              _RequirementRow(
                icon: _items[i].$1,
                title: _items[i].$2,
                body: _items[i].$3,
              ),
            ],
          ],
        ),
      ),
    );
  }
}

class _RequirementRow extends StatelessWidget {
  const _RequirementRow({
    required this.icon,
    required this.title,
    required this.body,
  });

  final IconData icon;
  final String title;
  final String body;

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    return Row(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        Icon(icon, color: AppColors.navy, size: 22),
        const SizedBox(width: 10),
        Expanded(
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Text(
                title,
                style: theme.textTheme.titleSmall?.copyWith(
                  color: AppColors.ink,
                  fontWeight: FontWeight.w700,
                ),
              ),
              const SizedBox(height: 4),
              Text(
                body,
                style: theme.textTheme.bodyMedium?.copyWith(
                  color: AppColors.muted,
                  height: 1.4,
                ),
              ),
            ],
          ),
        ),
      ],
    );
  }
}
