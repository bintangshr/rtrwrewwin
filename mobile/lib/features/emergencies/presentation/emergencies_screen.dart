import 'package:flutter/material.dart';
import 'package:go_router/go_router.dart';

import '../../../app/app_router.dart';
import '../../../app/app_services.dart';
import '../../../core/format/formatters.dart';
import '../../../core/theme/app_colors.dart';
import '../../../core/widgets/app_states.dart';
import '../../../core/widgets/civic_bottom_nav.dart';
import '../../../core/widgets/list_entry_card.dart';
import '../../../core/widgets/paged_list_view.dart';
import '../../../core/widgets/status_chip.dart';
import '../domain/emergency_models.dart';

/// Riwayat peringatan darurat se-RW; yang aktif di atas.
class EmergenciesScreen extends StatefulWidget {
  const EmergenciesScreen({super.key});

  @override
  State<EmergenciesScreen> createState() => _EmergenciesScreenState();
}

class _EmergenciesScreenState extends State<EmergenciesScreen> {
  final _list = GlobalKey<PagedListViewState<Emergency>>();

  Future<void> _open(String route) async {
    await context.push(route);
    await _list.currentState?.refresh();
  }

  @override
  Widget build(BuildContext context) {
    final services = AppScope.of(context);
    final repo = services.emergencies;
    return Scaffold(
      backgroundColor: AppColors.blueSurface,
      appBar: AppBar(title: const Text('Darurat SOS')),
      floatingActionButton: FloatingActionButton.extended(
        backgroundColor: AppColors.red,
        foregroundColor: Colors.white,
        shape: const StadiumBorder(),
        onPressed: () => _open(AppRoutes.emergencyCreate),
        icon: const Icon(Icons.sos_rounded),
        label: const Text('Atur SOS'),
      ),
      body: PagedListView<Emergency>(
        key: _list,
        load: (page) async => (await repo.list(page: page)).paged,
        refreshOn: services.dataChanged,
        padding: EdgeInsets.fromLTRB(
          AppColors.gutterMobile,
          12,
          AppColors.gutterMobile,
          CivicBottomNav.pageClearance(context),
        ),
        empty: const AppEmptyState(
          icon: Icons.shield_outlined,
          scene: BrandSceneKind.emergency,
          title: 'Belum ada peringatan',
          message: 'Peringatan darurat dari warga RW akan muncul di sini.',
        ),
        itemBuilder: (context, e, _) {
          final active = e.isActive;
          return ListEntryCard(
            icon: e.category.icon,
            iconColor: active ? AppColors.red : AppColors.navy,
            iconBackground: active
                ? AppColors.redSoft
                : AppColors.primaryFixed.withValues(alpha: 0.55),
            title: e.categoryLabel,
            subtitle: Text(
              '${e.mine ? 'Keluarga Anda' : e.sender.displayName} · ${e.sender.rt}'
              '${e.location != null && e.location!.isNotEmpty ? ' · ${e.location}' : e.sender.address.isNotEmpty ? ' · ${e.sender.address}' : ''}\n'
              '${formatRelative(e.createdAt)}',
            ),
            trailing: StatusChip(label: e.status.label, tone: e.status.tone),
            onTap: () => _open('/emergencies/${e.id}'),
          );
        },
      ),
    );
  }
}
