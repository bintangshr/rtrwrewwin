import 'package:flutter/material.dart';
import 'package:go_router/go_router.dart';

import '../../../app/app_router.dart';
import '../../../app/app_services.dart';
import '../../../core/format/formatters.dart';
import '../../../core/theme/app_colors.dart';
import '../../../core/widgets/app_states.dart';
import '../../../core/widgets/civic_bottom_nav.dart';
import '../../../core/widgets/page_heading.dart';
import '../../../core/widgets/paged_list_view.dart';
import '../domain/staff_models.dart';

/// Daftar pengumuman (RT/RW) + pintasan buat bila diizinkan.
class StaffAnnouncementsTab extends StatefulWidget {
  const StaffAnnouncementsTab({super.key});

  @override
  State<StaffAnnouncementsTab> createState() => _StaffAnnouncementsTabState();
}

class _StaffAnnouncementsTabState extends State<StaffAnnouncementsTab> {
  final _list = GlobalKey<PagedListViewState<StaffAnnouncement>>();
  bool _canSend = false;

  Future<void> _openCreate() async {
    final ok = await context.push<bool>(AppRoutes.staffAnnouncementCreate);
    if (ok == true) await _list.currentState?.refresh();
  }

  @override
  Widget build(BuildContext context) {
    final repo = AppScope.of(context).staff;
    final profile = SessionScope.of(context).staff;
    final showCreate = _canSend || (profile?.canSendAnnouncement ?? false);

    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        Padding(
          padding: const EdgeInsets.fromLTRB(
            AppColors.gutterMobile,
            12,
            AppColors.gutterMobile,
            8,
          ),
          child: NavyBannerCard(
            kicker: 'Warta Resmi',
            title: 'Pusat pengumuman',
            subtitle: profile?.role == StaffRole.rt
                ? 'Edaran untuk warga RT Anda'
                : 'Pengumuman RW dan RT',
            child: showCreate
                ? Align(
                    alignment: Alignment.centerLeft,
                    child: FilledButton.icon(
                      onPressed: _openCreate,
                      icon: const Icon(Icons.add, size: 18),
                      label: const Text('Buat pengumuman'),
                      style: FilledButton.styleFrom(
                        backgroundColor: Colors.white,
                        foregroundColor: AppColors.navy,
                        padding: const EdgeInsets.symmetric(
                          horizontal: 14,
                          vertical: 10,
                        ),
                        shape: RoundedRectangleBorder(
                          borderRadius: BorderRadius.circular(
                            AppColors.radiusCta,
                          ),
                        ),
                      ),
                    ),
                  )
                : null,
          ),
        ),
        Expanded(
          child: PagedListView<StaffAnnouncement>(
            key: _list,
            load: (page) async {
              final paged = await repo.announcements(page: page);
              if (mounted && _canSend != repo.canSendAnnouncement) {
                setState(() => _canSend = repo.canSendAnnouncement);
              }
              return paged;
            },
            refreshOn: AppScope.of(context).dataChanged,
            padding: EdgeInsets.fromLTRB(
              AppColors.gutterMobile,
              8,
              AppColors.gutterMobile,
              CivicBottomNav.staffContentClearance(context),
            ),
            empty: AppEmptyState(
              icon: Icons.campaign_outlined,
              scene: BrandSceneKind.announcements,
              title: 'Belum ada pengumuman',
              message: showCreate
                  ? 'Buat pengumuman pertama untuk warga.'
                  : 'Pengumuman yang diterbitkan akan muncul di sini.',
            ),
            itemBuilder: (context, item, _) => _AnnouncementTile(
              item: item,
              onTap: () => context.push(
                '/staff/announcements/${item.id}',
              ),
            ),
          ),
        ),
      ],
    );
  }
}

class _AnnouncementTile extends StatelessWidget {
  const _AnnouncementTile({required this.item, required this.onTap});

  final StaffAnnouncement item;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    return Padding(
      padding: const EdgeInsets.only(bottom: 10),
      child: DecoratedBox(
        decoration: BoxDecoration(
          color: Colors.white,
          borderRadius: BorderRadius.circular(AppColors.radiusCard),
          boxShadow: AppColors.cardShadow,
        ),
        child: Material(
          color: Colors.transparent,
          borderRadius: BorderRadius.circular(AppColors.radiusCard),
          clipBehavior: Clip.antiAlias,
          child: InkWell(
            onTap: onTap,
            child: Padding(
              padding: const EdgeInsets.fromLTRB(16, 16, 16, 16),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Row(
                    children: [
                      Text(
                        '${item.categoryLabel} · ${item.fromLabel}',
                        style: theme.textTheme.labelMedium?.copyWith(
                          color: AppColors.navy,
                          fontWeight: FontWeight.w600,
                        ),
                      ),
                      const Spacer(),
                      Text(
                        formatRelative(item.publishedAt),
                        style: theme.textTheme.labelMedium?.copyWith(
                          color: AppColors.muted,
                        ),
                      ),
                    ],
                  ),
                  const SizedBox(height: 6),
                  Text(
                    item.title,
                    style: theme.textTheme.titleMedium?.copyWith(
                      fontWeight: FontWeight.w700,
                      color: AppColors.navyDeep,
                    ),
                  ),
                  const SizedBox(height: 4),
                  Text(
                    item.body,
                    maxLines: 2,
                    overflow: TextOverflow.ellipsis,
                    style: theme.textTheme.bodyMedium?.copyWith(
                      color: AppColors.ink.withValues(alpha: 0.85),
                      height: 1.4,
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
