import 'package:flutter/material.dart';
import 'package:go_router/go_router.dart';
import 'package:url_launcher/url_launcher.dart';

import '../../../app/app_services.dart';
import '../../../core/config/app_config.dart';
import '../../../core/format/formatters.dart';
import '../../../core/network/api_exception.dart';
import '../../../core/theme/app_colors.dart';
import '../../../core/widgets/app_states.dart';
import '../../../core/widgets/form_parts.dart';
import '../../../core/widgets/paged_list_view.dart';
import '../../account/domain/account_models.dart';
import '../../account/domain/session_controller.dart';
import '../domain/notification_models.dart';

class NotificationsScreen extends StatefulWidget {
  const NotificationsScreen({super.key, this.staff = false});

  /// Kotak notifikasi pengurus (`GET /me/notifications`).
  final bool staff;

  @override
  State<NotificationsScreen> createState() => _NotificationsScreenState();
}

class _NotificationsScreenState extends State<NotificationsScreen> {
  final _list = GlobalKey<PagedListViewState<WargaNotification>>();
  bool _markingAll = false;

  Future<void> _markAll() async {
    if (_markingAll) return;
    setState(() => _markingAll = true);
    final repo = AppScope.of(context).notifications;
    try {
      if (widget.staff) {
        await repo.markStaffRead();
      } else {
        await repo.markRead();
      }
      await _list.currentState?.refresh();
    } on ApiException catch (e) {
      if (mounted) showSnack(context, e.message);
    } finally {
      if (mounted) setState(() => _markingAll = false);
    }
  }

  Future<void> _open(WargaNotification n, int index) async {
    final services = AppScope.of(context);
    final repo = services.notifications;
    if (!n.read) {
      _list.currentState?.replace(index, n.markRead());
      final mark = widget.staff
          ? repo.markStaffRead([n.id])
          : repo.markRead([n.id]);
      mark.catchError((Object _) {
        final list = _list.currentState;
        final at = list?.items.indexWhere((x) => x.id == n.id) ?? -1;
        if (mounted && at >= 0) list!.replace(at, n);
        return widget.staff ? repo.refreshStaffUnread() : repo.refreshUnread();
      }).ignore();
    }
    if (!widget.staff && n.type == NotificationType.account) {
      try {
        await services.session.refreshProfile();
        if (!mounted) return;
        if (services.session.profile?.approval == Approval.pending) {
          showSnack(
            context,
            'Akun Anda masih menunggu persetujuan pengurus RT.',
          );
          return;
        }
        context.go('/');
      } on ApiException catch (e) {
        if (mounted) showSnack(context, e.message);
      }
      return;
    }
    if (n.type == NotificationType.passwordResetRequest) {
      final ok = await launchUrl(
        Uri.parse('${AppConfig.dashboardOrigin}/warga'),
        mode: LaunchMode.externalApplication,
      );
      if (!ok && mounted) {
        showSnack(
          context,
          'Buka dashboard pengurus di ${AppConfig.dashboardOrigin}/warga untuk reset password warga.',
        );
      }
      return;
    }
    final route = n.route;
    if (widget.staff &&
        route.startsWith('/staff/') &&
        !services.session.isStaff) {
      services.session.switchMode(SessionMode.staff);
    }
    await context.push(route);
  }

  @override
  Widget build(BuildContext context) {
    final repo = AppScope.of(context).notifications;
    final unread = widget.staff ? repo.staffUnread : repo.unread;
    final theme = Theme.of(context);

    return Scaffold(
      backgroundColor: AppColors.blueSurface,
      appBar: AppBar(
        title: Text(widget.staff ? 'Notifikasi pengurus' : 'Notifikasi'),
      ),
      body: PagedListView<WargaNotification>(
        key: _list,
        load: (page) =>
            widget.staff ? repo.listStaff(page: page) : repo.list(page: page),
        refreshOn: AppScope.of(context).dataChanged,
        padding: const EdgeInsets.fromLTRB(20, 8, 20, 32),
        header: [
          ValueListenableBuilder<int>(
            valueListenable: unread,
            builder: (context, count, _) {
              if (count == 0) {
                return Padding(
                  padding: const EdgeInsets.only(bottom: 16, top: 4),
                  child: Text(
                    'Semua sudah dibaca',
                    style: theme.textTheme.bodyMedium?.copyWith(
                      color: AppColors.muted,
                    ),
                  ),
                );
              }
              return Padding(
                padding: const EdgeInsets.only(bottom: 18, top: 4),
                child: Row(
                  children: [
                    Expanded(
                      child: Text.rich(
                        TextSpan(
                          style: theme.textTheme.titleMedium?.copyWith(
                            color: AppColors.navyDeep,
                            fontWeight: FontWeight.w600,
                          ),
                          children: [
                            TextSpan(text: '$count'),
                            TextSpan(
                              text: ' belum dibuka',
                              style: theme.textTheme.titleMedium?.copyWith(
                                color: AppColors.muted,
                                fontWeight: FontWeight.w500,
                              ),
                            ),
                          ],
                        ),
                      ),
                    ),
                    TextButton(
                      onPressed: _markingAll ? null : _markAll,
                      style: TextButton.styleFrom(
                        foregroundColor: AppColors.navy,
                        padding: const EdgeInsets.symmetric(
                          horizontal: 14,
                          vertical: 8,
                        ),
                        backgroundColor: Colors.white,
                        shape: RoundedRectangleBorder(
                          borderRadius: BorderRadius.circular(20),
                        ),
                      ),
                      child: _markingAll
                          ? const SizedBox(
                              width: 16,
                              height: 16,
                              child: CircularProgressIndicator(strokeWidth: 2),
                            )
                          : Text(
                              'Tandai semua',
                              style: theme.textTheme.labelLarge?.copyWith(
                                color: AppColors.navy,
                                fontWeight: FontWeight.w600,
                              ),
                            ),
                    ),
                  ],
                ),
              );
            },
          ),
        ],
        empty: AppEmptyState(
          icon: Icons.notifications_none,
          scene: BrandSceneKind.empty,
          title: 'Belum ada notifikasi',
          message: widget.staff
              ? 'Darurat, surat menunggu, pengaduan baru, dan pendaftaran warga akan muncul di sini.'
              : 'Kabar soal surat, pengaduan, dan pengumuman RT akan muncul di sini.',
        ),
        itemBuilder: (context, n, i) =>
            _NotificationTile(notification: n, onTap: () => _open(n, i)),
      ),
    );
  }
}

class _NotificationTile extends StatelessWidget {
  const _NotificationTile({required this.notification, required this.onTap});

  final WargaNotification notification;
  final VoidCallback onTap;

  bool get _unread => !notification.read;

  bool get _emergency =>
      notification.type == NotificationType.emergency ||
      notification.type == NotificationType.emergencyNew ||
      notification.type == NotificationType.emergencyHandling;

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    final accent = _emergency ? AppColors.red : AppColors.navy;
    final well = _emergency
        ? AppColors.redSoft
        : (_unread ? AppColors.blueSoft : AppColors.neutralSoft);

    final radius = BorderRadius.circular(AppColors.radiusCard);
    return Padding(
      padding: const EdgeInsets.only(bottom: 10),
      child: DecoratedBox(
        decoration: BoxDecoration(
          color: _unread
              ? Colors.white
              : AppColors.neutralSoft.withValues(alpha: 0.65),
          borderRadius: radius,
          boxShadow: _unread ? AppColors.cardShadow : null,
        ),
        child: Material(
          color: Colors.transparent,
          borderRadius: radius,
          clipBehavior: Clip.antiAlias,
          child: InkWell(
            onTap: onTap,
            child: Padding(
              padding: const EdgeInsets.fromLTRB(16, 16, 16, 16),
              child: Row(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Stack(
                    clipBehavior: Clip.none,
                    children: [
                      Container(
                        width: 48,
                        height: 48,
                        decoration: BoxDecoration(
                          color: well,
                          borderRadius: BorderRadius.circular(16),
                        ),
                        child: Icon(
                          _icon(notification.type),
                          color: accent,
                          size: 22,
                        ),
                      ),
                      if (_unread)
                        Positioned(
                          right: -2,
                          top: -2,
                          child: Semantics(
                            label: 'Belum dibuka',
                            child: Container(
                              width: 11,
                              height: 11,
                              decoration: BoxDecoration(
                                color: _emergency
                                    ? AppColors.red
                                    : AppColors.navy,
                                shape: BoxShape.circle,
                                border: Border.all(
                                  color: Colors.white,
                                  width: 2,
                                ),
                              ),
                            ),
                          ),
                        ),
                    ],
                  ),
                  const SizedBox(width: 14),
                  Expanded(
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Row(
                          crossAxisAlignment: CrossAxisAlignment.start,
                          children: [
                            Expanded(
                              child: Text(
                                notification.title,
                                style: theme.textTheme.titleMedium?.copyWith(
                                  color: AppColors.navyDeep,
                                  fontWeight: _unread
                                      ? FontWeight.w700
                                      : FontWeight.w500,
                                  height: 1.25,
                                  letterSpacing: -0.2,
                                ),
                              ),
                            ),
                            const SizedBox(width: 10),
                            Text(
                              formatRelative(notification.createdAt),
                              style: theme.textTheme.labelMedium?.copyWith(
                                color: _unread
                                    ? AppColors.navy
                                    : AppColors.muted,
                                fontWeight: _unread
                                    ? FontWeight.w600
                                    : FontWeight.w500,
                              ),
                            ),
                          ],
                        ),
                        const SizedBox(height: 4),
                        Text(
                          _typeLabel(notification.type),
                          style: theme.textTheme.labelMedium?.copyWith(
                            color: accent.withValues(alpha: 0.75),
                            fontWeight: FontWeight.w600,
                          ),
                        ),
                        const SizedBox(height: 6),
                        Text(
                          notification.body,
                          maxLines: 2,
                          overflow: TextOverflow.ellipsis,
                          style: theme.textTheme.bodyMedium?.copyWith(
                            color: _unread
                                ? AppColors.ink.withValues(alpha: 0.85)
                                : AppColors.muted,
                            height: 1.45,
                          ),
                        ),
                      ],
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

  static IconData _icon(NotificationType type) => switch (type) {
    NotificationType.letter ||
    NotificationType.letterWaiting => Icons.description_outlined,
    NotificationType.complaint ||
    NotificationType.complaintNew => Icons.report_outlined,
    NotificationType.announcement => Icons.campaign_outlined,
    NotificationType.account ||
    NotificationType.registrationNew ||
    NotificationType.passwordResetRequest => Icons.person_outline,
    NotificationType.emergency ||
    NotificationType.emergencyNew ||
    NotificationType.emergencyHandling => Icons.warning_amber_rounded,
    NotificationType.shiftAssigned => Icons.schedule_outlined,
    NotificationType.depositSubmitted => Icons.payments_outlined,
    NotificationType.unknown => Icons.notifications_none,
  };

  static String _typeLabel(NotificationType type) => switch (type) {
    NotificationType.letter || NotificationType.letterWaiting => 'Surat',
    NotificationType.complaint || NotificationType.complaintNew => 'Laporan',
    NotificationType.announcement => 'Pengumuman',
    NotificationType.account || NotificationType.registrationNew => 'Akun',
    NotificationType.passwordResetRequest => 'Reset password',
    NotificationType.emergency ||
    NotificationType.emergencyNew ||
    NotificationType.emergencyHandling => 'Darurat',
    NotificationType.shiftAssigned => 'Jadwal jaga',
    NotificationType.depositSubmitted => 'Iuran',
    NotificationType.unknown => 'Info',
  };
}
