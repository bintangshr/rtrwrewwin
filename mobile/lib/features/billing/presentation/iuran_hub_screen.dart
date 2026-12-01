import 'package:flutter/material.dart';
import 'package:go_router/go_router.dart';

import '../../../app/app_router.dart';
import '../../../core/theme/app_colors.dart';
import '../../../core/widgets/civic_bottom_nav.dart';
import '../../../core/widgets/deferred_api_banner.dart';
import '../../../core/widgets/page_heading.dart';

class IuranHubScreen extends StatelessWidget {
  const IuranHubScreen({super.key, this.embedded = false});

  /// true bila ditampilkan sebagai tab shell (tanpa AppBar ganda).
  final bool embedded;

  @override
  Widget build(BuildContext context) {
    // Tab Iuran hanya muncul setelah approved → selalu ada SOS FAB.
    final bottom = embedded
        ? CivicBottomNav.contentClearance(context, withSosFab: true)
        : 32.0;
    final body = ListView(
      padding: EdgeInsets.fromLTRB(
        AppColors.gutterMobile,
        embedded ? 12 : 8,
        AppColors.gutterMobile,
        bottom,
      ),
      children: [
        const DeferredModuleNotice(
          message:
              'Iuran belum bisa dibayar atau diverifikasi di aplikasi. '
              'Tanyakan tagihan ke pengurus RT. Layar ini pratinjau untuk wiring API nanti.',
        ),
        const SizedBox(height: 12),
        NavyBannerCard(
          kicker: 'Billing Kas RW 08 · Pratinjau',
          title: 'Iuran RT ke Kas RW',
          subtitle:
              'Transparansi setoran satpam, sampah, dan operasional per periode.',
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              Row(
                children: [
                  Expanded(
                    child: _MetricChip(
                      label: 'Terkumpul',
                      value: '—',
                      hint: 'periode berjalan',
                    ),
                  ),
                  const SizedBox(width: 8),
                  Expanded(
                    child: _MetricChip(
                      label: 'Target periode',
                      value: '—',
                      hint: '10 RT',
                    ),
                  ),
                ],
              ),
              const SizedBox(height: 12),
              SizedBox(
                height: 48,
                child: FilledButton.icon(
                  onPressed: null,
                  style: FilledButton.styleFrom(
                    backgroundColor: Colors.white,
                    foregroundColor: AppColors.navy,
                    disabledBackgroundColor: Colors.white.withValues(alpha: 0.55),
                    disabledForegroundColor: AppColors.navy.withValues(alpha: 0.55),
                    shape: RoundedRectangleBorder(
                      borderRadius: BorderRadius.circular(AppColors.radiusCta),
                    ),
                  ),
                  icon: const Icon(Icons.upload_file_outlined, size: 20),
                  label: const Text('Unggah bukti — segera hadir'),
                ),
              ),
              const SizedBox(height: 8),
              TextButton(
                onPressed: () => context.push(AppRoutes.iuranPay),
                style: TextButton.styleFrom(foregroundColor: Colors.white),
                child: const Text('Lihat pratinjau form setor'),
              ),
            ],
          ),
        ),
        const SizedBox(height: 16),
        Row(
          children: [
            Expanded(
              child: Text(
                'Rekap Setoran 10 RT',
                style: Theme.of(context).textTheme.titleMedium?.copyWith(
                  fontWeight: FontWeight.w700,
                ),
              ),
            ),
            const DeferredBadge(),
          ],
        ),
        const SizedBox(height: 8),
        for (var i = 1; i <= 10; i++)
          DeferredPlaceholderCard(
            title: 'RT ${i.toString().padLeft(2, '0')}',
            subtitle: 'Status setoran periode berjalan',
            trailing: Container(
              padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 4),
              decoration: BoxDecoration(
                color: AppColors.surfaceContainer,
                borderRadius: BorderRadius.circular(999),
              ),
              child: Text(
                'Belum ada data',
                style: Theme.of(context).textTheme.labelSmall?.copyWith(
                  color: AppColors.muted,
                  fontWeight: FontWeight.w700,
                ),
              ),
            ),
          ),
        const SizedBox(height: 8),
        Text(
          'Alokasi Anggaran',
          style: Theme.of(context).textTheme.titleMedium?.copyWith(
            fontWeight: FontWeight.w700,
          ),
        ),
        const SizedBox(height: 8),
        DeferredPlaceholderCard(
          title: 'Pos keamanan · kebersihan · operasional',
          subtitle: 'Ringkasan alokasi kas RW per periode.',
          child: ClipRRect(
            borderRadius: BorderRadius.circular(999),
            child: const LinearProgressIndicator(
              value: 0,
              minHeight: 10,
              backgroundColor: AppColors.surfaceContainer,
            ),
          ),
        ),
      ],
    );

    if (embedded) return body;
    return Scaffold(
      backgroundColor: AppColors.blueSurface,
      appBar: AppBar(title: const Text('Iuran RT')),
      body: body,
    );
  }
}

class _MetricChip extends StatelessWidget {
  const _MetricChip({
    required this.label,
    required this.value,
    required this.hint,
  });

  final String label;
  final String value;
  final String hint;

  @override
  Widget build(BuildContext context) {
    return DecoratedBox(
      decoration: BoxDecoration(
        color: Colors.white.withValues(alpha: 0.14),
        borderRadius: BorderRadius.circular(14),
      ),
      child: Padding(
        padding: const EdgeInsets.all(12),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Text(
              label.toUpperCase(),
              style: Theme.of(context).textTheme.labelSmall?.copyWith(
                color: AppColors.primaryFixedDim,
                fontWeight: FontWeight.w700,
              ),
            ),
            const SizedBox(height: 4),
            Text(
              value,
              style: Theme.of(context).textTheme.titleLarge?.copyWith(
                color: Colors.white,
                fontWeight: FontWeight.w800,
              ),
            ),
            Text(
              hint,
              style: Theme.of(context).textTheme.labelSmall?.copyWith(
                color: AppColors.primaryFixed,
              ),
            ),
          ],
        ),
      ),
    );
  }
}
