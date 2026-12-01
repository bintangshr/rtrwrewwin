import 'package:flutter/material.dart';
import 'package:go_router/go_router.dart';

import '../../../app/app_router.dart';
import '../../../app/app_services.dart';
import '../../../core/format/formatters.dart';
import '../../../core/theme/app_colors.dart';
import '../../../core/widgets/app_states.dart';
import '../../../core/widgets/auth_image.dart';
import '../../../core/widgets/civic_select_chip.dart';
import '../../../core/widgets/page_heading.dart';
import '../../../core/widgets/paged_list_view.dart';
import '../domain/announcement_models.dart';

class AnnouncementsTab extends StatefulWidget {
  const AnnouncementsTab({super.key});

  @override
  State<AnnouncementsTab> createState() => _AnnouncementsTabState();
}

class _AnnouncementsTabState extends State<AnnouncementsTab> {
  final _list = GlobalKey<PagedListViewState<Announcement>>();
  String? _category;

  Future<void> _open(Announcement item) async {
    await context.push('/announcements/${item.id}');
    if (item.read) return;
    final list = _list.currentState;
    final at = list?.items.indexWhere((x) => x.id == item.id) ?? -1;
    if (at >= 0) list!.replace(at, item.markRead());
  }

  void _setCategory(String? value) {
    if (value == _category) return;
    setState(() => _category = value);
    _list.currentState?.refresh();
  }

  @override
  Widget build(BuildContext context) {
    final services = AppScope.of(context);
    final repo = services.announcements;
    return PagedListView<Announcement>(
      key: _list,
      padding: const EdgeInsets.fromLTRB(
        AppColors.gutterMobile,
        12,
        AppColors.gutterMobile,
        32,
      ),
      load: (page) => repo.list(page: page, category: _category),
      refreshOn: services.dataChanged,
      header: [
        const NavyBannerCard(
          kicker: 'Warta Resmi',
          title: 'Warta & Pengumuman Resmi',
          subtitle:
              'Edaran RT/RW, agenda lingkungan, dan kabar resmi Rewwin RW 08.',
        ),
        const SizedBox(height: 14),
        SingleChildScrollView(
          scrollDirection: Axis.horizontal,
          child: Row(
            children: [
              _FilterChip(
                label: 'Semua',
                selected: _category == null,
                onTap: () => _setCategory(null),
              ),
              for (final c in AnnouncementCategory.values)
                Padding(
                  padding: const EdgeInsets.only(left: 8),
                  child: _FilterChip(
                    label: c.label,
                    selected: _category == c.code,
                    onTap: () => _setCategory(c.code),
                  ),
                ),
            ],
          ),
        ),
        const SizedBox(height: 12),
        DecoratedBox(
          decoration: BoxDecoration(
            color: Colors.white,
            borderRadius: BorderRadius.circular(AppColors.radiusCard),
            border: Border.all(
              color: AppColors.outline.withValues(alpha: 0.55),
            ),
            boxShadow: AppColors.cardShadow,
          ),
          child: Material(
            color: Colors.transparent,
            child: ListTile(
              contentPadding: const EdgeInsets.symmetric(
                horizontal: 14,
                vertical: 6,
              ),
              leading: Container(
                width: 44,
                height: 44,
                decoration: BoxDecoration(
                  color: AppColors.primaryFixed.withValues(alpha: 0.55),
                  borderRadius: BorderRadius.circular(AppColors.radiusWell),
                ),
                child: const Icon(
                  Icons.report_outlined,
                  color: AppColors.navy,
                ),
              ),
              title: const Text('Kritik, Saran & Laporan'),
              subtitle: const Text('Kirim ke pengurus RT dan pantau statusnya'),
              trailing: Icon(
                Icons.chevron_right_rounded,
                color: AppColors.navy.withValues(alpha: 0.45),
              ),
              onTap: () => context.push(AppRoutes.complaints),
            ),
          ),
        ),
        const SizedBox(height: 14),
      ],
      empty: const AppEmptyState(
        icon: Icons.campaign_outlined,
        scene: BrandSceneKind.announcements,
        title: 'Belum ada pengumuman',
        message: 'Pengumuman dari pengurus akan muncul di sini.',
      ),
      itemBuilder: (context, item, _) =>
          _AnnouncementCard(item: item, onTap: () => _open(item)),
    );
  }
}

class _FilterChip extends StatelessWidget {
  const _FilterChip({
    required this.label,
    required this.selected,
    required this.onTap,
  });

  final String label;
  final bool selected;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) {
    return CivicSelectChip(
      label: label,
      selected: selected,
      onSelected: (_) => onTap(),
    );
  }
}

class _AnnouncementCard extends StatelessWidget {
  const _AnnouncementCard({required this.item, required this.onTap});

  final Announcement item;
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
          border: Border.all(
            color: item.read
                ? AppColors.outline.withValues(alpha: 0.55)
                : AppColors.navy.withValues(alpha: 0.18),
          ),
          boxShadow: AppColors.cardShadow,
        ),
        child: Material(
          color: Colors.transparent,
          child: InkWell(
            borderRadius: BorderRadius.circular(AppColors.radiusCard),
            onTap: onTap,
            child: Padding(
              padding: const EdgeInsets.all(18),
              child: Row(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  if (!item.read)
                    Padding(
                      padding: const EdgeInsets.only(top: 6, right: 10),
                      child: Semantics(
                        label: 'Belum dibaca',
                        child: Container(
                          width: 8,
                          height: 8,
                          decoration: const BoxDecoration(
                            color: AppColors.red,
                            shape: BoxShape.circle,
                          ),
                        ),
                      ),
                    ),
                  Expanded(
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Text(
                          item.title,
                          style: theme.textTheme.titleMedium?.copyWith(
                            fontWeight: item.read
                                ? FontWeight.w500
                                : FontWeight.w700,
                          ),
                        ),
                        const SizedBox(height: 4),
                        Text(
                          item.body,
                          maxLines: 2,
                          overflow: TextOverflow.ellipsis,
                          style: theme.textTheme.bodyMedium?.copyWith(
                            color: AppColors.ink.withValues(alpha: 0.88),
                          ),
                        ),
                        const SizedBox(height: 8),
                        Text(
                          '${item.categoryLabel} · ${item.from} · ${formatRelative(item.publishedAt)}',
                          style: theme.textTheme.labelMedium?.copyWith(
                            color: AppColors.muted,
                          ),
                        ),
                      ],
                    ),
                  ),
                  if (item.hasImage)
                    Padding(
                      padding: const EdgeInsets.only(left: 10),
                      child: SizedBox(
                        width: 76,
                        height: 76,
                        child: AuthImage(
                          path: AppScope.of(context).announcements.imagePath(
                            item.id,
                          ),
                          semanticLabel: 'Foto pengumuman ${item.title}',
                          height: 76,
                          fit: BoxFit.cover,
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
