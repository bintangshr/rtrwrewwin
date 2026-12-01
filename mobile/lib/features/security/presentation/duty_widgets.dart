import 'dart:async';

import 'package:flutter/material.dart';

import '../../../core/format/phone_actions.dart';
import '../../../core/theme/app_colors.dart';
import '../../../core/widgets/form_parts.dart';
import '../../../core/widgets/list_entry_card.dart';
import '../domain/shift_models.dart';

/// Muat ulang saat jadwal berganti (selesai tugas / tugas berikutnya mulai).
class DutyAutoReload extends StatefulWidget {
  const DutyAutoReload({
    super.key,
    required this.at,
    required this.onReload,
    required this.child,
  });

  final DateTime? at;
  final VoidCallback onReload;
  final Widget child;

  @override
  State<DutyAutoReload> createState() => _DutyAutoReloadState();
}

class _DutyAutoReloadState extends State<DutyAutoReload> {
  Timer? _timer;

  @override
  void initState() {
    super.initState();
    _arm();
  }

  @override
  void didUpdateWidget(DutyAutoReload oldWidget) {
    super.didUpdateWidget(oldWidget);
    if (oldWidget.at != widget.at) _arm();
  }

  @override
  void dispose() {
    _timer?.cancel();
    super.dispose();
  }

  void _arm() {
    _timer?.cancel();
    final at = widget.at;
    if (at == null) return;
    final wait = at.toUtc().difference(DateTime.now().toUtc());
    if (wait.isNegative) return;
    _timer = Timer(wait + const Duration(seconds: 2), widget.onReload);
  }

  @override
  Widget build(BuildContext context) => widget.child;
}

class OnDutyCard extends StatelessWidget {
  const OnDutyCard({super.key, required this.duty, this.onOpenAll});

  final WargaOnDuty duty;
  final VoidCallback? onOpenAll;

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    final current = duty.current;
    return DecoratedBox(
      decoration: BoxDecoration(
        color: Colors.white,
        borderRadius: BorderRadius.circular(AppColors.radiusCard),
        border: AppColors.cardBorder,
        boxShadow: AppColors.cardShadow,
      ),
      child: Padding(
        padding: const EdgeInsets.fromLTRB(16, 16, 16, 12),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.stretch,
          children: [
            Row(
              children: [
                const IconWell(
                  icon: Icons.security_outlined,
                  color: AppColors.navy,
                  background: AppColors.blueSoft,
                  size: 40,
                  iconSize: 20,
                  radius: 11,
                ),
                const SizedBox(width: 12),
                Expanded(
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Text(
                        'SATPAM BERTUGAS',
                        style: theme.textTheme.labelSmall?.copyWith(
                          color: AppColors.muted,
                          fontWeight: FontWeight.w700,
                          letterSpacing: 0.4,
                        ),
                      ),
                      Text(
                        current.isEmpty
                            ? 'Tidak ada satpam di RT Anda saat ini'
                            : current.length == 1
                            ? current.first.guard.name
                            : '${current.length} satpam sedang jaga',
                        style: theme.textTheme.titleMedium?.copyWith(
                          fontWeight: FontWeight.w700,
                        ),
                      ),
                    ],
                  ),
                ),
                if (onOpenAll != null)
                  TextButton(
                    onPressed: onOpenAll,
                    style: TextButton.styleFrom(
                      padding: const EdgeInsets.symmetric(horizontal: 8),
                      minimumSize: const Size(0, 36),
                      tapTargetSize: MaterialTapTargetSize.shrinkWrap,
                    ),
                    child: const Text('Semua'),
                  ),
              ],
            ),
            if (current.isEmpty) ...[
              const SizedBox(height: 8),
              Text(
                duty.next.isEmpty
                    ? 'Jadwal jaga RT Anda belum diisi PIC Keamanan.'
                    : 'Berikutnya ${duty.next.first.guard.name}, '
                          '${duty.next.first.dayLabel} ${duty.next.first.hoursLabel}.',
                style: theme.textTheme.bodyMedium?.copyWith(
                  color: AppColors.muted,
                  height: 1.4,
                ),
              ),
            ] else
              for (final shift in current) GuardShiftTile(shift: shift),
          ],
        ),
      ),
    );
  }
}

class GuardShiftTile extends StatelessWidget {
  const GuardShiftTile({
    super.key,
    required this.shift,
    this.showNote = false,
    this.highlight = false,
  });

  final GuardShift shift;
  final bool showNote;
  final bool highlight;

  Future<void> _call(BuildContext context, String phone) async {
    final ok = await launchPhone(phone);
    if (!ok && context.mounted) {
      showSnack(context, 'Tidak bisa membuka telepon.');
    }
  }

  Future<void> _wa(BuildContext context, String phone) async {
    final ok = await launchWhatsApp(phone);
    if (!ok && context.mounted) {
      showSnack(context, 'Tidak bisa membuka WhatsApp.');
    }
  }

  @override
  Widget build(BuildContext context) {
    final phone = shift.guard.phone;
    final lines = [
      '${shift.hoursLabel} · ${shift.areaLabel}',
      if (showNote && shift.note != null && shift.note!.isNotEmpty) shift.note!,
    ];
    return ListEntryCard(
      margin: const EdgeInsets.only(top: 10),
      highlight: highlight || shift.isOnDuty,
      icon: Icons.shield_outlined,
      iconColor: shift.isOnDuty ? AppColors.success : AppColors.navy,
      iconBackground: shift.isOnDuty
          ? AppColors.successSoft
          : AppColors.blueSoft,
      title: shift.guard.name,
      subtitle: Text(lines.join('\n')),
      trailing: phone.isEmpty
          ? null
          : Row(
              mainAxisSize: MainAxisSize.min,
              children: [
                IconButton(
                  tooltip: 'Telepon ${shift.guard.name}',
                  onPressed: () => _call(context, phone),
                  icon: const Icon(Icons.call_outlined),
                ),
                IconButton(
                  tooltip: 'WhatsApp ${shift.guard.name}',
                  onPressed: () => _wa(context, phone),
                  icon: const Icon(Icons.chat_outlined),
                ),
              ],
            ),
    );
  }
}

class DutyStatusBanner extends StatelessWidget {
  const DutyStatusBanner({super.key, required this.status});

  final DutyStatus status;

  @override
  Widget build(BuildContext context) {
    final on = status.onDuty;
    final shift = status.shift;
    return NoticeBanner(
      icon: on ? Icons.shield : Icons.nightlight_outlined,
      background: on ? AppColors.successSoft : AppColors.blueSoft,
      foreground: on ? AppColors.success : AppColors.navy,
      message: on && shift != null
          ? 'Anda sedang bertugas ${shift.hoursLabel} · ${shift.areaLabel}.'
          : 'Anda tidak sedang bertugas. Tombol tangani darurat aktif saat jam jaga.',
    );
  }
}
