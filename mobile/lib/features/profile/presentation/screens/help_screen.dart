import 'package:flutter/material.dart';
import 'package:go_router/go_router.dart';

import '../../../../app/app_router.dart';
import '../../../../app/app_services.dart';
import '../../../../core/theme/app_colors.dart';
import '../../../../core/widgets/list_entry_card.dart';
import '../../../../core/widgets/page_heading.dart';

class HelpScreen extends StatelessWidget {
  const HelpScreen({super.key});

  static const _items = [
    (
      'Kenapa akun saya masih menunggu persetujuan?',
      'Pengurus RT memeriksa NIK dan data keluarga Anda. Lengkapi data KK dan foto KTP di menu Akun agar lebih cepat diverifikasi.',
    ),
    (
      'Bagaimana cara mengajukan surat?',
      'Buka tab Surat di navigasi bawah, pilih Ajukan surat, pilih jenis surat lalu isi keperluannya. Data kepala keluarga dan alamat diambil otomatis dari data KK.',
    ),
    (
      'Apa bedanya surat biasa dengan TTD dokumen PDF?',
      'Surat biasa memakai template RW (isian di aplikasi). TTD dokumen PDF untuk form dari Disdukcapil/instansi lain: isi form di luar aplikasi, unggah PDF-nya, lalu pengurus menandatangani. Maksimal 10 MB dan 20 halaman, tanpa kata sandi PDF.',
    ),
    (
      'Surat saya diminta diperbaiki. Apa yang harus dilakukan?',
      'Buka detail surat, baca catatan pengurus, lalu pilih Perbaiki & ajukan ulang. Surat akan kembali diperiksa RT.',
    ),
    (
      'Kapan surat saya bisa diunduh?',
      'Setelah surat ditandatangani pengurus, statusnya berubah jadi Selesai. Di detail surat ada blok Pengesahan resmi dan tombol unduh. Anda juga dapat notifikasi.',
    ),
    (
      'Bagaimana kritik, saran, atau laporan saya ditanggapi?',
      'Kirim lewat menu Kritik, Saran & Laporan. Pengurus RT menanggapi; riwayat ada di detail, dan Anda dapat notifikasi setiap perubahan status.',
    ),
    (
      'Bagaimana dengan iuran bulanan?',
      'Tab Iuran masih pratinjau — belum bisa bayar atau unggah bukti di aplikasi. Untuk tagihan dan pembayaran, tanyakan langsung ke pengurus RT Anda.',
    ),
    (
      'Saya lupa kata sandi.',
      'Pilih Lupa kata sandi di halaman masuk. Pengurus RT akan membantu mengatur ulang lewat dashboard.',
    ),
  ];

  @override
  Widget build(BuildContext context) {
    final approved = SessionScope.of(context).isApproved;
    final theme = Theme.of(context);
    return Scaffold(
      appBar: AppBar(title: const Text('Bantuan')),
      body: ListView(
        padding: const EdgeInsets.fromLTRB(16, 20, 16, 32),
        children: [
          const PageHeading(
            kicker: 'PUSAT BANTUAN',
            title: 'Pertanyaan umum',
            subtitle:
                'Jawaban singkat seputar akun, surat, pengaduan, dan layanan RW.',
          ),
          const SizedBox(height: 16),
          for (final item in _items)
            Padding(
              padding: const EdgeInsets.only(bottom: 10),
              child: DecoratedBox(
              decoration: BoxDecoration(
                color: Colors.white,
                borderRadius: BorderRadius.circular(16),
                border: Border.all(
                  color: AppColors.outline.withValues(alpha: 0.55),
                ),
                boxShadow: AppColors.cardShadow,
              ),
              child: Theme(
                data: theme.copyWith(dividerColor: Colors.transparent),
                child: ExpansionTile(
                  tilePadding: const EdgeInsets.fromLTRB(16, 4, 8, 4),
                  childrenPadding: const EdgeInsets.fromLTRB(16, 0, 16, 16),
                  leading: IconWell(
                    icon: Icons.help_outline,
                    size: 40,
                    iconSize: 20,
                    radius: 11,
                  ),
                  title: Text(
                    item.$1,
                    style: theme.textTheme.titleSmall?.copyWith(
                      fontWeight: FontWeight.w600,
                    ),
                  ),
                  children: [
                    Align(
                      alignment: Alignment.centerLeft,
                      child: Text(
                        item.$2,
                        style: theme.textTheme.bodyMedium?.copyWith(
                          color: AppColors.muted,
                          height: 1.45,
                        ),
                      ),
                    ),
                  ],
                ),
              ),
            ),
            ),
          const SizedBox(height: 6),
          ListEntryCard(
            icon: Icons.support_agent,
            title: 'Masih butuh bantuan?',
            subtitle: Text(
              approved
                  ? 'Hubungi pengurus RT Anda langsung.'
                  : 'Hubungi pengurus RT setempat untuk mempercepat verifikasi.',
            ),
            trailing: approved
                ? Icon(
                    Icons.chevron_right_rounded,
                    color: AppColors.navy.withValues(alpha: 0.4),
                  )
                : null,
            onTap: approved ? () => context.push(AppRoutes.rtContact) : null,
          ),
        ],
      ),
    );
  }
}
