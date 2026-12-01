import 'package:flutter/material.dart';

import '../../../core/theme/app_colors.dart';
import '../../../core/widgets/deferred_api_banner.dart';
import '../../../core/widgets/form_parts.dart';
import '../../../core/widgets/page_heading.dart';

class IuranPayScreen extends StatelessWidget {
  const IuranPayScreen({super.key});

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    return Scaffold(
      backgroundColor: AppColors.blueSurface,
      appBar: AppBar(title: const Text('Bayar Iuran')),
      body: ListView(
        padding: const EdgeInsets.fromLTRB(
          AppColors.gutterMobile,
          12,
          AppColors.gutterMobile,
          32,
        ),
        children: [
          const DeferredModuleNotice(
            message:
                'Form setor belum aktif. Jangan transfer berdasarkan layar ini — '
                'minta rekening resmi ke pengurus RT.',
          ),
          const SizedBox(height: 12),
          const PageHeading(
            kicker: 'SETORAN KAS RT → RW · PRATINJAU',
            title: 'Konfirmasi & Bukti Bayar',
            subtitle:
                'Nanti: transfer ke rekening resmi RW 08, lalu unggah struk. Saat ini hanya pratinjau UI.',
          ),
          const SizedBox(height: 16),
          SectionCard(
            children: [
              Text(
                'Rincian alokasi',
                style: theme.textTheme.titleMedium?.copyWith(
                  fontWeight: FontWeight.w700,
                ),
              ),
              const SizedBox(height: 10),
              const InfoRow(label: 'Keamanan / satpam', value: '—'),
              const InfoRow(label: 'Kebersihan / sampah', value: '—'),
              const InfoRow(label: 'Operasional RW', value: '—'),
              const InfoRow(label: 'Total tagihan periode', value: '—'),
            ],
          ),
          const SizedBox(height: 12),
          SectionCard(
            children: [
              Text(
                'Rekening tujuan resmi',
                style: theme.textTheme.titleMedium?.copyWith(
                  fontWeight: FontWeight.w700,
                ),
              ),
              const SizedBox(height: 10),
              const InfoRow(label: 'Bank', value: '—'),
              const InfoRow(label: 'No. rekening', value: '—'),
              const InfoRow(label: 'Atas nama', value: 'Kas RW 08 Rewwin'),
            ],
          ),
          const SizedBox(height: 12),
          SectionCard(
            children: [
              Text(
                'Form konfirmasi',
                style: theme.textTheme.titleMedium?.copyWith(
                  fontWeight: FontWeight.w700,
                ),
              ),
              const SizedBox(height: 12),
              TextField(
                enabled: false,
                decoration: const InputDecoration(
                  labelText: 'Nominal transfer',
                  prefixIcon: Icon(Icons.payments_outlined),
                ),
              ),
              const SizedBox(height: 12),
              TextField(
                enabled: false,
                decoration: const InputDecoration(
                  labelText: 'Tanggal transfer',
                  prefixIcon: Icon(Icons.event_outlined),
                ),
              ),
              const SizedBox(height: 12),
              TextField(
                enabled: false,
                maxLines: 2,
                decoration: const InputDecoration(
                  labelText: 'Catatan (opsional)',
                  alignLabelWithHint: true,
                ),
              ),
              const SizedBox(height: 14),
              DecoratedBox(
                decoration: BoxDecoration(
                  borderRadius: BorderRadius.circular(16),
                  border: Border.all(
                    color: AppColors.outline.withValues(alpha: 0.6),
                    style: BorderStyle.solid,
                  ),
                  color: AppColors.surfaceContainerLow,
                ),
                child: const Padding(
                  padding: EdgeInsets.symmetric(vertical: 28, horizontal: 16),
                  child: Column(
                    children: [
                      Icon(Icons.add_a_photo_outlined, color: AppColors.muted),
                      SizedBox(height: 8),
                      Text(
                        'Unggah foto struk — segera hadir',
                        textAlign: TextAlign.center,
                        style: TextStyle(color: AppColors.muted),
                      ),
                    ],
                  ),
                ),
              ),
              const SizedBox(height: 16),
              const SubmitButton(
                label: 'Kirim bukti setor — segera hadir',
                busy: false,
                onPressed: null,
              ),
            ],
          ),
        ],
      ),
    );
  }
}
