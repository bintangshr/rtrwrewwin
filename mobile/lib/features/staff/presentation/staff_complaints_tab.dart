import 'package:flutter/material.dart';
import 'package:go_router/go_router.dart';

import '../../../app/app_services.dart';
import '../../../core/theme/app_colors.dart';
import '../../../core/widgets/app_states.dart';
import '../../../core/widgets/civic_bottom_nav.dart';
import '../../../core/widgets/civic_select_chip.dart';
import '../../../core/widgets/page_heading.dart';
import '../../../core/widgets/paged_list_view.dart';
import '../../../core/widgets/status_tracker.dart';
import '../domain/staff_models.dart';
import 'widgets/staff_tracker.dart';

enum _Filter {
  fresh('NEW', 'Baru'),
  inProgress('IN_PROGRESS', 'Diproses'),
  done('DONE', 'Selesai'),
  rejected('REJECTED', 'Ditolak'),
  all(null, 'Semua');

  const _Filter(this.status, this.label);
  final String? status;
  final String label;
}

class StaffComplaintsTab extends StatefulWidget {
  const StaffComplaintsTab({super.key});

  @override
  State<StaffComplaintsTab> createState() => _StaffComplaintsTabState();
}

class _StaffComplaintsTabState extends State<StaffComplaintsTab> {
  _Filter _filter = _Filter.fresh;
  final _lists = {
    for (final f in _Filter.values)
      f: GlobalKey<PagedListViewState<StaffComplaint>>(),
  };

  Future<void> _open(StaffComplaint c) async {
    await context.push('/staff/complaints/${c.id}');
    await _lists[_filter]!.currentState?.refresh();
  }

  @override
  Widget build(BuildContext context) {
    final services = AppScope.of(context);
    final repo = services.staff;
    final role = SessionScope.of(context).staff!.role;
    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        Padding(
          padding: const EdgeInsets.fromLTRB(
            AppColors.gutterMobile,
            12,
            AppColors.gutterMobile,
            0,
          ),
          child: NavyBannerCard(
            kicker: 'Suara Warga',
            title: role == StaffRole.rt
                ? 'Tangani kritik, saran & laporan'
                : 'Pantau laporan warga',
            subtitle: role == StaffRole.rt
                ? 'Tindaklanjuti kritik, saran, dan laporan warga RT Anda.'
                : 'Pantau status laporan di seluruh RW 08.',
          ),
        ),
        SizedBox(
          height: 56,
          child: ValueListenableBuilder<Map<String, int>>(
            valueListenable: repo.complaintCounts,
            builder: (context, counts, _) => ListView(
              scrollDirection: Axis.horizontal,
              padding: const EdgeInsets.fromLTRB(18, 10, 18, 6),
              children: [
                for (final f in _Filter.values)
                  Padding(
                    padding: const EdgeInsets.only(right: 8),
                    child: CivicSelectChip(
                      label: f.status != null && (counts[f.status] ?? 0) > 0
                          ? '${f.label} (${counts[f.status]})'
                          : f.label,
                      selected: _filter == f,
                      onSelected: (_) => setState(() => _filter = f),
                    ),
                  ),
              ],
            ),
          ),
        ),
        Expanded(
          child: PagedListView<StaffComplaint>(
            key: _lists[_filter],
            padding: EdgeInsets.fromLTRB(
              18,
              8,
              18,
              CivicBottomNav.staffContentClearance(context),
            ),
            refreshOn: services.dataChanged,
            load: (page) => repo.complaints(page: page, status: _filter.status),
            empty: AppEmptyState(
              icon: _filter == _Filter.fresh
                  ? Icons.task_alt_rounded
                  : Icons.report_outlined,
              scene: BrandSceneKind.empty,
              title: _filter == _Filter.fresh
                  ? 'Tidak ada laporan baru'
                  : 'Belum ada laporan',
              message:
                  'Kritik, saran, atau laporan warga dengan status ini akan muncul di sini.',
            ),
            itemBuilder: (context, c, _) => StatusListCard(
              tone: staffComplaintTone(c),
              title: c.complaint.title,
              meta: [
                c.reporterName,
                if (c.rtCode != null) 'RT ${c.rtCode}',
                c.complaint.categoryLabel,
              ].join(' · '),
              states: [for (final s in staffComplaintSteps(c)) s.state],
              headline: staffComplaintHeadline(c),
              updatedAt: c.updatedAt,
              onTap: () => _open(c),
            ),
          ),
        ),
      ],
    );
  }
}
