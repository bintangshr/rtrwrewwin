import 'package:flutter/material.dart';

import '../../../core/theme/app_colors.dart';
import '../../../core/widgets/deferred_api_banner.dart';
import '../../../core/widgets/page_heading.dart';

class CctvStubScreen extends StatelessWidget {
  const CctvStubScreen({super.key});

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      backgroundColor: AppColors.blueSurface,
      appBar: AppBar(title: const Text('CCTV RW 08')),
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
                'Stream CCTV belum terhubung ke aplikasi. Pantauan kamera tetap di Pos Induk.',
          ),
          const SizedBox(height: 12),
          const PageHeading(
            kicker: 'KAMTIBMAS · PRATINJAU',
            title: 'CCTV Monitoring',
            subtitle: 'Grid kamera dan log patroli Pos Induk — wiring NVR menyusul.',
          ),
          const SizedBox(height: 16),
          DeferredPlaceholderCard(
            title: 'Feed kamera',
            subtitle: 'Tampilan grid kamera CCTV RW 08.',
            trailing: const DeferredBadge(),
            child: AspectRatio(
              aspectRatio: 16 / 10,
              child: DecoratedBox(
                decoration: BoxDecoration(
                  color: AppColors.navyDeep,
                  borderRadius: BorderRadius.circular(16),
                ),
                child: const Center(
                  child: Column(
                    mainAxisSize: MainAxisSize.min,
                    children: [
                      Icon(Icons.videocam_off_outlined, color: Colors.white54, size: 40),
                      SizedBox(height: 8),
                      Text(
                        'Stream belum terhubung',
                        style: TextStyle(color: Colors.white70),
                      ),
                    ],
                  ),
                ),
              ),
            ),
          ),
          const DeferredPlaceholderCard(
            title: 'Log patroli & riwayat',
            subtitle: 'Catatan ronda dan kejadian dari Pos Induk.',
            trailing: DeferredBadge(),
          ),
        ],
      ),
    );
  }
}
