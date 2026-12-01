import 'package:flutter/material.dart';
import 'package:go_router/go_router.dart';
import 'package:url_launcher/url_launcher.dart';

import '../../../app/app_router.dart';
import '../../../app/app_services.dart';
import '../../../core/config/app_config.dart';
import '../../../core/network/api_exception.dart';
import '../../../core/theme/app_colors.dart';
import '../../../core/widgets/app_states.dart';
import '../../../core/widgets/auth_image.dart';
import '../../../core/widgets/civic_bottom_nav.dart';
import '../../../core/widgets/form_parts.dart';
import '../../../core/widgets/list_entry_card.dart';
import '../../../core/widgets/page_heading.dart';
import '../../../core/widgets/section_header.dart';
import '../../../core/widgets/status_chip.dart';
import '../../account/domain/session_controller.dart';
import '../data/staff_repository.dart';
import 'staff_shell.dart';

class StaffAccountTab extends StatelessWidget {
  const StaffAccountTab({super.key, this.noModules = false});

  /// Akun tanpa izin surat & pengaduan: hanya tab ini yang tampil.
  final bool noModules;

  Future<void> _refresh(BuildContext context) async {
    try {
      await SessionScope.of(context).refreshProfile();
    } on ApiException catch (e) {
      if (context.mounted) showSnack(context, e.message);
    }
  }

  Future<void> _openSignature(BuildContext context) async {
    final saved = await context.push<bool>(AppRoutes.staffSignature);
    if (saved == true && context.mounted) {
      showSnack(context, 'Tanda tangan tersimpan.');
    }
  }

  Future<void> _openDashboard(BuildContext context) async {
    final ok = await launchUrl(
      Uri.parse(AppConfig.dashboardOrigin),
      mode: LaunchMode.externalApplication,
    );
    if (!ok && context.mounted) {
      showSnack(context, 'Tidak bisa membuka browser.');
    }
  }

  Future<void> _logout(BuildContext context, {required bool satpam}) async {
    final hasWarga = SessionScope.of(context).hasWarga;
    final role = satpam ? 'satpam' : 'pengurus';
    final creds = satpam ? 'No. HP dan password' : 'username dan password';
    final ok = await confirmAction(
      context,
      title: 'Keluar dari akun $role?',
      message: hasWarga
          ? 'Akun warga di HP ini tetap masuk. Untuk kembali ke mode $role, '
                'masuk lagi dengan $creds.'
          : 'Anda perlu masuk lagi dengan $creds.',
      confirmLabel: 'Keluar',
      destructive: true,
    );
    if (!ok || !context.mounted) return;
    final session = SessionScope.of(context);
    final stayWarga = session.hasWarga;
    await session.logout();
    if (stayWarga && context.mounted) context.go(AppRoutes.home);
  }

  @override
  Widget build(BuildContext context) {
    final session = SessionScope.of(context);
    final profile = session.staff;
    if (profile == null) return const SizedBox.shrink();
    final satpam = profile.isSecurity;
    final theme = Theme.of(context);
    final initials = profile.name
        .split(' ')
        .where((p) => p.isNotEmpty)
        .take(2)
        .map((p) => p[0].toUpperCase())
        .join();
    final bottomClearance = CivicBottomNav.staffContentClearance(context);
    return RefreshIndicator(
      onRefresh: () => _refresh(context),
      child: ListView(
        padding: EdgeInsets.fromLTRB(
          AppColors.gutterMobile,
          12,
          AppColors.gutterMobile,
          bottomClearance,
        ),
        children: [
          NavyBannerCard(
            kicker: satpam ? 'Akun Satpam' : 'Akun Pengurus',
            title: satpam ? 'Profil satpam' : 'Profil pengurus',
            subtitle: profile.roleLabel,
            child: Column(
              children: [
                CircleAvatar(
                  radius: 36,
                  backgroundColor: Colors.white,
                  child: Text(
                    initials.isEmpty ? '?' : initials,
                    style: const TextStyle(
                      color: AppColors.navy,
                      fontWeight: FontWeight.w700,
                      fontSize: 18,
                    ),
                  ),
                ),
                const SizedBox(height: 12),
                Text(
                  profile.name,
                  textAlign: TextAlign.center,
                  style: theme.textTheme.titleLarge?.copyWith(
                    color: Colors.white,
                    fontWeight: FontWeight.w700,
                  ),
                ),
              ],
            ),
          ),
          const SizedBox(height: 14),
          if (noModules) ...[const StaffNoAccess(), const SizedBox(height: 14)],
          if (!satpam) ...[
            const SizedBox(height: 14),
            SectionCard(
              children: [
                Row(
                  children: [
                    const Expanded(
                      child: SectionHeader(
                        title: 'Tanda tangan',
                        kicker: 'UNTUK SURAT',
                      ),
                    ),
                    profile.hasActiveSignature
                        ? const StatusChip(
                            label: 'Tersimpan',
                            tone: StatusTone.success,
                          )
                        : const StatusChip(
                            label: 'Belum ada',
                            tone: StatusTone.warning,
                          ),
                  ],
                ),
                const SizedBox(height: 12),
                if (profile.hasActiveSignature)
                  Container(
                    decoration: BoxDecoration(
                      border: Border.all(
                        color: AppColors.outline.withValues(alpha: 0.65),
                      ),
                      borderRadius: BorderRadius.circular(
                        AppColors.radiusInput,
                      ),
                    ),
                    padding: const EdgeInsets.all(8),
                    child: const AuthImage(
                      path: StaffRepository.signatureImagePath,
                      semanticLabel: 'Tanda tangan Anda',
                      height: 90,
                      fit: BoxFit.contain,
                    ),
                  )
                else
                  Text(
                    'Tanda tangan dibutuhkan untuk menyetujui dan menandatangani '
                    'surat warga.',
                    style: theme.textTheme.bodyMedium,
                  ),
                const SizedBox(height: 12),
                OutlinedButton.icon(
                  onPressed: () => _openSignature(context),
                  icon: const Icon(Icons.draw_outlined, size: 18),
                  label: Text(
                    profile.hasActiveSignature
                        ? 'Ganti tanda tangan'
                        : 'Buat tanda tangan',
                  ),
                ),
              ],
            ),
          ],
          const SizedBox(height: 14),
          ListEntryCard(
            icon: session.hasWarga ? Icons.home_outlined : Icons.link,
            title: session.hasWarga
                ? 'Buka aplikasi warga'
                : profile.household != null
                ? 'Masuk juga sebagai warga'
                : 'Hubungkan akun warga',
            subtitle: Text(
              session.hasWarga
                  ? 'Masuk sebagai ${session.profile?.household?.headName ?? 'warga'}: '
                        'surat, pengaduan, dan tombol darurat keluarga'
                  : profile.household != null
                  ? 'KK ${profile.household!.headName}'
                        '${profile.household!.rtCode != null ? ' · ${profile.household!.rtCode}' : ''}. '
                        'Untuk surat, pengaduan, dan tombol darurat keluarga.'
                  : 'Untuk surat, pengaduan, dan tombol darurat atas nama keluarga',
            ),
            trailing: Icon(
              session.hasWarga ? Icons.swap_horiz : Icons.chevron_right_rounded,
              color: AppColors.navy.withValues(alpha: 0.4),
            ),
            onTap: session.hasWarga
                ? () {
                    session.switchMode(SessionMode.warga);
                    context.go(AppRoutes.home);
                  }
                : () => context.push(AppRoutes.staffLinkWarga),
          ),
          const SizedBox(height: 14),
          SectionCard(
            padding: const EdgeInsets.symmetric(vertical: 6),
            children: [
              if (!satpam) ...[
                _StaffMenuTile(
                  icon: Icons.payments_outlined,
                  label: 'Verifikasi billing kas RT',
                  subtitle: 'Segera hadir — pratinjau UI',
                  onTap: () => context.push(AppRoutes.staffBilling),
                ),
                const Divider(height: 1, indent: 68),
                _StaffMenuTile(
                  icon: Icons.menu_book_outlined,
                  label: 'Buku data warga RT',
                  subtitle: 'Segera hadir — pakai dashboard dulu',
                  onTap: () => context.push(AppRoutes.staffResidents),
                ),
                const Divider(height: 1, indent: 68),
              ],
              _StaffMenuTile(
                icon: Icons.lock_outline,
                label: 'Ganti password',
                onTap: () => context.push(AppRoutes.changePassword),
              ),
              if (!satpam) ...[
                const Divider(height: 1, indent: 68),
                _StaffMenuTile(
                  icon: Icons.open_in_browser,
                  label: 'Buka dashboard web',
                  subtitle: 'Keuangan, data warga, dan pengaturan lanjutan',
                  onTap: () => _openDashboard(context),
                ),
              ],
              const Divider(height: 1, indent: 68),
              _StaffMenuTile(
                icon: Icons.logout,
                label: satpam
                    ? 'Keluar dari akun satpam'
                    : 'Keluar dari akun pengurus',
                destructive: true,
                onTap: () => _logout(context, satpam: satpam),
              ),
            ],
          ),
        ],
      ),
    );
  }
}

class _StaffMenuTile extends StatelessWidget {
  const _StaffMenuTile({
    required this.icon,
    required this.label,
    required this.onTap,
    this.subtitle,
    this.destructive = false,
  });

  final IconData icon;
  final String label;
  final String? subtitle;
  final VoidCallback onTap;
  final bool destructive;

  @override
  Widget build(BuildContext context) {
    final color = destructive ? AppColors.error : AppColors.navy;
    return ListTile(
      contentPadding: const EdgeInsets.symmetric(horizontal: 16, vertical: 2),
      leading: IconWell(
        icon: icon,
        color: color,
        background: destructive ? AppColors.redSoft : AppColors.blueSoft,
        size: 40,
        iconSize: 20,
        radius: 11,
      ),
      title: Text(
        label,
        style: TextStyle(
          color: destructive ? AppColors.error : null,
          fontWeight: FontWeight.w600,
        ),
      ),
      subtitle: subtitle == null
          ? null
          : Text(subtitle!, style: Theme.of(context).textTheme.bodySmall),
      trailing: Icon(
        Icons.chevron_right_rounded,
        color: AppColors.navy.withValues(alpha: 0.4),
      ),
      onTap: onTap,
    );
  }
}
