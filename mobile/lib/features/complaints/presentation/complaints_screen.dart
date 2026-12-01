import 'package:flutter/material.dart';
import 'package:go_router/go_router.dart';

import '../../../app/app_router.dart';
import '../../../app/app_services.dart';
import '../../../core/theme/app_colors.dart';
import '../../../core/widgets/form_parts.dart';
import '../../../core/widgets/app_states.dart';
import '../../../core/widgets/async_view.dart';
import '../../../core/widgets/page_heading.dart';
import '../../../core/widgets/status_tracker.dart';
import '../domain/complaint_models.dart';
import 'widgets/complaint_tracker.dart';

class ComplaintsScreen extends StatefulWidget {
  const ComplaintsScreen({super.key});

  @override
  State<ComplaintsScreen> createState() => _ComplaintsScreenState();
}

class _ComplaintsScreenState extends State<ComplaintsScreen> {
  final _view = GlobalKey<AsyncViewState<List<Complaint>>>();

  Future<void> _create() async {
    final created = await context.push<bool>(AppRoutes.complaintCreate);
    if (created == true && mounted) {
      await _view.currentState?.reload();
      if (mounted) {
        showSnack(context, 'Berhasil dikirim ke pengurus RT.');
      }
    }
  }

  @override
  Widget build(BuildContext context) {
    final services = AppScope.of(context);
    final repo = services.complaints;
    return Scaffold(
      backgroundColor: AppColors.blueSurface,
      appBar: AppBar(title: const Text('Kritik, Saran & Laporan')),
      body: AsyncView<List<Complaint>>(
        key: _view,
        load: repo.list,
        refreshOn: services.dataChanged,
        // Daftar kosong: satu ajakan di tengah layar, tanpa FAB kembar.
        builder: (context, items, reload) => RefreshIndicator(
            onRefresh: reload,
            child: ListView(
              padding: const EdgeInsets.fromLTRB(
                AppColors.gutterMobile,
                12,
                AppColors.gutterMobile,
                32,
              ),
              children: [
                NavyBannerCard(
                  kicker: 'Suara Warga',
                  title: 'Kritik, Saran & Laporan',
                  subtitle:
                      'Kirim kritik, saran, atau laporan fasilitas ke pengurus RT. Pantau status di setiap item.',
                  child: SizedBox(
                    height: 48,
                    child: FilledButton.icon(
                      onPressed: _create,
                      style: FilledButton.styleFrom(
                        backgroundColor: Colors.white,
                        foregroundColor: AppColors.navy,
                        shape: RoundedRectangleBorder(
                          borderRadius: BorderRadius.circular(
                            AppColors.radiusCta,
                          ),
                        ),
                      ),
                      icon: const Icon(Icons.add, size: 20),
                      label: const Text('Kirim ke pengurus'),
                    ),
                  ),
                ),
                const SizedBox(height: 14),
                if (items.isEmpty)
                  AppEmptyState(
                    icon: Icons.report_outlined,
                    scene: BrandSceneKind.empty,
                    title: 'Belum ada yang dikirim',
                    message:
                        'Kirim kritik, saran, atau laporan (fasilitas, kebersihan, ketertiban) ke pengurus RT.',
                    actionLabel: 'Kirim ke pengurus',
                    onAction: _create,
                  ),
                for (final c in items)
                  StatusListCard(
                    tone: complaintTone(c.status),
                    title: c.title,
                    meta:
                        '${c.typeLabel}'
                        '${c.isReport ? ' · ${c.categoryLabel}' : ''} · ${c.code}',
                    states: [for (final s in complaintSteps(c)) s.state],
                    headline: complaintHeadline(c),
                    updatedAt: complaintUpdatedAt(c),
                    note: c.status == ComplaintStatus.submitted
                        ? null
                        : switch (complaintLatestNote(c)) {
                            final note? => 'Tanggapan: $note',
                            null => null,
                          },
                    onTap: () async {
                      await context.push('/complaints/${c.id}');
                      await reload();
                    },
                  ),
              ],
            ),
          ),
      ),
    );
  }
}
