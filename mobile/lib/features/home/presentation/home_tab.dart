import 'package:flutter/material.dart';
import 'package:go_router/go_router.dart';

import '../../../app/app_router.dart';
import '../../../app/app_services.dart';
import '../../../app/app_shell.dart';
import '../../../core/theme/app_colors.dart';
import '../../../core/widgets/async_view.dart';
import '../../../core/widgets/auth_image.dart';
import '../../../core/widgets/civic_bottom_nav.dart';
import '../../../core/widgets/form_parts.dart';
import '../../../core/widgets/list_entry_card.dart';
import '../../../core/widgets/page_heading.dart';
import '../../../core/widgets/section_header.dart';
import '../../account/domain/account_models.dart';
import '../../announcements/domain/announcement_models.dart';
import '../../emergencies/domain/emergency_models.dart';
import '../../security/domain/shift_models.dart';
import '../../security/presentation/duty_widgets.dart';
import '../domain/home_summary.dart';

typedef _HomeData = ({
  HomeSummary summary,
  int? activeEmergencies,
  Announcement? latestAnnouncement,
  WargaOnDuty? onDuty,
});

class HomeTab extends StatelessWidget {
  const HomeTab({super.key, required this.onOpenTab});

  final ValueChanged<ShellTab> onOpenTab;

  Future<_HomeData> _load(BuildContext context) async {
    final services = AppScope.of(context);
    final session = services.session;
    final summary = await services.home.summary();
    services.notifications.setUnread(summary.notificationsUnread);
    if (summary.approval != session.profile?.approval) {
      await session.refreshProfile();
    }
    int? activeEmergencies;
    Announcement? latestAnnouncement;
    WargaOnDuty? onDuty;
    if (summary.approval == Approval.approved) {
      try {
        activeEmergencies = (await services.emergencies.list(
          status: EmergencyStatus.active,
          pageSize: 1,
        )).active;
      } catch (_) {}
      try {
        final page = await services.announcements.list(page: 1, pageSize: 1);
        if (page.items.isNotEmpty) latestAnnouncement = page.items.first;
      } catch (_) {}
      try {
        onDuty = await services.security.wargaOnDuty();
      } catch (_) {}
    }
    return (
      summary: summary,
      activeEmergencies: activeEmergencies,
      latestAnnouncement: latestAnnouncement,
      onDuty: onDuty,
    );
  }

  static Future<void> _openForm(
    BuildContext context,
    String route,
    Future<void> Function() reload, {
    String? success,
  }) async {
    final saved = await context.push<bool>(route);
    if (!context.mounted) return;
    await reload();
    if (saved == true && success != null && context.mounted) {
      showSnack(context, success);
    }
  }

  @override
  Widget build(BuildContext context) {
    return AsyncView<_HomeData>(
      load: () => _load(context),
      refreshOn: AppScope.of(context).dataChanged,
      builder: (context, data, reload) {
        final summary = data.summary;
        final theme = Theme.of(context);
        final withSosFab = summary.approval == Approval.approved;
        // Cukup clear SOS FAB; jangan menambah jurang kosong di ujung feed.
        final bottomClearance = CivicBottomNav.contentClearance(
          context,
          withSosFab: withSosFab,
          extra: 8,
        );
        return RefreshIndicator(
          onRefresh: reload,
          child: ListView(
            padding: EdgeInsets.fromLTRB(
              AppColors.gutterMobile,
              8,
              AppColors.gutterMobile,
              bottomClearance,
            ),
            children: [
              _IdentityCard(summary: summary, theme: theme),
              const SizedBox(height: 10),
              if (summary.approval != Approval.approved) ...[
                _VerificationProgressCard(
                  rt: summary.rt,
                  householdLocked: summary.householdLocked,
                  complete: summary.complete,
                  missing: summary.missing,
                  onComplete: () => _openForm(
                    context,
                    summary.missing.any((m) => m.key == 'ktp') &&
                            summary.missing.length == 1
                        ? AppRoutes.ktp
                        : AppRoutes.household,
                    reload,
                    success: 'Data berhasil diperbarui.',
                  ),
                  onContactRt: () => context.push(AppRoutes.rtContact),
                ),
                const SizedBox(height: 10),
              ] else if (!summary.complete) ...[
                _CompletenessCard(
                  missing: summary.missing,
                  open: (item) => item.key == 'ktp'
                      ? _openForm(
                          context,
                          AppRoutes.ktp,
                          reload,
                          success: 'Foto KTP berhasil diperbarui.',
                        )
                      : _openForm(
                          context,
                          AppRoutes.household,
                          reload,
                          success: 'Data keluarga berhasil diperbarui.',
                        ),
                ),
                const SizedBox(height: 10),
              ],
              if (summary.approval == Approval.approved) ...[
                _SosBanner(
                  active: data.activeEmergencies ?? 0,
                  onSend: () =>
                      _openForm(context, AppRoutes.emergencyCreate, reload),
                  onOpenList: () =>
                      _openForm(context, AppRoutes.emergencies, reload),
                ),
                if (data.onDuty != null) ...[
                  const SizedBox(height: 10),
                  DutyAutoReload(
                    at: data.onDuty!.nextChangeAt,
                    onReload: () => reload(),
                    child: OnDutyCard(
                      duty: data.onDuty!,
                      onOpenAll: () => context.push(AppRoutes.satpam),
                    ),
                  ),
                ],
                const SizedBox(height: 10),
                if ((summary.lettersInProgress ?? 0) > 0 ||
                    (summary.lettersNeedFix ?? 0) > 0) ...[
                  _LetterTrackerCard(
                    summary: summary,
                    onOpen: () => onOpenTab(ShellTab.letters),
                  ),
                  const SizedBox(height: 10),
                ],
                _QuickServices(
                  onLetter: () => _openForm(
                    context,
                    summary.complete
                        ? AppRoutes.letterCreate
                        : (summary.missing.any((m) => m.key == 'ktp') &&
                                  summary.missing.length == 1
                              ? AppRoutes.ktp
                              : AppRoutes.household),
                    reload,
                  ),
                  onComplaint: () => _openForm(
                    context,
                    AppRoutes.complaintCreate,
                    reload,
                    success: 'Berhasil dikirim ke pengurus RT.',
                  ),
                  onAnnouncements: () => context.push(AppRoutes.announcements),
                  onLetters: () => onOpenTab(ShellTab.letters),
                  onRt: () => context.push(AppRoutes.rtContact),
                  onEmergencies: () =>
                      _openForm(context, AppRoutes.emergencies, reload),
                ),
                if (data.latestAnnouncement != null) ...[
                  const SizedBox(height: 8),
                  Row(
                    children: [
                      Expanded(
                        child: Text(
                          'Kabar Lingkungan',
                          style: theme.textTheme.titleMedium?.copyWith(
                            fontWeight: FontWeight.w700,
                          ),
                        ),
                      ),
                      TextButton(
                        onPressed: () => context.push(AppRoutes.announcements),
                        style: TextButton.styleFrom(
                          padding: const EdgeInsets.symmetric(horizontal: 8),
                          minimumSize: const Size(0, 36),
                          tapTargetSize: MaterialTapTargetSize.shrinkWrap,
                        ),
                        child: const Text('Semua'),
                      ),
                    ],
                  ),
                  const SizedBox(height: 6),
                  _AnnouncementPreview(
                    item: data.latestAnnouncement!,
                    imagePath: AppScope.of(
                      context,
                    ).announcements.imagePath(data.latestAnnouncement!.id),
                    onOpen: () => context.push(
                      '/announcements/${data.latestAnnouncement!.id}',
                    ),
                  ),
                ],
              ],
            ],
          ),
        );
      },
    );
  }
}

class _IdentityCard extends StatelessWidget {
  const _IdentityCard({required this.summary, required this.theme});

  final HomeSummary summary;
  final ThemeData theme;

  @override
  Widget build(BuildContext context) {
    final verified = summary.approval == Approval.approved;
    final hour = DateTime.now().hour;
    final greet = hour < 11
        ? 'Selamat pagi'
        : hour < 15
        ? 'Selamat siang'
        : hour < 18
        ? 'Selamat sore'
        : 'Selamat malam';
    return DecoratedBox(
      decoration: BoxDecoration(
        color: Colors.white,
        borderRadius: BorderRadius.circular(AppColors.radiusCard),
        border: AppColors.cardBorder,
        boxShadow: AppColors.cardShadow,
      ),
      child: ClipRRect(
        borderRadius: BorderRadius.circular(AppColors.radiusCard),
        child: Stack(
          children: [
            Positioned(
              right: -36,
              top: -36,
              child: Container(
                width: 110,
                height: 110,
                decoration: BoxDecoration(
                  shape: BoxShape.circle,
                  color: AppColors.primaryFixed.withValues(alpha: 0.4),
                ),
              ),
            ),
            Padding(
              padding: const EdgeInsets.fromLTRB(14, 12, 14, 12),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.stretch,
                children: [
                  Row(
                    children: [
                      Expanded(
                        child: Column(
                          crossAxisAlignment: CrossAxisAlignment.start,
                          children: [
                            Container(
                              padding: const EdgeInsets.symmetric(
                                horizontal: 8,
                                vertical: 3,
                              ),
                              decoration: BoxDecoration(
                                color: AppColors.primaryFixed.withValues(
                                  alpha: verified ? 0.55 : 0.75,
                                ),
                                borderRadius: BorderRadius.circular(999),
                              ),
                              child: Row(
                                mainAxisSize: MainAxisSize.min,
                                children: [
                                  Icon(
                                    verified
                                        ? Icons.verified
                                        : Icons.hourglass_top,
                                    size: 13,
                                    color: AppColors.navy,
                                  ),
                                  const SizedBox(width: 4),
                                  Text(
                                    verified
                                        ? 'Terverifikasi'
                                        : 'Menunggu verifikasi',
                                    style: theme.textTheme.labelSmall?.copyWith(
                                      color: AppColors.navy,
                                      fontWeight: FontWeight.w800,
                                      fontSize: 10,
                                    ),
                                  ),
                                ],
                              ),
                            ),
                            const SizedBox(height: 6),
                            Text(
                              '$greet, ${summary.name}',
                              maxLines: 1,
                              overflow: TextOverflow.ellipsis,
                              style: theme.textTheme.titleMedium?.copyWith(
                                fontWeight: FontWeight.w800,
                                letterSpacing: -0.2,
                              ),
                            ),
                            const SizedBox(height: 2),
                            Text(
                              [
                                if (summary.houseNo != null)
                                  'No. ${summary.houseNo}',
                                summary.rt,
                                'RW 08',
                              ].join(' · '),
                              maxLines: 1,
                              overflow: TextOverflow.ellipsis,
                              style: theme.textTheme.bodySmall?.copyWith(
                                color: AppColors.muted,
                              ),
                            ),
                          ],
                        ),
                      ),
                      IconWell(
                        icon: verified
                            ? Icons.verified
                            : Icons.hourglass_top_rounded,
                        color: AppColors.navy,
                        background: AppColors.surfaceContainer,
                        size: 40,
                        iconSize: 20,
                      ),
                    ],
                  ),
                  if (verified) ...[
                    const SizedBox(height: 10),
                    DecoratedBox(
                      decoration: BoxDecoration(
                        color: AppColors.surfaceContainerLow,
                        borderRadius: BorderRadius.circular(12),
                        border: Border.all(
                          color: AppColors.outline.withValues(alpha: 0.35),
                        ),
                      ),
                      child: Padding(
                        padding: const EdgeInsets.symmetric(
                          vertical: 8,
                          horizontal: 6,
                        ),
                        child: Row(
                          children: [
                            _MiniStat(
                              label: 'Proses',
                              value: '${summary.lettersInProgress ?? 0}',
                              color: AppColors.navy,
                            ),
                            _MiniStat(
                              label: 'Selesai',
                              value: '${summary.lettersDone ?? 0}',
                              color: AppColors.success,
                            ),
                            _MiniStat(
                              label: 'Laporan',
                              value: '${summary.complaintsOpen ?? 0}',
                              color: AppColors.ink,
                            ),
                          ],
                        ),
                      ),
                    ),
                  ],
                ],
              ),
            ),
          ],
        ),
      ),
    );
  }
}

class _MiniStat extends StatelessWidget {
  const _MiniStat({
    required this.label,
    required this.value,
    required this.color,
  });

  final String label;
  final String value;
  final Color color;

  @override
  Widget build(BuildContext context) {
    return Expanded(
      child: Column(
        children: [
          Text(
            label.toUpperCase(),
            textAlign: TextAlign.center,
            style: Theme.of(context).textTheme.labelSmall?.copyWith(
              color: AppColors.muted,
              fontSize: 10,
              letterSpacing: 0.4,
            ),
          ),
          const SizedBox(height: 2),
          Text(
            value,
            style: Theme.of(context).textTheme.labelLarge?.copyWith(
              color: color,
              fontWeight: FontWeight.w700,
            ),
          ),
        ],
      ),
    );
  }
}

class _SosBanner extends StatelessWidget {
  const _SosBanner({
    required this.active,
    required this.onSend,
    required this.onOpenList,
  });

  final int active;
  final VoidCallback onSend;
  final VoidCallback onOpenList;

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    return DecoratedBox(
      decoration: BoxDecoration(
        gradient: AppColors.sosGradient,
        borderRadius: BorderRadius.circular(AppColors.radiusCard),
        boxShadow: AppColors.glassShadow,
      ),
      child: ClipRRect(
        borderRadius: BorderRadius.circular(AppColors.radiusCard),
        child: Material(
          color: Colors.transparent,
          child: InkWell(
            // Tap area utama = atur SOS; chip sinyal aktif punya gesture sendiri.
            onTap: onSend,
            child: Padding(
              padding: const EdgeInsets.fromLTRB(14, 12, 12, 12),
              child: Row(
                children: [
                  Expanded(
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Row(
                          children: [
                            Text(
                              'Pusat Siaga',
                              style: theme.textTheme.labelSmall?.copyWith(
                                color: AppColors.primaryFixed,
                                fontWeight: FontWeight.w800,
                                letterSpacing: 0.5,
                              ),
                            ),
                            const SizedBox(width: 8),
                            GestureDetector(
                              onTap: active > 0 ? onOpenList : null,
                              child: Container(
                                padding: const EdgeInsets.symmetric(
                                  horizontal: 8,
                                  vertical: 2,
                                ),
                                decoration: BoxDecoration(
                                  color: Colors.white.withValues(alpha: 0.18),
                                  borderRadius: BorderRadius.circular(999),
                                ),
                                child: Text(
                                  active > 0 ? '$active aktif' : 'Siaga 24 jam',
                                  style: theme.textTheme.labelSmall?.copyWith(
                                    color: Colors.white,
                                    fontWeight: FontWeight.w600,
                                    fontSize: 10,
                                  ),
                                ),
                              ),
                            ),
                          ],
                        ),
                        const SizedBox(height: 4),
                        Text(
                          'Pos Keamanan Gerbang Utama',
                          maxLines: 1,
                          overflow: TextOverflow.ellipsis,
                          style: theme.textTheme.titleSmall?.copyWith(
                            color: Colors.white,
                            fontWeight: FontWeight.w800,
                          ),
                        ),
                        Text(
                          'Darurat medis & kamtibmas',
                          style: theme.textTheme.labelSmall?.copyWith(
                            color: AppColors.primaryFixedDim,
                          ),
                        ),
                      ],
                    ),
                  ),
                  const SizedBox(width: 8),
                  DecoratedBox(
                    decoration: BoxDecoration(
                      color: AppColors.redContainer,
                      borderRadius: BorderRadius.circular(AppColors.radiusCta),
                    ),
                    child: Padding(
                      padding: const EdgeInsets.symmetric(
                        horizontal: 14,
                        vertical: 10,
                      ),
                      child: Row(
                        mainAxisSize: MainAxisSize.min,
                        children: [
                          const Icon(
                            Icons.emergency,
                            size: 16,
                            color: Colors.white,
                          ),
                          const SizedBox(width: 5),
                          Text(
                            'Atur SOS',
                            style: theme.textTheme.labelMedium?.copyWith(
                              color: Colors.white,
                              fontWeight: FontWeight.w800,
                            ),
                          ),
                        ],
                      ),
                    ),
                  ),
                ],
              ),
            ),
          ),
        ),
      ),
    );
  }
}

class _LetterTrackerCard extends StatelessWidget {
  const _LetterTrackerCard({required this.summary, required this.onOpen});

  final HomeSummary summary;
  final VoidCallback onOpen;

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    final needFix = (summary.lettersNeedFix ?? 0) > 0;
    final inProgress = summary.lettersInProgress ?? 0;
    return DecoratedBox(
      decoration: BoxDecoration(
        color: Colors.white,
        borderRadius: BorderRadius.circular(AppColors.radiusCard),
        boxShadow: AppColors.cardShadow,
      ),
      child: Material(
        color: Colors.transparent,
        child: InkWell(
          onTap: onOpen,
          borderRadius: BorderRadius.circular(AppColors.radiusCard),
          child: Padding(
            padding: const EdgeInsets.all(16),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.stretch,
              children: [
                Row(
                  children: [
                    IconWell(
                      icon: Icons.hourglass_top,
                      color: AppColors.red,
                      background: AppColors.redSoft,
                      size: 28,
                      iconSize: 16,
                    ),
                    const SizedBox(width: 8),
                    Expanded(
                      child: Text(
                        'Pelacakan Surat Berjalan',
                        style: theme.textTheme.labelLarge?.copyWith(
                          fontWeight: FontWeight.w700,
                        ),
                      ),
                    ),
                    Container(
                      padding: const EdgeInsets.symmetric(
                        horizontal: 8,
                        vertical: 2,
                      ),
                      decoration: BoxDecoration(
                        color: AppColors.surfaceContainerHigh,
                        borderRadius: BorderRadius.circular(999),
                      ),
                      child: Text(
                        needFix
                            ? '$inProgress perlu perbaikan'
                            : '$inProgress diproses',
                        style: theme.textTheme.labelSmall?.copyWith(
                          color: AppColors.navy,
                          fontWeight: FontWeight.w600,
                        ),
                      ),
                    ),
                  ],
                ),
                const SizedBox(height: 10),
                DecoratedBox(
                  decoration: BoxDecoration(
                    color: AppColors.surfaceContainerLow,
                    borderRadius: BorderRadius.circular(12),
                  ),
                  child: Padding(
                    padding: const EdgeInsets.all(12),
                    child: Text(
                      needFix
                          ? 'Ada surat yang perlu diperbaiki. Ketuk untuk membuka daftar.'
                          : 'Pantau progres verifikasi RT/RW dan unduh saat terbit.',
                      style: theme.textTheme.bodyMedium?.copyWith(
                        color: AppColors.muted,
                      ),
                    ),
                  ),
                ),
              ],
            ),
          ),
        ),
      ),
    );
  }
}

class _QuickServices extends StatelessWidget {
  const _QuickServices({
    required this.onLetter,
    required this.onComplaint,
    required this.onAnnouncements,
    required this.onLetters,
    required this.onRt,
    required this.onEmergencies,
  });

  final VoidCallback onLetter;
  final VoidCallback onComplaint;
  final VoidCallback onAnnouncements;
  final VoidCallback onLetters;
  final VoidCallback onRt;
  final VoidCallback onEmergencies;

  @override
  Widget build(BuildContext context) {
    // Hanya layanan live di beranda. Iuran/CCTV (pratinjau) tetap di tab/Akun.
    final items = [
      (Icons.drafts_outlined, 'Buat Surat', AppColors.navy, onLetter),
      (Icons.folder_open_outlined, 'Surat Saya', AppColors.navy, onLetters),
      (
        Icons.mark_chat_unread_outlined,
        'Kritik/Saran',
        AppColors.red,
        onComplaint,
      ),
      (
        Icons.warning_amber_outlined,
        'Riwayat SOS',
        AppColors.red,
        onEmergencies,
      ),
      (Icons.newspaper_outlined, 'Edaran', AppColors.navy, onAnnouncements),
      (Icons.contact_phone_outlined, 'Pengurus', AppColors.navy, onRt),
    ];

    // Row×Row — jangan GridView+shrinkWrap di dalam ListView
    // (sering mengalokasikan tinggi ~2×, jadi jurang kosong di bawah tile).
    const gap = 8.0;
    const tileH = 88.0;
    Widget row(List<(IconData, String, Color, VoidCallback)> cells) {
      return SizedBox(
        height: tileH,
        child: Row(
          children: [
            for (var i = 0; i < cells.length; i++) ...[
              if (i > 0) const SizedBox(width: gap),
              Expanded(
                child: _ServiceTile(
                  icon: cells[i].$1,
                  label: cells[i].$2,
                  color: cells[i].$3,
                  onTap: cells[i].$4,
                ),
              ),
            ],
          ],
        ),
      );
    }

    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        Text(
          'Layanan Kilat',
          style: Theme.of(
            context,
          ).textTheme.titleMedium?.copyWith(fontWeight: FontWeight.w700),
        ),
        const SizedBox(height: 8),
        row(items.sublist(0, 3)),
        const SizedBox(height: gap),
        row(items.sublist(3, 6)),
      ],
    );
  }
}

class _ServiceTile extends StatelessWidget {
  const _ServiceTile({
    required this.icon,
    required this.label,
    required this.color,
    required this.onTap,
  });

  final IconData icon;
  final String label;
  final Color color;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) {
    return DecoratedBox(
      decoration: BoxDecoration(
        color: Colors.white,
        borderRadius: BorderRadius.circular(14),
        border: AppColors.cardBorder,
        boxShadow: AppColors.cardShadow,
      ),
      child: Material(
        color: Colors.transparent,
        borderRadius: BorderRadius.circular(14),
        clipBehavior: Clip.antiAlias,
        child: InkWell(
          onTap: onTap,
          child: Padding(
            padding: const EdgeInsets.symmetric(horizontal: 6, vertical: 8),
            child: Column(
              mainAxisAlignment: MainAxisAlignment.center,
              children: [
                Container(
                  width: 40,
                  height: 40,
                  decoration: BoxDecoration(
                    color: color.withValues(alpha: 0.12),
                    shape: BoxShape.circle,
                  ),
                  child: Icon(icon, color: color, size: 22),
                ),
                const SizedBox(height: 6),
                Text(
                  label,
                  textAlign: TextAlign.center,
                  maxLines: 2,
                  overflow: TextOverflow.ellipsis,
                  style: Theme.of(context).textTheme.labelSmall?.copyWith(
                    fontWeight: FontWeight.w700,
                    color: AppColors.ink,
                    fontSize: 11,
                    height: 1.15,
                  ),
                ),
              ],
            ),
          ),
        ),
      ),
    );
  }
}

class _VerificationProgressCard extends StatelessWidget {
  const _VerificationProgressCard({
    required this.rt,
    required this.householdLocked,
    required this.complete,
    required this.missing,
    required this.onComplete,
    required this.onContactRt,
  });

  final String rt;
  final bool householdLocked;
  final bool complete;
  final List<MissingItem> missing;
  final VoidCallback onComplete;
  final VoidCallback onContactRt;

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    final waitingOnly = householdLocked || complete;
    return SectionCard(
      children: [
        const SectionHeader(title: 'Status verifikasi'),
        const SizedBox(height: 6),
        Text(
          householdLocked
              ? 'NIK sudah tercatat pengurus $rt. Data KK terkunci sampai pendaftaran disetujui.'
              : complete
              ? 'Data keluarga lengkap. Menunggu persetujuan pengurus $rt.'
              : 'Lengkapi No. KK, alamat, dan foto KTP agar pengurus $rt bisa memeriksa identitas Anda.',
          style: theme.textTheme.bodyMedium?.copyWith(
            color: AppColors.muted,
            height: 1.4,
          ),
        ),
        const SizedBox(height: 14),
        _ProgressStep(
          done: true,
          active: false,
          title: 'Daftar akun',
          subtitle: 'NIK sudah tercatat.',
        ),
        _ProgressStep(
          done: householdLocked || complete,
          active: !householdLocked && !complete,
          title: householdLocked
              ? 'Data KK (dari pengurus)'
              : 'Lengkapi KK & foto KTP',
          subtitle: householdLocked
              ? 'Bisa dilengkapi setelah disetujui RT.'
              : complete
              ? 'Data keluarga sudah lengkap.'
              : missing.isEmpty
              ? 'No. KK, no. rumah, status tinggal, foto KTP'
              : missing.map((m) => m.label).join(', '),
        ),
        _ProgressStep(
          done: false,
          active: waitingOnly,
          title: 'Persetujuan $rt',
          subtitle: 'Surat & SOS aktif setelah disetujui.',
          isLast: true,
        ),
        const SizedBox(height: 8),
        if (!householdLocked && !complete) ...[
          FilledButton.icon(
            onPressed: onComplete,
            icon: const Icon(Icons.badge_outlined, size: 18),
            label: const Text('Lengkapi data sekarang'),
            style: FilledButton.styleFrom(
              backgroundColor: AppColors.navy,
              foregroundColor: Colors.white,
              minimumSize: const Size(48, 48),
              shape: RoundedRectangleBorder(
                borderRadius: BorderRadius.circular(AppColors.radiusCta),
              ),
            ),
          ),
          const SizedBox(height: 8),
          TextButton.icon(
            onPressed: onContactRt,
            icon: const Icon(Icons.support_agent_outlined, size: 18),
            label: const Text('Hubungi pengurus RT'),
          ),
        ] else
          OutlinedButton.icon(
            onPressed: onContactRt,
            icon: const Icon(Icons.support_agent_outlined, size: 18),
            label: const Text('Hubungi pengurus RT'),
            style: OutlinedButton.styleFrom(
              foregroundColor: AppColors.navy,
              minimumSize: const Size(48, 48),
              side: const BorderSide(color: AppColors.outline),
              shape: RoundedRectangleBorder(
                borderRadius: BorderRadius.circular(AppColors.radiusCta),
              ),
            ),
          ),
      ],
    );
  }
}

class _ProgressStep extends StatelessWidget {
  const _ProgressStep({
    required this.done,
    required this.active,
    required this.title,
    required this.subtitle,
    this.isLast = false,
  });

  final bool done;
  final bool active;
  final String title;
  final String subtitle;
  final bool isLast;

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    final color = done
        ? AppColors.success
        : active
        ? AppColors.navy
        : AppColors.muted;
    return Padding(
      padding: EdgeInsets.only(bottom: isLast ? 4 : 0),
      child: IntrinsicHeight(
        child: Row(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            SizedBox(
              width: 28,
              child: Column(
                children: [
                  Container(
                    width: 22,
                    height: 22,
                    alignment: Alignment.center,
                    decoration: BoxDecoration(
                      shape: BoxShape.circle,
                      color: done
                          ? AppColors.successSoft
                          : active
                          ? AppColors.primaryFixed
                          : AppColors.surfaceContainerHigh,
                    ),
                    child: done
                        ? const Icon(
                            Icons.check_rounded,
                            size: 14,
                            color: AppColors.success,
                          )
                        : Container(
                            width: 8,
                            height: 8,
                            decoration: BoxDecoration(
                              shape: BoxShape.circle,
                              color: color,
                            ),
                          ),
                  ),
                  if (!isLast)
                    Expanded(
                      child: Container(
                        width: 2,
                        margin: const EdgeInsets.symmetric(vertical: 3),
                        color: AppColors.outline.withValues(alpha: 0.5),
                      ),
                    ),
                ],
              ),
            ),
            const SizedBox(width: 10),
            Expanded(
              child: Padding(
                padding: EdgeInsets.only(bottom: isLast ? 0 : 14),
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(
                      title,
                      style: theme.textTheme.titleSmall?.copyWith(
                        fontWeight: FontWeight.w700,
                        color: color,
                      ),
                    ),
                    const SizedBox(height: 2),
                    Text(
                      subtitle,
                      style: theme.textTheme.bodySmall?.copyWith(
                        color: AppColors.muted,
                        height: 1.35,
                      ),
                    ),
                  ],
                ),
              ),
            ),
          ],
        ),
      ),
    );
  }
}

class _CompletenessCard extends StatelessWidget {
  const _CompletenessCard({required this.missing, required this.open});

  final List<MissingItem> missing;
  final ValueChanged<MissingItem> open;

  @override
  Widget build(BuildContext context) {
    return SectionCard(
      children: [
        const SectionHeader(title: 'Lengkapi data keluarga'),
        const SizedBox(height: 8),
        Text(
          'Data ini dibutuhkan sebelum Anda bisa mengajukan surat.',
          style: Theme.of(
            context,
          ).textTheme.bodyMedium?.copyWith(color: AppColors.muted),
        ),
        const SizedBox(height: 12),
        for (final item in missing)
          ListTile(
            contentPadding: EdgeInsets.zero,
            leading: const IconWell(
              icon: Icons.radio_button_unchecked,
              color: AppColors.navy,
              background: AppColors.primaryFixed,
              size: 40,
              iconSize: 20,
            ),
            title: Text(item.label),
            trailing: const Icon(Icons.chevron_right_rounded),
            onTap: () => open(item),
          ),
      ],
    );
  }
}

class _AnnouncementPreview extends StatelessWidget {
  const _AnnouncementPreview({
    required this.item,
    required this.imagePath,
    required this.onOpen,
  });

  final Announcement item;
  final String imagePath;
  final VoidCallback onOpen;

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    // Kartu penuh (foto di atas) — mengisi fold di bawah menu, bukan strip 88px.
    return DecoratedBox(
      decoration: BoxDecoration(
        color: Colors.white,
        borderRadius: BorderRadius.circular(AppColors.radiusCard),
        border: AppColors.cardBorder,
        boxShadow: AppColors.cardShadow,
      ),
      child: Material(
        color: Colors.transparent,
        borderRadius: BorderRadius.circular(AppColors.radiusCard),
        clipBehavior: Clip.antiAlias,
        child: InkWell(
          onTap: onOpen,
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              if (item.hasImage)
                SizedBox(
                  height: 148,
                  child: AuthImage(
                    path: imagePath,
                    semanticLabel: 'Foto pengumuman ${item.title}',
                    fit: BoxFit.cover,
                    height: 148,
                  ),
                )
              else
                ColoredBox(
                  color: AppColors.surfaceContainer,
                  child: SizedBox(
                    height: 88,
                    child: Center(
                      child: Icon(
                        Icons.campaign_outlined,
                        size: 36,
                        color: AppColors.navy.withValues(alpha: 0.45),
                      ),
                    ),
                  ),
                ),
              Padding(
                padding: const EdgeInsets.fromLTRB(14, 12, 14, 14),
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(
                      item.title,
                      maxLines: 2,
                      overflow: TextOverflow.ellipsis,
                      style: theme.textTheme.titleMedium?.copyWith(
                        fontWeight: FontWeight.w700,
                        height: 1.25,
                      ),
                    ),
                    const SizedBox(height: 6),
                    Text(
                      item.body,
                      maxLines: 3,
                      overflow: TextOverflow.ellipsis,
                      style: theme.textTheme.bodyMedium?.copyWith(
                        color: AppColors.muted,
                        height: 1.35,
                      ),
                    ),
                    const SizedBox(height: 10),
                    Row(
                      children: [
                        Expanded(
                          child: Text(
                            '${item.categoryLabel} · ${item.from}',
                            maxLines: 1,
                            overflow: TextOverflow.ellipsis,
                            style: theme.textTheme.labelMedium?.copyWith(
                              color: AppColors.navy,
                              fontWeight: FontWeight.w600,
                            ),
                          ),
                        ),
                        Text(
                          'Baca',
                          style: theme.textTheme.labelMedium?.copyWith(
                            color: AppColors.navy,
                            fontWeight: FontWeight.w800,
                          ),
                        ),
                      ],
                    ),
                  ],
                ),
              ),
            ],
          ),
        ),
      ),
    );
  }
}
