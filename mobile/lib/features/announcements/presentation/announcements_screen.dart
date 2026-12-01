import 'package:flutter/material.dart';

import '../../../core/theme/app_colors.dart';
import 'announcements_tab.dart';

/// Daftar pengumuman sebagai route penuh (nav shell diganti Iuran ala Stitch).
class AnnouncementsScreen extends StatelessWidget {
  const AnnouncementsScreen({super.key});

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      backgroundColor: AppColors.blueSurface,
      appBar: AppBar(title: const Text('Warta & Pengumuman')),
      body: const AnnouncementsTab(),
    );
  }
}
