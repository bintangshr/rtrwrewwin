import 'package:flutter/material.dart';

import '../../../core/theme/app_colors.dart';
import '../../../core/widgets/deferred_api_banner.dart';
import '../../../core/widgets/page_heading.dart';

class StaffResidentsBookScreen extends StatelessWidget {
  const StaffResidentsBookScreen({super.key});

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    return Scaffold(
      backgroundColor: AppColors.blueSurface,
      appBar: AppBar(title: const Text('Buku Data Warga')),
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
                'Buku data warga di HP masih pratinjau. Kelola KK lewat dashboard pengurus untuk saat ini.',
          ),
          const SizedBox(height: 12),
          const NavyBannerCard(
            kicker: 'Kependudukan RT · Pratinjau',
            title: 'Buku Data Warga',
            subtitle:
                'Nanti: master KK per RT untuk verifikasi surat dan validasi domisili.',
          ),
          const SizedBox(height: 14),
          const TextField(
            enabled: false,
            decoration: InputDecoration(
              labelText: 'Cari nama / NIK / no. rumah',
              prefixIcon: Icon(Icons.search),
            ),
          ),
          const SizedBox(height: 12),
          Text(
            'Daftar KK',
            style: theme.textTheme.titleMedium?.copyWith(
              fontWeight: FontWeight.w700,
            ),
          ),
          const SizedBox(height: 8),
          const DeferredPlaceholderCard(
            title: 'Belum ada data ditampilkan',
            subtitle:
                'Kartu KK menampilkan kepala keluarga, alamat, status hunian, dan anggota.',
          ),
          const DeferredPlaceholderCard(
            title: 'Pendaftaran menunggu verifikasi',
            subtitle: 'Antrean warga baru / pengontrak dari registrasi mandiri.',
          ),
        ],
      ),
    );
  }
}
