import 'package:flutter/material.dart';
import 'package:go_router/go_router.dart';

import '../../../../app/app_router.dart';
import '../../../../app/app_services.dart';
import '../../../../core/theme/app_colors.dart';
import '../../../../core/widgets/form_parts.dart';

/// Satu layar setelah daftar mandiri: langkah verifikasi sebelum beranda.
class RegisterPendingScreen extends StatelessWidget {
  const RegisterPendingScreen({super.key});

  void _continue(BuildContext context, {String? next}) {
    final router = GoRouter.of(context);
    SessionScope.of(context).clearRegistrationGuide();
    router.go(AppRoutes.home);
    if (next == null) return;
    WidgetsBinding.instance.addPostFrameCallback((_) {
      router.push(next);
    });
  }

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    final session = SessionScope.of(context);
    final locked = session.householdLocked;
    final rt = session.profile?.household?.rtCode ?? 'RT Anda';

    return Scaffold(
      backgroundColor: AppColors.blueSurface,
      body: SafeArea(
        child: ListView(
          padding: const EdgeInsets.fromLTRB(20, 28, 20, 32),
          children: [
            Text(
              'Pendaftaran terkirim',
              style: theme.textTheme.headlineSmall?.copyWith(
                fontWeight: FontWeight.w800,
                letterSpacing: -0.3,
              ),
            ),
            const SizedBox(height: 8),
            Text(
              locked
                  ? 'NIK Anda sudah tercatat pengurus. Tunggu persetujuan $rt '
                        '— data KK terkunci sampai disetujui. Surat & SOS aktif setelah itu.'
                  : 'NIK Anda sudah tercatat. Lengkapi No. KK, alamat, dan foto KTP, '
                        'lalu tunggu persetujuan pengurus $rt sebelum surat & SOS aktif.',
              style: theme.textTheme.bodyLarge?.copyWith(
                color: AppColors.muted,
                height: 1.45,
              ),
            ),
            const SizedBox(height: 24),
            DecoratedBox(
              decoration: BoxDecoration(
                color: Colors.white,
                borderRadius: BorderRadius.circular(AppColors.radiusCard),
                border: AppColors.cardBorder,
                boxShadow: AppColors.cardShadow,
              ),
              child: Padding(
                padding: const EdgeInsets.fromLTRB(18, 18, 18, 8),
                child: Column(
                  children: [
                    _StepRow(
                      index: 1,
                      title: 'Daftar akun',
                      subtitle: 'NIK & data awal sudah masuk.',
                      done: true,
                    ),
                    _StepRow(
                      index: 2,
                      title: locked
                          ? 'Data KK (dari pengurus)'
                          : 'Lengkapi KK & foto KTP',
                      subtitle: locked
                          ? 'Bisa dilengkapi setelah disetujui RT.'
                          : 'No. KK, alamat, dan foto KTP wajib.',
                      done: locked,
                      active: !locked,
                    ),
                    _StepRow(
                      index: 3,
                      title: 'Menunggu persetujuan $rt',
                      subtitle: 'Layanan surat & SOS aktif setelah disetujui.',
                      done: false,
                      active: locked,
                      isLast: true,
                    ),
                  ],
                ),
              ),
            ),
            const SizedBox(height: 28),
            if (!locked)
              SubmitButton(
                label: 'Lengkapi KK & KTP',
                icon: Icons.badge_outlined,
                busy: false,
                onPressed: () => _continue(context, next: AppRoutes.household),
              )
            else
              SubmitButton(
                label: 'Ke beranda',
                icon: Icons.home_outlined,
                busy: false,
                onPressed: () => _continue(context),
              ),
            if (!locked) ...[
              const SizedBox(height: 10),
              OutlinedButton(
                onPressed: () => _continue(context),
                style: OutlinedButton.styleFrom(
                  minimumSize: const Size(48, 52),
                  foregroundColor: AppColors.navy,
                  side: const BorderSide(color: AppColors.outline),
                  shape: RoundedRectangleBorder(
                    borderRadius: BorderRadius.circular(AppColors.radiusCta),
                  ),
                ),
                child: const Text('Ke beranda dulu'),
              ),
            ],
          ],
        ),
      ),
    );
  }
}

class _StepRow extends StatelessWidget {
  const _StepRow({
    required this.index,
    required this.title,
    required this.subtitle,
    required this.done,
    this.active = false,
    this.isLast = false,
  });

  final int index;
  final String title;
  final String subtitle;
  final bool done;
  final bool active;
  final bool isLast;

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    final color = done
        ? AppColors.success
        : active
        ? AppColors.navy
        : AppColors.muted;

    return Padding(
      padding: EdgeInsets.only(bottom: isLast ? 10 : 0),
      child: IntrinsicHeight(
        child: Row(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            SizedBox(
              width: 36,
              child: Column(
                children: [
                  Container(
                    width: 28,
                    height: 28,
                    alignment: Alignment.center,
                    decoration: BoxDecoration(
                      shape: BoxShape.circle,
                      color: done
                          ? AppColors.successSoft
                          : active
                          ? AppColors.primaryFixed
                          : AppColors.surfaceContainerHigh,
                    ),
                    child: done
                        ? const Icon(
                            Icons.check_rounded,
                            size: 16,
                            color: AppColors.success,
                          )
                        : Text(
                            '$index',
                            style: theme.textTheme.labelMedium?.copyWith(
                              color: color,
                              fontWeight: FontWeight.w800,
                            ),
                          ),
                  ),
                  if (!isLast)
                    Expanded(
                      child: Container(
                        width: 2,
                        margin: const EdgeInsets.symmetric(vertical: 4),
                        color: AppColors.outline.withValues(alpha: 0.55),
                      ),
                    ),
                ],
              ),
            ),
            const SizedBox(width: 12),
            Expanded(
              child: Padding(
                padding: EdgeInsets.only(bottom: isLast ? 0 : 18),
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(
                      title,
                      style: theme.textTheme.titleSmall?.copyWith(
                        fontWeight: FontWeight.w700,
                        color: color,
                      ),
                    ),
                    const SizedBox(height: 2),
                    Text(
                      subtitle,
                      style: theme.textTheme.bodyMedium?.copyWith(
                        color: AppColors.muted,
                        height: 1.35,
                      ),
                    ),
                  ],
                ),
              ),
            ),
          ],
        ),
      ),
    );
  }
}
