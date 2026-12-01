import 'package:flutter/material.dart';

import '../../../app/app_services.dart';
import '../../../core/format/formatters.dart';
import '../../../core/format/phone_actions.dart';
import '../../../core/theme/app_colors.dart';
import '../../../core/widgets/app_states.dart';
import '../../../core/widgets/async_view.dart';
import '../../../core/widgets/form_parts.dart';
import '../../../core/widgets/page_heading.dart';
import '../../emergencies/domain/emergency_models.dart';
import '../../notifications/domain/notification_models.dart';
import '../domain/staff_models.dart';
import 'widgets/note_sheet.dart';
import 'widgets/staff_action.dart';

class StaffEmergencyDetailScreen extends StatelessWidget {
  const StaffEmergencyDetailScreen({
    super.key,
    required this.emergencyId,
    this.sent = false,
  });

  final String emergencyId;
  final bool sent;

  @override
  Widget build(BuildContext context) {
    final services = AppScope.of(context);
    return Scaffold(
      appBar: AppBar(title: const Text('Peringatan darurat')),
      body: AsyncView<StaffEmergency>(
        load: () async {
          final e = await services.staff.emergency(emergencyId);
          services.notifications
              .markStaffReadFor(NotificationType.emergencyNew, emergencyId)
              .ignore();
          services.notifications
              .markStaffReadFor(NotificationType.emergencyHandling, emergencyId)
              .ignore();
          return e;
        },
        refreshOn: services.dataChanged,
        builder: (context, e, reload) => RefreshIndicator(
          onRefresh: reload,
          child: _Detail(item: e, sent: sent),
        ),
      ),
    );
  }
}

class _Detail extends StatefulWidget {
  const _Detail({required this.item, required this.sent});

  final StaffEmergency item;
  final bool sent;

  @override
  State<_Detail> createState() => _DetailState();
}

class _DetailState extends State<_Detail> with StaffActionRunner {
  bool get _satpam => SessionScope.of(context).staff?.isSecurity == true;

  Future<void> _handle() async {
    final ok = await confirmAction(
      context,
      title: 'Anda tangani peringatan ini?',
      message:
          'Pengirim dan petugas lain diberi tahu agar tidak dobel mengirim bantuan.',
      confirmLabel: 'Saya tangani',
    );
    if (!ok || !mounted) return;
    await runAction(
      'handle',
      () => AppScope.of(context).staff.handleEmergency(widget.item.id),
      success: 'Anda menangani peringatan ini. Hubungi pengirim bila perlu.',
    );
  }

  Future<void> _resolve() async {
    final staff = AppScope.of(context).staff;
    final satpam = _satpam;
    final result = await showNoteSheet(
      context,
      title: 'Tandai sudah ditangani',
      message: satpam
          ? 'Tulis apa yang terjadi atau tindakan yang diambil. Catatan ini dilihat warga.'
          : 'Semua warga RW diberi tahu bahwa kejadian ini sudah ditangani.',
      label: satpam ? 'Catatan penanganan' : 'Catatan untuk warga',
      confirmLabel: 'Sudah ditangani',
      minLength: satpam ? 3 : 0,
      maxLength: 300,
    );
    if (result == null || !mounted) return;
    await runAction(
      'resolve',
      () => staff.resolveEmergency(widget.item.id, result.note),
      success: 'Peringatan ditutup. Warga RW sudah diberi tahu.',
    );
  }

  Future<void> _cancel() async {
    final ok = await confirmAction(
      context,
      title: 'Batalkan peringatan?',
      message:
          'Warga dan pengurus lain akan diberi tahu bahwa peringatan ini dibatalkan.',
      confirmLabel: 'Batalkan',
    );
    if (!ok || !mounted) return;
    await runAction(
      'cancel',
      () => AppScope.of(context).staff.cancelEmergency(widget.item.id),
      success: 'Peringatan dibatalkan.',
    );
  }

  Future<void> _call(String phone) async {
    final ok = await launchPhone(phone);
    if (!ok && mounted) showSnack(context, 'Tidak bisa membuka telepon.');
  }

  Future<void> _whatsapp(String phone) async {
    final ok = await launchWhatsApp(phone);
    if (!ok && mounted) showSnack(context, 'Tidak bisa membuka WhatsApp.');
  }

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    final item = widget.item;
    final e = item.emergency;
    final phone = item.phone;
    final (bg, fg, icon, headline) = switch (e.status) {
      EmergencyStatus.active => (
        AppColors.errorSoft,
        AppColors.error,
        Icons.campaign_rounded,
        'Butuh bantuan sekarang',
      ),
      EmergencyStatus.handling => (
        AppColors.warningSoft,
        AppColors.warning,
        Icons.directions_run,
        'Sedang ditangani',
      ),
      EmergencyStatus.resolved => (
        AppColors.successSoft,
        AppColors.success,
        Icons.task_alt_rounded,
        'Sudah ditangani',
      ),
      EmergencyStatus.cancelled => (
        AppColors.blueSoft,
        AppColors.muted,
        Icons.cancel_outlined,
        'Dibatalkan pengirim',
      ),
    };
    return ListView(
      padding: const EdgeInsets.fromLTRB(16, 20, 16, 32),
      children: [
        if (widget.sent && e.isActive) ...[
          const NoticeBanner(
            icon: Icons.check_circle_outline,
            background: AppColors.successSoft,
            foreground: AppColors.success,
            message:
                'Peringatan terkirim. Warga dan pengurus lain sudah diberi tahu.',
          ),
          const SizedBox(height: 14),
        ],
        PageHeading(
          kicker: 'DARURAT · ${e.sender.rt.toUpperCase()}',
          title: e.categoryLabel,
          subtitle: 'Dikirim ${formatDateTime(e.createdAt)}',
        ),
        const SizedBox(height: 16),
        DecoratedBox(
          decoration: BoxDecoration(
            color: Colors.white,
            borderRadius: BorderRadius.circular(18),
            border: Border.all(
              color: AppColors.outline.withValues(alpha: 0.55),
            ),
            boxShadow: AppColors.cardShadow,
          ),
          child: ClipRRect(
            borderRadius: BorderRadius.circular(18),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.stretch,
              children: [
                Container(
                  color: bg,
                  padding: const EdgeInsets.all(18),
                  child: Row(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Container(
                        width: 44,
                        height: 44,
                        decoration: BoxDecoration(
                          color: Colors.white,
                          borderRadius: BorderRadius.circular(12),
                        ),
                        child: Icon(icon, color: fg),
                      ),
                      const SizedBox(width: 14),
                      Expanded(
                        child: Column(
                          crossAxisAlignment: CrossAxisAlignment.start,
                          children: [
                            Semantics(
                              liveRegion: true,
                              child: Text(
                                headline,
                                style: theme.textTheme.titleLarge?.copyWith(
                                  color: fg,
                                ),
                              ),
                            ),
                            const SizedBox(height: 6),
                            Text(switch (e.status) {
                              EmergencyStatus.active =>
                                e.message?.isNotEmpty == true
                                    ? '"${e.message}"'
                                    : 'Segera hubungi pengirim atau datangi lokasi.',
                              EmergencyStatus.handling => [
                                if (e.handledBy != null)
                                  '${e.handledBy!.displayName} sedang menuju lokasi',
                                if (e.handledAt != null)
                                  '(${formatDateTime(e.handledAt)}).',
                                if (e.message?.isNotEmpty == true)
                                  '"${e.message}"',
                              ].join(' '),
                              EmergencyStatus.resolved => [
                                'Oleh ${e.closedBy ?? 'pengurus'}, '
                                    '${formatDateTime(e.closedAt)}.',
                                if (e.closeNote?.isNotEmpty == true)
                                  e.closeNote!,
                              ].join(' '),
                              EmergencyStatus.cancelled =>
                                'Pengirim membatalkan peringatan '
                                    '(${formatDateTime(e.closedAt)}).',
                            }, style: theme.textTheme.bodyMedium),
                          ],
                        ),
                      ),
                    ],
                  ),
                ),
                Padding(
                  padding: const EdgeInsets.all(18),
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.stretch,
                    children: [
                      InfoRow(
                        label: 'Pengirim',
                        value: item.mine
                            ? '${e.sender.displayName} (Anda)'
                            : e.sender.displayName,
                      ),
                      InfoRow(label: 'RT', value: e.sender.rt),
                      if (e.location != null && e.location!.isNotEmpty)
                        InfoRow(label: 'Lokasi', value: e.location!)
                      else
                        InfoRow(
                          label: 'Alamat',
                          value: e.sender.address.isEmpty
                              ? '-'
                              : e.sender.address,
                        ),
                      if (phone != null && phone.isNotEmpty) ...[
                        const SizedBox(height: 4),
                        SizedBox(
                          height: 50,
                          child: e.isActive
                              ? FilledButton.icon(
                                  style: FilledButton.styleFrom(
                                    backgroundColor: AppColors.red,
                                    foregroundColor: Colors.white,
                                  ),
                                  onPressed: () => _call(phone),
                                  icon: const Icon(Icons.call),
                                  label: Text('Telepon ${formatPhone(phone)}'),
                                )
                              : OutlinedButton.icon(
                                  onPressed: () => _call(phone),
                                  icon: const Icon(Icons.call_outlined),
                                  label: Text('Telepon ${formatPhone(phone)}'),
                                ),
                        ),
                        const SizedBox(height: 8),
                        OutlinedButton.icon(
                          onPressed: () => _whatsapp(phone),
                          icon: const Icon(Icons.chat_outlined, size: 18),
                          label: const Text('WhatsApp'),
                        ),
                      ],
                      if (e.handledBy != null &&
                          e.status == EmergencyStatus.handling) ...[
                        const SizedBox(height: 8),
                        InfoRow(
                          label: 'Ditangani',
                          value: e.handledBy!.displayName,
                        ),
                      ],
                      if (item.canCancel) ...[
                        const SizedBox(height: 10),
                        OutlinedButton.icon(
                          onPressed: busy == null ? _cancel : null,
                          icon: busy == 'cancel'
                              ? const SizedBox(
                                  width: 18,
                                  height: 18,
                                  child: CircularProgressIndicator(
                                    strokeWidth: 2,
                                  ),
                                )
                              : const Icon(Icons.cancel_outlined),
                          label: const Text('Batalkan'),
                        ),
                      ],
                      if (item.canHandle) ...[
                        const SizedBox(height: 10),
                        SubmitButton(
                          label: 'Saya tangani',
                          icon: Icons.directions_run,
                          busy: busy == 'handle',
                          onPressed: busy == null ? _handle : null,
                        ),
                      ],
                      if (item.canResolve && !item.canCancel) ...[
                        const SizedBox(height: 10),
                        SubmitButton(
                          label: 'Tandai sudah ditangani',
                          icon: Icons.task_alt_rounded,
                          busy: busy == 'resolve',
                          onPressed: busy == null ? _resolve : null,
                        ),
                      ] else if (e.isOpen && !item.canCancel) ...[
                        const SizedBox(height: 10),
                        Text(
                          _satpam
                              ? 'Tombol tangani aktif saat Anda sedang bertugas.'
                              : 'Ditutup oleh pengurus ${e.sender.rt} atau pengurus RW.',
                          style: theme.textTheme.bodySmall,
                        ),
                      ],
                    ],
                  ),
                ),
              ],
            ),
          ),
        ),
      ],
    );
  }
}
