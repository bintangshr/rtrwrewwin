import 'package:flutter/material.dart';

import '../../../app/app_services.dart';
import '../../../core/theme/app_colors.dart';
import '../../../core/widgets/app_states.dart';
import '../../../core/widgets/async_view.dart';
import '../../../core/widgets/civic_bottom_nav.dart';
import '../../../core/widgets/page_heading.dart';
import '../../../core/widgets/section_header.dart';
import '../../security/domain/shift_models.dart';
import '../../security/presentation/duty_widgets.dart';

class StaffShiftsTab extends StatelessWidget {
  const StaffShiftsTab({super.key});

  Future<({DutyStatus? me, List<GuardShift> shifts})> _load(
    BuildContext context,
  ) async {
    final security = AppScope.of(context).security;
    final guard = SessionScope.of(context).staff?.isSecurity == true;
    final now = DateTime.now().toUtc();
    final shifts = security.myShifts(
      from: now.subtract(const Duration(days: 1)),
      to: now.add(const Duration(days: 14)),
    );
    if (!guard) return (me: null, shifts: await shifts);
    final results = await Future.wait([security.me(), shifts]);
    return (
      me: results[0] as DutyStatus,
      shifts: results[1] as List<GuardShift>,
    );
  }

  @override
  Widget build(BuildContext context) {
    final profile = SessionScope.of(context).staff;
    final guard = profile?.isSecurity == true;
    return AsyncView(
      load: () => _load(context),
      refreshOn: AppScope.of(context).dataChanged,
      builder: (context, data, reload) {
        final grouped = <String, List<GuardShift>>{};
        for (final shift in data.shifts) {
          grouped.putIfAbsent(shift.dayLabel, () => []).add(shift);
        }
        final nextAt =
            data.me?.shift?.endsAt ??
            data.shifts
                .map((s) => s.startsAt)
                .whereType<DateTime>()
                .where((t) => t.toUtc().isAfter(DateTime.now().toUtc()))
                .fold<DateTime?>(
                  null,
                  (best, t) => best == null || t.toUtc().isBefore(best.toUtc())
                      ? t
                      : best,
                );
        return DutyAutoReload(
          at: nextAt,
          onReload: () => reload(),
          child: RefreshIndicator(
            onRefresh: reload,
            child: ListView(
              padding: EdgeInsets.fromLTRB(
                AppColors.gutterMobile,
                12,
                AppColors.gutterMobile,
                CivicBottomNav.staffContentClearance(context),
              ),
              children: [
                NavyBannerCard(
                  kicker: profile?.roleLabel.toUpperCase() ?? 'KEAMANAN',
                  title: guard ? 'Jadwal jaga Anda' : 'Jadwal jaga satpam',
                  subtitle: guard
                      ? 'Jam dan RT dari PIC Keamanan. Tombol darurat aktif hanya saat bertugas.'
                      : 'Semua tugas satpam 14 hari ke depan. Ubah jadwal di dashboard bila perlu.',
                ),
                if (data.me != null) ...[
                  const SizedBox(height: 12),
                  DutyStatusBanner(status: data.me!),
                ],
                if (data.shifts.isEmpty)
                  Padding(
                    padding: const EdgeInsets.only(top: 24),
                    child: AppEmptyState(
                      icon: Icons.schedule_outlined,
                      scene: BrandSceneKind.account,
                      title: 'Belum ada jadwal',
                      message: guard
                          ? 'PIC Keamanan belum menugaskan Anda. Anda akan diberi tahu saat ada jadwal baru.'
                          : 'Belum ada tugas satpam di rentang ini. Isi jadwal di dashboard.',
                    ),
                  )
                else
                  for (final day in grouped.entries) ...[
                    const SizedBox(height: 16),
                    SectionHeader(title: day.key, kicker: 'JAGA'),
                    for (final shift in day.value)
                      GuardShiftTile(
                        shift: shift,
                        showNote: true,
                        highlight: shift.isOnDuty,
                      ),
                  ],
              ],
            ),
          ),
        );
      },
    );
  }
}
