import 'package:flutter/material.dart';

import '../../../core/theme/app_colors.dart';
import '../../../core/widgets/civic_select_chip.dart';
import '../../../core/widgets/deferred_api_banner.dart';
import '../../../core/widgets/page_heading.dart';

class SatpamDispatchScreen extends StatefulWidget {
  const SatpamDispatchScreen({super.key});

  @override
  State<SatpamDispatchScreen> createState() => _SatpamDispatchScreenState();
}

class _SatpamDispatchScreenState extends State<SatpamDispatchScreen> {
  int _tab = 0;

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    return Scaffold(
      backgroundColor: AppColors.blueSurface,
      appBar: AppBar(title: const Text('Dispatch Satpam')),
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
                'Dispatch satpam belum aktif di aplikasi. Untuk backup lapangan, hubungi Pos Induk langsung.',
          ),
          const SizedBox(height: 12),
          NavyBannerCard(
            kicker: 'Pos Induk · Lapangan · Pratinjau',
            title: 'Tugas SOS & Ronda Digital',
            subtitle:
                'Nanti: terima dispatch, navigasi titik, unggah bukti, checklist portal.',
            child: Wrap(
              spacing: 8,
              runSpacing: 8,
              children: [
                for (final e in const [
                  (0, 'Aktif'),
                  (1, 'Patroli'),
                  (2, 'Selesai'),
                ])
                  CivicSelectChip(
                    label: e.$2,
                    selected: _tab == e.$1,
                    selectedColor: AppColors.red,
                    onSelected: (_) => setState(() => _tab = e.$1),
                  ),
              ],
            ),
          ),
          const SizedBox(height: 16),
          Text(
            _tab == 0
                ? 'Tiket SOS aktif'
                : _tab == 1
                    ? 'Checklist ronda'
                    : 'Log tugas selesai',
            style: theme.textTheme.titleMedium?.copyWith(
              fontWeight: FontWeight.w700,
            ),
          ),
          const SizedBox(height: 8),
          DeferredPlaceholderCard(
            title: 'Belum ada penugasan',
            subtitle: 'Tiket SOS dan checklist ronda akan tampil di sini.',
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.stretch,
              children: [
                FilledButton.icon(
                  onPressed: null,
                  icon: const Icon(Icons.navigation_outlined),
                  label: const Text('Navigasi ke lokasi'),
                ),
                const SizedBox(height: 8),
                OutlinedButton.icon(
                  onPressed: null,
                  icon: const Icon(Icons.add_a_photo_outlined),
                  label: const Text('Unggah bukti penanganan'),
                ),
              ],
            ),
          ),
          DeferredPlaceholderCard(
            title: 'Panggilan HT Induk',
            subtitle: 'Hubungi Pos Induk bila membutuhkan backup.',
            trailing: IconButton(
              onPressed: null,
              icon: const Icon(Icons.call, color: AppColors.outlineStrong),
            ),
          ),
        ],
      ),
    );
  }
}
