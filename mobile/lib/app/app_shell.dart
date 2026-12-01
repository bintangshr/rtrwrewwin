import 'package:flutter/material.dart';
import 'package:go_router/go_router.dart';

import '../core/theme/app_colors.dart';
import '../core/widgets/app_logo.dart';
import '../core/widgets/civic_bottom_nav.dart';
import '../core/widgets/root_back_scope.dart';
import '../features/account/presentation/screens/account_tab.dart';
import '../features/billing/presentation/iuran_hub_screen.dart';
import '../features/home/presentation/home_tab.dart';
import '../features/letters/presentation/letters_tab.dart';
import 'app_router.dart';
import 'app_services.dart';

  enum ShellTab {
  home('home', 'Beranda', Icons.home_outlined, Icons.home),
  letters('letters', 'Surat', Icons.description_outlined, Icons.description),
  iuran('iuran', 'Iuran', Icons.payments_outlined, Icons.payments),
  account('account', 'Akun', Icons.manage_accounts_outlined, Icons.manage_accounts);

  const ShellTab(this.key, this.label, this.icon, this.selectedIcon);
  final String key;
  final String label;
  final IconData icon;
  final IconData selectedIcon;

  static List<ShellTab> available({required bool approved}) => [
    home,
    if (approved) ...[letters, iuran],
    account,
  ];
}

class AppShell extends StatefulWidget {
  const AppShell({super.key, this.initialTab});

  final String? initialTab;

  @override
  State<AppShell> createState() => _AppShellState();
}

class _AppShellState extends State<AppShell> {
  late ShellTab _tab = ShellTab.values.firstWhere(
    (t) => t.key == widget.initialTab,
    orElse: () => ShellTab.home,
  );

  @override
  void didUpdateWidget(AppShell oldWidget) {
    super.didUpdateWidget(oldWidget);
    if (widget.initialTab != oldWidget.initialTab &&
        widget.initialTab != null) {
      _tab = ShellTab.values.firstWhere(
        (t) => t.key == widget.initialTab,
        orElse: () => _tab,
      );
    }
  }

  void _open(ShellTab tab) => setState(() => _tab = tab);

  Future<void> _openSos() async {
    final session = SessionScope.of(context);
    if (!session.isApproved) {
      showDialog<void>(
        context: context,
        builder: (ctx) => AlertDialog(
          title: const Text('Belum bisa kirim SOS'),
          content: const Text(
            'Pendaftaran Anda masih menunggu persetujuan RT. '
            'Setelah disetujui, tombol darurat aktif.',
          ),
          actions: [
            TextButton(
              onPressed: () => Navigator.pop(ctx),
              child: const Text('Mengerti'),
            ),
          ],
        ),
      );
      return;
    }
    await context.push(AppRoutes.emergencyCreate);
  }

  @override
  Widget build(BuildContext context) {
    final session = SessionScope.of(context);
    final tabs = ShellTab.available(approved: session.isApproved);
    final tab = tabs.contains(_tab) ? _tab : ShellTab.home;
    final unread = AppScope.of(context).notifications.unread;
    final root = tabs.first;
    final theme = Theme.of(context);
    final showSos = session.isApproved;
    final navItems = [
      for (final t in tabs)
        CivicNavItem(
          label: t.label,
          icon: t.icon,
          selectedIcon: t.selectedIcon,
        ),
    ];
    final useCivicSos = showSos && tabs.length == 4;

    return RootBackScope(
      atRootTab: tab == root,
      goToRootTab: () => _open(root),
      child: Scaffold(
        backgroundColor: AppColors.blueSurface,
        extendBody: useCivicSos,
        appBar: AppBar(
          backgroundColor: AppColors.blueSurface.withValues(alpha: 0.88),
          surfaceTintColor: Colors.transparent,
          flexibleSpace: DecoratedBox(
            decoration: BoxDecoration(
              color: AppColors.blueSurface.withValues(alpha: 0.88),
              boxShadow: [
                BoxShadow(
                  color: AppColors.ink.withValues(alpha: 0.04),
                  blurRadius: 10,
                  offset: const Offset(0, 1),
                ),
              ],
            ),
          ),
          leadingWidth: 56,
          leading: const Padding(
            // Emblem padat (bukan full lockup) — hindari lingkaran+pad yang
            // membuat logo RW08 terlihat kecil dengan area kosong di sekitarnya.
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
                      fontWeight: FontWeight.w700,
                      fontSize: 16,
                      height: 1.1,
                      letterSpacing: -0.3,
                    ),
                  ),
                  const SizedBox(width: 6),
                  Container(
                    padding: const EdgeInsets.symmetric(
                      horizontal: 7,
                      vertical: 3,
                    ),
                    decoration: BoxDecoration(
                      color: AppColors.navy.withValues(alpha: 0.1),
                      borderRadius: BorderRadius.circular(999),
                    ),
                    child: Text(
                      'Warga',
                      style: theme.textTheme.labelSmall?.copyWith(
                        color: AppColors.navy,
                        fontWeight: FontWeight.w800,
                        fontSize: 10,
                        letterSpacing: 0.5,
                      ),
                    ),
                  ),
                ],
              ),
              Text(
                'Wisma Waru Indah · ${_subtitle(tab)}',
                style: theme.textTheme.labelSmall?.copyWith(
                  color: AppColors.muted,
                  fontWeight: FontWeight.w500,
                ),
              ),
            ],
          ),
          actions: [
            ValueListenableBuilder<int>(
              valueListenable: unread,
              builder: (context, count, _) => Padding(
                padding: const EdgeInsets.only(right: 4),
                child: Material(
                  color: AppColors.surfaceContainer.withValues(alpha: 0.65),
                  shape: const CircleBorder(),
                  clipBehavior: Clip.antiAlias,
                  child: IconButton(
                    tooltip: count > 0
                        ? 'Notifikasi, $count belum dibaca'
                        : 'Notifikasi',
                    onPressed: () => context.push(AppRoutes.notifications),
                    icon: Badge(
                      isLabelVisible: count > 0,
                      backgroundColor: AppColors.red,
                      textColor: Colors.white,
                      smallSize: 8,
                      largeSize: 16,
                      padding: const EdgeInsets.symmetric(horizontal: 4),
                      offset: const Offset(2, -2),
                      label: count > 0
                          ? Text(
                              count > 99 ? '99+' : '$count',
                              style: const TextStyle(
                                fontSize: 9,
                                fontWeight: FontWeight.w700,
                                height: 1.1,
                              ),
                            )
                          : null,
                      child: Icon(
                        count > 0
                            ? Icons.notifications
                            : Icons.notifications_outlined,
                        color: count > 0 ? AppColors.navy : AppColors.muted,
                      ),
                    ),
                  ),
                ),
              ),
            ),
          ],
        ),
        body: _page(tab),
        bottomNavigationBar: useCivicSos
            ? CivicBottomNav(
                items: navItems,
                selectedIndex: tabs.indexOf(tab),
                onSelect: (i) => _open(tabs[i]),
                onSos: _openSos,
              )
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
                child: NavigationBar(
                  selectedIndex: tabs.indexOf(tab),
                  onDestinationSelected: (i) => _open(tabs[i]),
                  destinations: [
                    for (final t in tabs)
                      NavigationDestination(
                        icon: Icon(t.icon),
                        selectedIcon: Icon(t.selectedIcon),
                        label: t.label,
                      ),
                  ],
                ),
              ),
      ),
    );
  }

  String _subtitle(ShellTab tab) => switch (tab) {
    ShellTab.home => 'Beranda',
    ShellTab.letters => 'Layanan Surat',
    ShellTab.iuran => 'Keuangan Iuran',
    ShellTab.account => 'Akun',
  };

  Widget _page(ShellTab tab) => switch (tab) {
    ShellTab.home => HomeTab(
      key: const PageStorageKey('home'),
      onOpenTab: _open,
    ),
    ShellTab.letters => const LettersTab(key: PageStorageKey('letters')),
    ShellTab.iuran => const IuranHubScreen(
      key: PageStorageKey('iuran'),
      embedded: true,
    ),
    ShellTab.account => const AccountTab(key: PageStorageKey('account')),
  };
}
