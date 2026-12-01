import 'package:flutter/material.dart';
import 'package:go_router/go_router.dart';

import '../../../app/app_router.dart';
import '../../../app/app_services.dart';
import '../../../core/theme/app_colors.dart';
import '../../../core/widgets/app_logo.dart';
import '../../../core/widgets/app_states.dart';
import '../../../core/widgets/civic_circle_button.dart';
import '../../../core/widgets/root_back_scope.dart';
import '../../account/domain/session_controller.dart';
import '../domain/staff_models.dart';
import 'staff_account_tab.dart';
import 'staff_announcements_tab.dart';
import 'staff_complaints_tab.dart';
import 'staff_emergencies_tab.dart';
import 'staff_letters_tab.dart';
import 'staff_shifts_tab.dart';

enum StaffTab {
  letters('letters', 'Surat', Icons.description_outlined, Icons.description),
  announcements(
    'announcements',
    'Info',
    Icons.campaign_outlined,
    Icons.campaign,
  ),
  complaints('complaints', 'Laporan', Icons.report_outlined, Icons.report),
  emergency(
    'emergency',
    'Darurat',
    Icons.warning_amber_outlined,
    Icons.warning_amber_rounded,
  ),
  shifts('shifts', 'Jadwal', Icons.schedule_outlined, Icons.schedule),
  account('account', 'Akun', Icons.person_outline, Icons.person);

  const StaffTab(this.key, this.label, this.icon, this.selectedIcon);
  final String key;
  final String label;
  final IconData icon;
  final IconData selectedIcon;

  static List<StaffTab> available(StaffProfile profile) => [
    if (profile.canLetters) letters,
    if (profile.canAnnouncements) announcements,
    if (profile.canComplaints) complaints,
    if (profile.canEmergencies) emergency,
    if (profile.canShifts) shifts,
    account,
  ];
}

class StaffShell extends StatefulWidget {
  const StaffShell({super.key, this.initialTab});

  final String? initialTab;

  @override
  State<StaffShell> createState() => _StaffShellState();
}

class _StaffShellState extends State<StaffShell> {
  late StaffTab? _tab = StaffTab.values
      .where((t) => t.key == widget.initialTab)
      .firstOrNull;
  RefreshSignal? _signal;

  @override
  void didChangeDependencies() {
    super.didChangeDependencies();
    final signal = AppScope.of(context).dataChanged;
    if (signal == _signal) return;
    _signal?.removeListener(_refreshBadges);
    _signal = signal..addListener(_refreshBadges);
    _refreshBadges();
  }

  @override
  void dispose() {
    _signal?.removeListener(_refreshBadges);
    super.dispose();
  }

  void _refreshBadges() {
    final profile = SessionScope.of(context).staff;
    if (profile == null) return;
    final services = AppScope.of(context);
    services.staff.refreshBadges(profile).catchError((Object _) {});
    services.notifications.refreshStaffUnread().catchError((Object _) {});
  }

  @override
  Widget build(BuildContext context) {
    final profile = SessionScope.of(context).staff;
    if (profile == null) return const SizedBox.shrink();
    final repo = AppScope.of(context).staff;
    final tabs = StaffTab.available(profile);
    final tab = tabs.contains(_tab) ? _tab! : tabs.first;
    final unread = AppScope.of(context).notifications.staffUnread;
    final session = SessionScope.of(context);
    final root = tabs.first;
    final theme = Theme.of(context);
    return RootBackScope(
      atRootTab: tab == root,
      goToRootTab: () => setState(() => _tab = root),
      onLeaveShell: session.hasWarga
          ? () async {
              session.switchMode(SessionMode.warga);
              if (context.mounted) context.go(AppRoutes.home);
            }
          : null,
      child: Scaffold(
        backgroundColor: AppColors.blueSurface,
        appBar: AppBar(
          leadingWidth: 56,
          leading: const Padding(
            padding: EdgeInsets.fromLTRB(10, 8, 6, 8),
            child: AppLogo(size: 40, compact: true),
          ),
          title: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Row(
                children: [
                  Text(
                    'RW 08 REWWIN',
                    style: theme.textTheme.titleLarge?.copyWith(
                      color: AppColors.navy,
                      fontWeight: FontWeight.w600,
                      fontSize: 16,
                      height: 1.1,
                    ),
                  ),
                  const SizedBox(width: 6),
                  Container(
                    padding: const EdgeInsets.symmetric(
                      horizontal: 6,
                      vertical: 2,
                    ),
                    decoration: BoxDecoration(
                      color: AppColors.navy.withValues(alpha: 0.1),
                      borderRadius: BorderRadius.circular(999),
                    ),
                    child: Text(
                      profile.badgeLabel,
                      style: theme.textTheme.labelSmall?.copyWith(
                        color: AppColors.navy,
                        fontWeight: FontWeight.w700,
                        fontSize: 10,
                        letterSpacing: 0.4,
                      ),
                    ),
                  ),
                ],
              ),
              Text(
                '${profile.isSecurity ? 'Panel Satpam' : 'Panel Pengurus'} · ${profile.name}',
                style: theme.textTheme.labelSmall?.copyWith(
                  color: AppColors.muted,
                  fontWeight: FontWeight.w500,
                ),
                maxLines: 1,
                overflow: TextOverflow.ellipsis,
              ),
            ],
          ),
          actions: [
            if (profile.canEmergencies)
              Padding(
                padding: const EdgeInsets.only(right: 4),
                child: CivicCircleButton(
                  tooltip: 'Buka formulir SOS (belum terkirim)',
                  onPressed: () => context.push(AppRoutes.staffEmergencyCreate),
                  size: 40,
                  color: AppColors.red,
                  child: const Icon(
                    Icons.sos_rounded,
                    color: Colors.white,
                    size: 20,
                  ),
                ),
              ),
            ValueListenableBuilder<int>(
              valueListenable: unread,
              builder: (context, count, _) => IconButton(
                tooltip: count > 0
                    ? 'Notifikasi, $count belum dibaca'
                    : 'Notifikasi',
                onPressed: () => context.push(AppRoutes.staffNotifications),
                icon: Badge(
                  isLabelVisible: count > 0,
                  backgroundColor: AppColors.red,
                  textColor: Colors.white,
                  largeSize: 18,
                  padding: const EdgeInsets.symmetric(horizontal: 5),
                  offset: const Offset(2, -4),
                  label: Text(
                    count > 99 ? '99+' : '$count',
                    style: const TextStyle(
                      fontSize: 10,
                      fontWeight: FontWeight.w700,
                      height: 1.1,
                    ),
                  ),
                  child: Icon(
                    count > 0
                        ? Icons.notifications
                        : Icons.notifications_outlined,
                    color: count > 0 ? AppColors.navy : AppColors.muted,
                  ),
                ),
              ),
            ),
          ],
        ),
        body: Column(
          crossAxisAlignment: CrossAxisAlignment.stretch,
          children: [
            Expanded(
              child: switch (tab) {
                StaffTab.letters => const StaffLettersTab(
                  key: PageStorageKey('staff-letters'),
                ),
                StaffTab.announcements => const StaffAnnouncementsTab(
                  key: PageStorageKey('staff-announcements'),
                ),
                StaffTab.complaints => const StaffComplaintsTab(
                  key: PageStorageKey('staff-complaints'),
                ),
                StaffTab.emergency => const StaffEmergenciesTab(
                  key: PageStorageKey('staff-emergency'),
                ),
                StaffTab.shifts => const StaffShiftsTab(
                  key: PageStorageKey('staff-shifts'),
                ),
                StaffTab.account => StaffAccountTab(
                  key: const PageStorageKey('staff-account'),
                  noModules:
                      !profile.canLetters &&
                      !profile.canComplaints &&
                      !profile.canAnnouncements &&
                      !profile.canEmergencies,
                ),
              },
            ),
          ],
        ),
        bottomNavigationBar: tabs.length < 2
            ? null
            : DecoratedBox(
                decoration: BoxDecoration(
                  color: Colors.white.withValues(alpha: 0.92),
                  boxShadow: [
                    BoxShadow(
                      color: AppColors.ink.withValues(alpha: 0.06),
                      blurRadius: 20,
                      offset: const Offset(0, -4),
                    ),
                  ],
                ),
                child: ListenableBuilder(
                  listenable: Listenable.merge([
                    repo.waitingLetters,
                    repo.complaintCounts,
                    repo.activeEmergencies,
                  ]),
                  builder: (context, _) {
                    final badges = {
                      StaffTab.letters: repo.waitingLetters.value,
                      if (profile.role == StaffRole.rt)
                        StaffTab.complaints:
                            repo.complaintCounts.value['NEW'] ?? 0,
                      StaffTab.emergency: repo.activeEmergencies.value,
                    };
                    return NavigationBar(
                      selectedIndex: tabs.indexOf(tab),
                      onDestinationSelected: (i) =>
                          setState(() => _tab = tabs[i]),
                      destinations: [
                        for (final t in tabs)
                          NavigationDestination(
                            icon: _badge(Icon(t.icon), badges[t] ?? 0),
                            selectedIcon: _badge(
                              Icon(t.selectedIcon),
                              badges[t] ?? 0,
                            ),
                            label: t.label,
                            tooltip: (badges[t] ?? 0) > 0
                                ? '${t.label}, ${badges[t]} '
                                      '${t == StaffTab.emergency ? 'aktif' : 'menunggu'}'
                                : t.label,
                          ),
                      ],
                    );
                  },
                ),
              ),
      ),
    );
  }

  Widget _badge(Widget icon, int count) => Badge(
    isLabelVisible: count > 0,
    label: Text(count > 99 ? '99+' : '$count'),
    child: icon,
  );
}

class StaffNoAccess extends StatelessWidget {
  const StaffNoAccess({super.key});

  @override
  Widget build(BuildContext context) => const AppEmptyState(
    icon: Icons.lock_outline,
    scene: BrandSceneKind.account,
    title: 'Belum ada menu untuk Anda',
    message:
        'Akun Anda belum punya izin menangani surat atau pengaduan. '
        'Hubungi Ketua RT atau Admin RW.',
  );
}
