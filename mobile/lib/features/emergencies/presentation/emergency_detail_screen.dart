import 'package:flutter/material.dart';
import 'package:url_launcher/url_launcher.dart';

import '../../../app/app_services.dart';
import '../../../core/format/formatters.dart';
import '../../../core/network/api_exception.dart';
import '../../../core/theme/app_colors.dart';
import '../../../core/widgets/app_states.dart';
import '../../../core/widgets/async_view.dart';
import '../../../core/widgets/form_parts.dart';
import '../../../core/widgets/list_entry_card.dart';
import '../../../core/widgets/page_heading.dart';
import '../../../core/widgets/status_chip.dart';
import '../../notifications/domain/notification_models.dart';
import '../domain/emergency_models.dart';

class EmergencyDetailScreen extends StatefulWidget {
  const EmergencyDetailScreen({
    super.key,
    required this.emergencyId,
    this.sent = false,
  });

  final String emergencyId;

  /// Baru saja dikirim dari layar tombol darurat.
  final bool sent;

  @override
  State<EmergencyDetailScreen> createState() => _EmergencyDetailScreenState();
}

class _EmergencyDetailScreenState extends State<EmergencyDetailScreen> {
  final _view = GlobalKey<AsyncViewState<Emergency>>();
  bool _cancelling = false;

  Future<void> _cancel() async {
    final ok = await confirmAction(
      context,
      title: 'Batalkan peringatan?',
      message:
          'Warga RW lainnya akan diberi tahu bahwa peringatan ini dibatalkan.',
      confirmLabel: 'Batalkan',
    );
    if (!ok || !mounted) return;
    setState(() => _cancelling = true);
    try {
      await AppScope.of(context).emergencies.cancel(widget.emergencyId);
      if (!mounted) return;
      showSnack(context, 'Peringatan dibatalkan.');
    } on ApiException catch (e) {
      if (mounted) showSnack(context, e.message);
    } finally {
      if (mounted) setState(() => _cancelling = false);
    }
    await _view.currentState?.reload();
  }

  Future<void> _call(String phone) async {
    final ok = await launchUrl(Uri(scheme: 'tel', path: phone));
    if (!ok && mounted) showSnack(context, 'Tidak bisa membuka telepon.');
  }

  Future<void> _whatsapp(String phone) async {
    final digits = phone.replaceAll(RegExp(r'\D'), '');
    if (digits.isEmpty) return;
    final ok = await launchUrl(
      Uri.parse('https://wa.me/$digits'),
      mode: LaunchMode.externalApplication,
    );
    if (!ok && mounted) showSnack(context, 'Tidak bisa membuka WhatsApp.');
  }

  @override
  Widget build(BuildContext context) {
    final services = AppScope.of(context);
    final repo = services.emergencies;
    return Scaffold(
      appBar: AppBar(title: const Text('Peringatan darurat')),
      body: AsyncView<Emergency>(
        key: _view,
        load: () async {
          final e = await repo.detail(widget.emergencyId);
          services.notifications
              .markReadFor(NotificationType.emergency, widget.emergencyId)
              .ignore();
          return e;
        },
        refreshOn: services.dataChanged,
        builder: (context, e, reload) => RefreshIndicator(
          onRefresh: reload,
          child: ListView(
            padding: const EdgeInsets.fromLTRB(16, 20, 16, 32),
            children: [
              if (widget.sent && e.isActive) ...[
                const NoticeBanner(
                  icon: Icons.check_circle_outline,
                  background: AppColors.successSoft,
                  foreground: AppColors.success,
                  message:
                      'Peringatan terkirim ke warga RW. Tetap di tempat aman sampai bantuan datang.',
                ),
                const SizedBox(height: 14),
              ],
              PageHeading(
                kicker: 'DARURAT · ${e.sender.rt.toUpperCase()}',
                title: e.categoryLabel,
                subtitle: 'Dikirim ${formatDateTime(e.createdAt)}',
              ),
              const SizedBox(height: 12),
              Align(
                alignment: Alignment.centerLeft,
                child: StatusChip(label: e.status.label, tone: e.status.tone),
              ),
              const SizedBox(height: 16),
              SectionCard(
                children: [
                  if (e.message != null && e.message!.isNotEmpty) ...[
                    Text(
                      e.message!,
                      style: Theme.of(context).textTheme.bodyLarge,
                    ),
                    const SizedBox(height: 12),
                  ],
                  InfoRow(
                    label: 'Pengirim',
                    value: e.mine
                        ? '${e.sender.displayName} (Anda)'
                        : e.sender.displayName,
                  ),
                  InfoRow(label: 'RT', value: e.sender.rt),
                  if (e.sender.isStaff &&
                      e.location != null &&
                      e.location!.isNotEmpty)
                    InfoRow(label: 'Lokasi', value: e.location!)
                  else
                    InfoRow(
                      label: 'Alamat',
                      value: e.sender.address.isEmpty ? '-' : e.sender.address,
                    ),
                  if (e.sender.isStaff &&
                      e.sender.phone != null &&
                      e.sender.phone!.isNotEmpty) ...[
                    const SizedBox(height: 12),
                    ListEntryCard(
                      margin: EdgeInsets.zero,
                      icon: Icons.call_outlined,
                      iconColor: AppColors.navy,
                      title: 'Telepon ${formatPhone(e.sender.phone!)}',
                      subtitle: const Text('Hubungi pengurus'),
                      trailing: const Icon(
                        Icons.chevron_right,
                        color: AppColors.muted,
                      ),
                      onTap: () => _call(e.sender.phone!),
                    ),
                    ListEntryCard(
                      margin: const EdgeInsets.only(top: 8),
                      icon: Icons.chat_outlined,
                      iconColor: AppColors.navy,
                      title: 'WhatsApp',
                      subtitle: const Text('Buka chat di aplikasi WhatsApp'),
                      trailing: const Icon(
                        Icons.chevron_right,
                        color: AppColors.muted,
                      ),
                      onTap: () => _whatsapp(e.sender.phone!),
                    ),
                  ],
                  if (e.handledBy != null) ...[
                    const SizedBox(height: 8),
                    InfoRow(
                      label: 'Ditangani',
                      value: [
                        e.handledBy!.displayName,
                        if (e.handledAt != null) formatDateTime(e.handledAt),
                      ].join('\n'),
                    ),
                    if (e.handledBy!.phone != null &&
                        e.handledBy!.phone!.isNotEmpty) ...[
                      ListEntryCard(
                        margin: EdgeInsets.zero,
                        icon: Icons.call_outlined,
                        iconColor: AppColors.navy,
                        title:
                            'Telepon satpam ${formatPhone(e.handledBy!.phone!)}',
                        subtitle: const Text('Petugas yang menangani'),
                        trailing: const Icon(
                          Icons.chevron_right,
                          color: AppColors.muted,
                        ),
                        onTap: () => _call(e.handledBy!.phone!),
                      ),
                      ListEntryCard(
                        margin: const EdgeInsets.only(top: 8),
                        icon: Icons.chat_outlined,
                        iconColor: AppColors.navy,
                        title: 'WhatsApp satpam',
                        subtitle: const Text('Buka chat di aplikasi WhatsApp'),
                        trailing: const Icon(
                          Icons.chevron_right,
                          color: AppColors.muted,
                        ),
                        onTap: () => _whatsapp(e.handledBy!.phone!),
                      ),
                    ],
                  ],
                ],
              ),
              if (!e.isOpen) ...[
                const SizedBox(height: 14),
                SectionCard(
                  children: [
                    InfoRow(
                      label: e.status == EmergencyStatus.resolved
                          ? 'Ditangani'
                          : 'Dibatalkan',
                      value: formatDateTime(e.closedAt),
                    ),
                    if (e.closedBy != null)
                      InfoRow(label: 'Oleh', value: e.closedBy!),
                    if (e.closeNote != null && e.closeNote!.isNotEmpty)
                      InfoRow(label: 'Catatan', value: e.closeNote!),
                  ],
                ),
              ],
              if (e.canCancel) ...[
                const SizedBox(height: 20),
                SizedBox(
                  height: 50,
                  child: OutlinedButton.icon(
                    onPressed: _cancelling ? null : _cancel,
                    icon: _cancelling
                        ? const SizedBox(
                            width: 18,
                            height: 18,
                            child: CircularProgressIndicator(strokeWidth: 2),
                          )
                        : const Icon(Icons.cancel_outlined),
                    label: const Text('Batalkan'),
                  ),
                ),
              ],
            ],
          ),
        ),
      ),
    );
  }
}
