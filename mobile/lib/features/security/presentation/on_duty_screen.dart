import 'package:flutter/material.dart';

import '../../../app/app_services.dart';
import '../../../core/theme/app_colors.dart';
import '../../../core/widgets/app_states.dart';
import '../../../core/widgets/async_view.dart';
import '../../../core/widgets/page_heading.dart';
import '../../../core/widgets/section_header.dart';
import '../domain/shift_models.dart';
import 'duty_widgets.dart';

class OnDutyScreen extends StatelessWidget {
  const OnDutyScreen({super.key});

  @override
  Widget build(BuildContext context) {
    final security = AppScope.of(context).security;
    return Scaffold(
      backgroundColor: AppColors.blueSurface,
      appBar: AppBar(title: const Text('Satpam bertugas')),
      body: AsyncView<WargaOnDuty>(
        load: security.wargaOnDuty,
        refreshOn: AppScope.of(context).dataChanged,
        builder: (context, duty, reload) => DutyAutoReload(
          at: duty.nextChangeAt,
          onReload: () => reload(),
          child: RefreshIndicator(
            onRefresh: reload,
            child: ListView(
              padding: const EdgeInsets.fromLTRB(
                AppColors.gutterMobile,
                12,
                AppColors.gutterMobile,
                32,
              ),
              children: [
                const PageHeading(
                  kicker: 'KEAMANAN RT ANDA',
                  title: 'Satpam yang sedang jaga',
                  subtitle:
                      'Nomor di bawah boleh dihubungi. Ganti otomatis saat jam jaga berganti.',
                ),
                const SizedBox(height: 16),
                OnDutyCard(duty: duty),
                if (duty.next.isNotEmpty) ...[
                  const SizedBox(height: 18),
                  const SectionHeader(
                    title: 'Berikutnya (24 jam)',
                    kicker: 'JADWAL',
                  ),
                  for (final shift in duty.next) GuardShiftTile(shift: shift),
                ],
                if (duty.current.isEmpty && duty.next.isEmpty)
                  const Padding(
                    padding: EdgeInsets.only(top: 24),
                    child: AppEmptyState(
                      icon: Icons.security_outlined,
                      scene: BrandSceneKind.account,
                      title: 'Belum ada jadwal jaga',
                      message:
                          'PIC Keamanan belum mengisi jadwal satpam untuk RT Anda.',
                    ),
                  ),
              ],
            ),
          ),
        ),
      ),
    );
  }
}
