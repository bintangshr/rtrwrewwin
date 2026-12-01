import 'package:flutter/material.dart';
import 'package:go_router/go_router.dart';

import '../../../app/app_router.dart';
import '../../../app/app_services.dart';
import '../../../core/format/formatters.dart';
import '../../../core/theme/app_colors.dart';
import '../../../core/widgets/app_states.dart';
import '../../../core/widgets/civic_bottom_nav.dart';
import '../../../core/widgets/list_entry_card.dart';
import '../../../core/widgets/page_heading.dart';
import '../../../core/widgets/paged_list_view.dart';
import '../../../core/widgets/status_chip.dart';
import '../../security/domain/shift_models.dart';
import '../../security/presentation/duty_widgets.dart';
import '../domain/staff_models.dart';

/// Kirim darurat atas nama pengurus dan pantau peringatan se-RW.
class StaffEmergenciesTab extends StatefulWidget {
  const StaffEmergenciesTab({super.key});

  @override
  State<StaffEmergenciesTab> createState() => _StaffEmergenciesTabState();
}

class _StaffEmergenciesTabState extends State<StaffEmergenciesTab> {
  final _list = GlobalKey<PagedListViewState<StaffEmergency>>();

  Future<void> _open(String route) async {
    await context.push(route);
    await _list.currentState?.refresh();
  }

  @override
  Widget build(BuildContext context) {
    final services = AppScope.of(context);
    final theme = Theme.of(context);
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
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              NavyBannerCard(
                kicker: 'Pusat Komando',
                title: 'Peringatan darurat se-RW',
                subtitle: SessionScope.of(context).staff?.isSecurity == true
                    ? 'Tangani sinyal warga saat Anda sedang bertugas.'
                    : 'Pantau sinyal aktif atau kirim atas nama jabatan Anda.',
              ),
              const SizedBox(height: 12),
              const _SatpamDutyStrip(),
              DecoratedBox(
                decoration: BoxDecoration(
                  color: Colors.white,
                  borderRadius: BorderRadius.circular(AppColors.radiusCard),
                  boxShadow: AppColors.cardShadow,
                ),
                child: Padding(
                  padding: const EdgeInsets.all(16),
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.stretch,
                    children: [
                      Row(
                        children: [
                          Container(
                            width: 40,
                            height: 40,
                            decoration: const BoxDecoration(
                              color: AppColors.redSoft,
                              shape: BoxShape.circle,
                            ),
                            child: const Icon(
                              Icons.sos_rounded,
                              color: AppColors.red,
                              size: 22,
                            ),
                          ),
                          const SizedBox(width: 10),
                          Expanded(
                            child: Text(
                              'Butuh bantuan di lokasi kejadian?',
                              style: theme.textTheme.titleMedium?.copyWith(
                                color: AppColors.red,
                                fontWeight: FontWeight.w700,
                              ),
                            ),
                          ),
                        ],
                      ),
                      const SizedBox(height: 8),
                      Text(
                        'Kirim peringatan ke warga dan pengurus RW atas nama jabatan Anda. '
                        'Lokasi kejadian wajib diisi.',
                        style: theme.textTheme.bodyMedium?.copyWith(
                          color: AppColors.muted,
                          height: 1.45,
                        ),
                      ),
                      const SizedBox(height: 14),
                      SizedBox(
                        height: 50,
                        child: FilledButton.icon(
                          style: FilledButton.styleFrom(
                            backgroundColor: AppColors.red,
                            foregroundColor: Colors.white,
                            shape: RoundedRectangleBorder(
                              borderRadius: BorderRadius.circular(
                                AppColors.radiusCta,
                              ),
                            ),
                          ),
                          onPressed: () =>
                              _open(AppRoutes.staffEmergencyCreate),
                          icon: const Icon(Icons.sos_rounded),
                          label: const Text('Kirim SOS pengurus'),
                        ),
                      ),
                    ],
                  ),
                ),
              ),
            ],
          ),
        ),
        Expanded(
          child: PagedListView<StaffEmergency>(
            key: _list,
            padding: EdgeInsets.fromLTRB(
              18,
              8,
              18,
              CivicBottomNav.staffContentClearance(context),
            ),
            refreshOn: services.dataChanged,
            load: (page) => services.staff.emergencies(page: page),
            empty: const AppEmptyState(
              icon: Icons.shield_outlined,
              scene: BrandSceneKind.emergency,
              title: 'Belum ada peringatan',
              message:
                  'Peringatan darurat dari warga atau pengurus akan muncul di sini.',
            ),
            itemBuilder: (context, s, _) {
              final e = s.emergency;
              final active = e.isActive;
              return ListEntryCard(
                icon: e.category.icon,
                iconColor: active ? AppColors.red : AppColors.navy,
                iconBackground: active ? AppColors.redSoft : AppColors.blueSoft,
                title: e.categoryLabel,
                subtitle: Text(
                  [
                    e.sender.displayName,
                    e.sender.rt,
                    if (e.location != null && e.location!.isNotEmpty)
                      e.location!
                    else if (e.sender.address.isNotEmpty)
                      e.sender.address,
                    formatRelative(e.createdAt),
                  ].join(' · '),
                ),
                trailing: StatusChip(
                  label: e.status.label,
                  tone: e.status.tone,
                ),
                onTap: () => _open('/staff/emergencies/${s.id}'),
              );
            },
          ),
        ),
      ],
    );
  }
}

class _SatpamDutyStrip extends StatefulWidget {
  const _SatpamDutyStrip();

  @override
  State<_SatpamDutyStrip> createState() => _SatpamDutyStripState();
}

class _SatpamDutyStripState extends State<_SatpamDutyStrip> {
  DutyStatus? _status;
  RefreshSignal? _signal;

  @override
  void didChangeDependencies() {
    super.didChangeDependencies();
    final signal = AppScope.of(context).dataChanged;
    if (signal == _signal) return;
    _signal?.removeListener(_reload);
    _signal = signal..addListener(_reload);
    _reload();
  }

  @override
  void dispose() {
    _signal?.removeListener(_reload);
    super.dispose();
  }

  Future<void> _reload() async {
    final profile = SessionScope.of(context).staff;
    if (profile == null || !profile.isSecurity) return;
    try {
      final status = await AppScope.of(context).security.me();
      if (mounted) setState(() => _status = status);
    } catch (_) {}
  }

  @override
  Widget build(BuildContext context) {
    final profile = SessionScope.of(context).staff;
    if (profile == null || !profile.isSecurity) return const SizedBox.shrink();
    final status = _status;
    if (status == null) return const SizedBox.shrink();
    return Padding(
      padding: const EdgeInsets.only(bottom: 12),
      child: DutyAutoReload(
        at: status.shift?.endsAt,
        onReload: _reload,
        child: DutyStatusBanner(status: status),
      ),
    );
  }
}
