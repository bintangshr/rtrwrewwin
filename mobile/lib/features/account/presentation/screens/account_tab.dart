import 'package:flutter/foundation.dart';
import 'package:flutter/material.dart';
import 'package:go_router/go_router.dart';

import '../../../../app/app_router.dart';
import '../../../../app/app_services.dart';
import '../../../../core/format/formatters.dart';
import '../../../../core/network/api_exception.dart';
import '../../../../core/theme/app_colors.dart';
import '../../../../core/widgets/app_states.dart';
import '../../../../core/widgets/civic_bottom_nav.dart';
import '../../../../core/widgets/form_parts.dart';
import '../../../../core/widgets/page_heading.dart';
import '../../../../core/widgets/status_chip.dart';
import '../../domain/account_models.dart';
import '../../domain/session_controller.dart';

class AccountTab extends StatelessWidget {
  const AccountTab({super.key});

  Future<void> _logout(BuildContext context) async {
    final hasStaff = SessionScope.of(context).hasStaff;
    final ok = await confirmAction(
      context,
      title: 'Keluar dari akun?',
      message: hasStaff
          ? 'Akun pengurus di HP ini tetap masuk, tetapi HP ini tidak lagi '
                'menerima notifikasi darurat.'
          : 'Anda perlu masuk lagi dengan No. HP/NIK dan password.',
      confirmLabel: 'Keluar',
      destructive: true,
    );
    if (ok && context.mounted) await SessionScope.of(context).logout();
  }

  Future<void> _refresh(BuildContext context) async {
    try {
      await SessionScope.of(context).refreshProfile();
    } on ApiException catch (e) {
      if (context.mounted) showSnack(context, e.message);
    }
  }

  Future<void> _openHousehold(BuildContext context) async {
    if (!SessionScope.of(context).canEditHousehold) {
      showSnack(
        context,
        'Data KK terkunci sampai pengurus RT menyetujui pendaftaran.',
      );
      return;
    }
    final saved = await context.push<bool>(AppRoutes.household);
    if (saved == true && context.mounted) {
      showSnack(context, 'Data keluarga berhasil diperbarui.');
    }
  }

  Future<void> _openKtp(BuildContext context) async {
    if (!SessionScope.of(context).canEditHousehold) {
      showSnack(
        context,
        'Data KK terkunci sampai pengurus RT menyetujui pendaftaran.',
      );
      return;
    }
    final saved = await context.push<bool>(AppRoutes.ktp);
    if (saved == true && context.mounted) {
      showSnack(context, 'Foto KTP berhasil diperbarui.');
    }
  }

  Future<void> _openMembers(BuildContext context) async {
    if (!SessionScope.of(context).canEditHousehold) {
      showSnack(
        context,
        'Data KK terkunci sampai pengurus RT menyetujui pendaftaran.',
      );
      return;
    }
    final saved = await context.push<bool>(AppRoutes.members);
    if (saved == true && context.mounted) {
      showSnack(context, 'Daftar anggota keluarga berhasil diperbarui.');
    }
  }

  @override
  Widget build(BuildContext context) {
    final session = SessionScope.of(context);
    final profile = session.profile;
    if (profile == null) return const SizedBox.shrink();
    final household = profile.household;
    final locked = profile.householdLocked;
    final theme = Theme.of(context);
    final displayName = locked
        ? 'Menunggu persetujuan'
        : (household?.headName ?? 'Warga');
    final initials = displayName
        .split(' ')
        .where((p) => p.isNotEmpty)
        .take(2)
        .map((p) => p[0].toUpperCase())
        .join();

    final bottomClearance = CivicBottomNav.contentClearance(
      context,
      withSosFab: session.isApproved,
    );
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
            kicker: 'Identitas Warga',
            title: 'Profil keluarga',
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
                  displayName,
                  textAlign: TextAlign.center,
                  style: theme.textTheme.titleLarge?.copyWith(
                    color: Colors.white,
                    fontWeight: FontWeight.w700,
                  ),
                ),
                const SizedBox(height: 10),
                profile.isApproved
                    ? const StatusChip(
                        label: 'Terverifikasi RT',
                        tone: StatusTone.success,
                      )
                    : const StatusChip(
                        label: 'Menunggu persetujuan RT',
                        tone: StatusTone.info,
                      ),
              ],
            ),
          ),
          const SizedBox(height: 14),
          if (locked) ...[
            SectionCard(
              padding: const EdgeInsets.all(20),
              children: [
                Text(
                  'NIK Anda sudah tercatat pengurus RT. Detail KK dan foto KTP '
                  'baru bisa dilihat atau dilengkapi setelah pendaftaran disetujui.',
                  style: theme.textTheme.bodyMedium?.copyWith(
                    color: AppColors.muted,
                    height: 1.4,
                  ),
                ),
              ],
            ),
            const SizedBox(height: 14),
            NoticeBanner(
              icon: Icons.lock_outline,
              background: AppColors.primaryFixed,
              foreground: AppColors.navy,
              message:
                  'Menunggu persetujuan pengurus RT. Hubungi pengurus bila butuh konfirmasi.',
              action: TextButton(
                onPressed: () => context.push(AppRoutes.rtContact),
                child: const Text('Hubungi RT'),
              ),
            ),
          ] else if (household != null) ...[
            SectionCard(
              padding: const EdgeInsets.all(20),
              children: [
                InfoRow(label: 'Wilayah', value: '${household.rtCode} / RW 08'),
                InfoRow(label: 'NIK', value: household.nikMasked),
                InfoRow(label: 'No. HP', value: formatPhone(household.phone)),
                InfoRow(
                  label: 'Alamat',
                  value: [
                    if (household.houseNo != null) 'No. ${household.houseNo}',
                    if (household.street != null) household.street!,
                  ].join(', ').ifEmpty('-'),
                ),
                InfoRow(
                  label: 'Anggota',
                  value: '${household.memberCount} orang',
                ),
              ],
            ),
            if (!profile.isApproved) ...[
              const SizedBox(height: 14),
              NoticeBanner(
                icon: Icons.hourglass_top_outlined,
                background: AppColors.primaryFixed,
                foreground: AppColors.navy,
                message: household.complete
                    ? 'Menunggu persetujuan pengurus ${household.rtCode}. '
                          'Hubungi pengurus bila butuh konfirmasi.'
                    : 'Lengkapi ${household.missing.map((m) => m.label).join(', ')} '
                          'agar pengurus ${household.rtCode} bisa memverifikasi akun Anda.',
                action: TextButton(
                  onPressed: () => context.push(
                    household.complete
                        ? AppRoutes.rtContact
                        : (household.missing.any((m) => m.key == 'ktp') &&
                                  household.missing.length == 1
                              ? AppRoutes.ktp
                              : AppRoutes.household),
                  ),
                  child: Text(
                    household.complete ? 'Hubungi RT' : 'Lengkapi data',
                  ),
                ),
              ),
            ] else if (!household.complete) ...[
              const SizedBox(height: 14),
              NoticeBanner(
                icon: Icons.assignment_late_outlined,
                background: AppColors.primaryFixed,
                foreground: AppColors.navy,
                message:
                    'Data belum lengkap: ${household.missing.map((m) => m.label).join(', ')}. '
                    'Lengkapi agar bisa mengajukan surat.',
              ),
            ],
            const SizedBox(height: 14),
            _MenuCard(
              title: 'DATA KELUARGA',
              items: [
                _MenuItem(
                  icon: Icons.home_work_outlined,
                  label: 'Data KK & tempat tinggal',
                  done: !_missingAny(household, const [
                    'kkNumber',
                    'houseNo',
                    'residenceStatus',
                    'rental',
                  ]),
                  onTap: () => _openHousehold(context),
                ),
                _MenuItem(
                  icon: Icons.groups_outlined,
                  label: 'Anggota keluarga',
                  subtitle: household.memberCount <= 1
                      ? 'Hanya kepala keluarga — ketuk untuk menambah'
                      : '${household.memberCount} orang tercatat',
                  onTap: () => _openMembers(context),
                ),
                _MenuItem(
                  icon: Icons.badge_outlined,
                  label: 'Foto KTP',
                  done: household.hasKtp,
                  onTap: () => _openKtp(context),
                ),
              ],
            ),
          ],
          const SizedBox(height: 14),
          _MenuCard(
            title: 'BANTUAN & KEAMANAN AKUN',
            items: [
              if (profile.isApproved) ...[
                _MenuItem(
                  icon: Icons.support_agent,
                  label: 'Kontak pengurus RT',
                  onTap: () => context.push(AppRoutes.rtContact),
                ),
                _MenuItem(
                  icon: Icons.payments_outlined,
                  label: 'Iuran RT',
                  subtitle: 'Segera hadir — tanya pengurus RT',
                  onTap: () => context.push(AppRoutes.iuran),
                ),
                _MenuItem(
                  icon: Icons.security_outlined,
                  label: 'Satpam bertugas',
                  subtitle: 'Siapa yang jaga RT Anda sekarang',
                  onTap: () => context.push(AppRoutes.satpam),
                ),
                _MenuItem(
                  icon: Icons.videocam_outlined,
                  label: 'CCTV RW 08',
                  subtitle: 'Segera hadir — pantau di Pos Induk',
                  onTap: () => context.push(AppRoutes.cctv),
                ),
              ],
              _MenuItem(
                icon: Icons.notifications_outlined,
                label: 'Notifikasi',
                onTap: () => context.push(AppRoutes.notifications),
              ),
              _MenuItem(
                icon: Icons.password_outlined,
                label: 'Ganti password',
                onTap: () => context.push(AppRoutes.changePassword),
              ),
              _MenuItem(
                icon: Icons.help_outline,
                label: 'Bantuan & FAQ',
                onTap: () => context.push(AppRoutes.help),
              ),
              // Sesi pengurus memakai cookie refresh; di web cukup dashboard.
              if (!kIsWeb)
                session.hasStaff
                    ? _MenuItem(
                        icon: Icons.admin_panel_settings_outlined,
                        label: session.staff?.isSecurity == true
                            ? 'Buka mode satpam'
                            : 'Buka mode pengurus',
                        onTap: () {
                          session.switchMode(SessionMode.staff);
                          context.go(AppRoutes.staffHome);
                        },
                      )
                    : _MenuItem(
                        icon: Icons.admin_panel_settings_outlined,
                        label: 'Masuk sebagai pengurus RT/RW',
                        onTap: () => context.push(AppRoutes.staffLogin),
                      ),
            ],
          ),
          const SizedBox(height: 16),
          OutlinedButton.icon(
            onPressed: () => _logout(context),
            icon: const Icon(Icons.logout, size: 18),
            label: const Text('Keluar dari akun'),
          ),
        ],
      ),
    );
  }

  bool _missingAny(Household household, List<String> keys) =>
      household.missing.any((m) => keys.contains(m.key));
}

extension on String {
  String ifEmpty(String fallback) => isEmpty ? fallback : this;
}

class _MenuItem {
  const _MenuItem({
    required this.icon,
    required this.label,
    required this.onTap,
    this.subtitle,
    this.done,
  });

  final IconData icon;
  final String label;
  final String? subtitle;
  final VoidCallback onTap;
  final bool? done;
}

class _MenuCard extends StatelessWidget {
  const _MenuCard({required this.title, required this.items});

  final String title;
  final List<_MenuItem> items;

  @override
  Widget build(BuildContext context) {
    return DecoratedBox(
      decoration: BoxDecoration(
        color: Colors.white,
        borderRadius: BorderRadius.circular(AppColors.radiusCard),
        border: Border.all(color: AppColors.outline.withValues(alpha: 0.55)),
        boxShadow: AppColors.cardShadow,
      ),
      child: Padding(
        padding: const EdgeInsets.symmetric(vertical: 10),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Padding(
              padding: const EdgeInsets.fromLTRB(18, 8, 18, 6),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Text(
                    title,
                    style: Theme.of(context).textTheme.labelMedium?.copyWith(
                      color: AppColors.navy,
                      letterSpacing: 1.1,
                      fontWeight: FontWeight.w700,
                    ),
                  ),
                  const SizedBox(height: 6),
                  Container(
                    width: 28,
                    height: 2.5,
                    decoration: BoxDecoration(
                      color: AppColors.navy,
                      borderRadius: BorderRadius.circular(2),
                    ),
                  ),
                ],
              ),
            ),
            for (final item in items)
              ListTile(
                leading: Container(
                  width: 40,
                  height: 40,
                  decoration: BoxDecoration(
                    color: AppColors.blueSoft,
                    borderRadius: BorderRadius.circular(AppColors.radiusWell),
                  ),
                  child: Icon(item.icon, color: AppColors.navy, size: 20),
                ),
                title: Text(item.label),
                subtitle: item.subtitle == null
                    ? null
                    : Text(
                        item.subtitle!,
                        style: Theme.of(
                          context,
                        ).textTheme.bodySmall?.copyWith(color: AppColors.muted),
                      ),
                trailing: Row(
                  mainAxisSize: MainAxisSize.min,
                  children: [
                    if (item.done == false)
                      const StatusChip(
                        label: 'Lengkapi',
                        tone: StatusTone.warning,
                      ),
                    if (item.done == true)
                      const Icon(
                        Icons.check_circle,
                        color: AppColors.success,
                        semanticLabel: 'Lengkap',
                      ),
                    const SizedBox(width: 4),
                    Icon(
                      Icons.chevron_right_rounded,
                      color: AppColors.navy.withValues(alpha: 0.4),
                    ),
                  ],
                ),
                onTap: item.onTap,
              ),
          ],
        ),
      ),
    );
  }
}
