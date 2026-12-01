import 'package:flutter/material.dart';

import '../../../core/theme/app_colors.dart';
import '../../../core/widgets/civic_select_chip.dart';
import '../../../core/widgets/deferred_api_banner.dart';
import '../../../core/widgets/page_heading.dart';

class StaffBillingScreen extends StatefulWidget {
  const StaffBillingScreen({super.key});

  @override
  State<StaffBillingScreen> createState() => _StaffBillingScreenState();
}

class _StaffBillingScreenState extends State<StaffBillingScreen> {
  int _filter = 0;

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    return Scaffold(
      backgroundColor: AppColors.blueSurface,
      appBar: AppBar(title: const Text('Verifikasi Billing')),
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
                'Verifikasi billing belum terhubung API. Layar ini pratinjau untuk bendahara.',
          ),
          const SizedBox(height: 12),
          const NavyBannerCard(
            kicker: 'Bendahara RW 08 · Pratinjau',
            title: 'Verifikasi Setoran Iuran RT',
            subtitle:
                'Nanti: bandingkan invoice vs struk transfer, lalu terbitkan kwitansi sah.',
          ),
          const SizedBox(height: 14),
          Wrap(
            spacing: 8,
            runSpacing: 8,
            children: [
              for (final e in const [
                (0, 'Antrean'),
                (1, 'Lunas'),
                (2, 'Perlu ulang'),
              ])
                CivicSelectChip(
                  label: e.$2,
                  selected: _filter == e.$1,
                  onSelected: (_) => setState(() => _filter = e.$1),
                ),
            ],
          ),
          const SizedBox(height: 14),
          Text(
            'Pemeriksaan bukti masuk',
            style: theme.textTheme.titleMedium?.copyWith(
              fontWeight: FontWeight.w700,
            ),
          ),
          const SizedBox(height: 8),
          DeferredPlaceholderCard(
            title: 'Belum ada antrean',
            subtitle:
                'Setoran RT akan muncul di sini setelah bukti transfer diunggah.',
            child: Row(
              children: [
                Expanded(
                  child: OutlinedButton(
                    onPressed: null,
                    child: const Text('Minta struk ulang'),
                  ),
                ),
                const SizedBox(width: 8),
                Expanded(
                  child: FilledButton(
                    onPressed: null,
                    child: const Text('Setujui & kwitansi'),
                  ),
                ),
              ],
            ),
          ),
          const DeferredPlaceholderCard(
            title: 'Riwayat RT lunas',
            subtitle: 'Kwitansi yang sudah diterbitkan.',
          ),
        ],
      ),
    );
  }
}
