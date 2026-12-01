import 'package:flutter/material.dart';
import 'package:url_launcher/url_launcher.dart';

import '../../../app/app_services.dart';
import '../../../core/format/formatters.dart';
import '../../../core/theme/app_colors.dart';
import '../../../core/widgets/async_view.dart';
import '../../../core/widgets/auth_image.dart';
import '../../../core/widgets/event_timeline.dart';
import '../../../core/widgets/form_parts.dart';
import '../../../core/widgets/page_heading.dart';
import '../../../core/widgets/section_header.dart';
import '../../../core/widgets/status_tracker.dart';
import '../../complaints/domain/complaint_models.dart';
import '../../notifications/domain/notification_models.dart';
import '../domain/staff_models.dart';
import 'widgets/note_sheet.dart';
import 'widgets/staff_action.dart';
import 'widgets/staff_tracker.dart';

class StaffComplaintDetailScreen extends StatelessWidget {
  const StaffComplaintDetailScreen({super.key, required this.complaintId});

  final String complaintId;

  @override
  Widget build(BuildContext context) {
    final services = AppScope.of(context);
    return Scaffold(
      appBar: AppBar(title: const Text('Tangani laporan')),
      body: AsyncView<StaffComplaint>(
        load: () async {
          final c = await services.staff.complaint(complaintId);
          services.notifications
              .markStaffReadFor(NotificationType.complaintNew, complaintId)
              .ignore();
          return c;
        },
        refreshOn: services.dataChanged,
        builder: (context, c, reload) => RefreshIndicator(
          onRefresh: reload,
          child: _Detail(complaint: c),
        ),
      ),
    );
  }
}

class _Detail extends StatefulWidget {
  const _Detail({required this.complaint});

  final StaffComplaint complaint;

  @override
  State<_Detail> createState() => _DetailState();
}

class _DetailState extends State<_Detail> with StaffActionRunner {
  StaffComplaint get c => widget.complaint;

  Future<void> _process() async {
    final staff = AppScope.of(context).staff;
    final result = await showNoteSheet(
      context,
      title: 'Proses pengaduan',
      message: 'Warga diberi tahu bahwa pengaduannya sedang ditindaklanjuti.',
      label: 'Catatan untuk warga',
      confirmLabel: 'Proses sekarang',
      minLength: 0,
    );
    if (result == null || !mounted) return;
    await runAction(
      'process',
      () => staff.processComplaint(c, result.note),
      success: 'Pengaduan ditandai sedang diproses.',
    );
  }

  Future<void> _resolve() async {
    final staff = AppScope.of(context).staff;
    final report = c.complaint.isReport;
    final result = await showNoteSheet(
      context,
      title: report ? 'Tandai selesai' : 'Tanggapi masukan',
      message: report
          ? 'Jelaskan penanganannya. Foto bukti membantu warga percaya.'
          : 'Catatan wajib. Kritik/saran tidak melewati tahap proses.',
      label: report ? 'Catatan penyelesaian' : 'Tanggapan untuk warga',
      confirmLabel: report ? 'Tandai selesai' : 'Kirim tanggapan',
      maxPhotos: report ? 3 : 0,
    );
    if (result == null || !mounted) return;
    await runAction(
      'resolve',
      () => staff.resolveComplaint(c, result.note, result.photos),
      success: report
          ? 'Pengaduan selesai. Warga sudah diberi tahu.'
          : 'Masukan ditanggapi. Warga sudah diberi tahu.',
    );
  }

  Future<void> _reject() async {
    final staff = AppScope.of(context).staff;
    final result = await showNoteSheet(
      context,
      title: 'Tolak pengaduan',
      message: 'Sampaikan alasannya dengan jelas; warga akan menerimanya.',
      label: 'Alasan penolakan',
      confirmLabel: 'Tolak pengaduan',
      destructive: true,
    );
    if (result == null || !mounted) return;
    await runAction(
      'reject',
      () => staff.rejectComplaint(c, result.note),
      success: 'Pengaduan ditolak. Warga sudah diberi tahu.',
    );
  }

  Future<void> _call(String phone) async {
    final ok = await launchUrl(Uri(scheme: 'tel', path: phone));
    if (!ok && mounted) showSnack(context, 'Tidak bisa membuka telepon.');
  }

  Widget? _actions() {
    if (conflictOfInterest) {
      return Text(
        'Pengajuan dari keluarga Anda sendiri harus diproses pengurus lain.',
        style: Theme.of(
          context,
        ).textTheme.bodyMedium?.copyWith(color: AppColors.error),
      );
    }
    // Baru: "Proses" utama. Diproses: "Tandai selesai" utama.
    final processFirst = c.canProcess;
    final children = <Widget>[
      if (c.canProcess)
        SubmitButton(
          label: 'Proses pengaduan',
          icon: Icons.engineering_rounded,
          busy: busy == 'process',
          onPressed: busy == null ? _process : null,
        ),
      if (c.canResolve)
        processFirst
            ? OutlinedButton.icon(
                onPressed: busy == null ? _resolve : null,
                icon: const Icon(Icons.task_alt_rounded, size: 18),
                label: Text(
                  c.complaint.isReport
                      ? 'Langsung tandai selesai'
                      : 'Tanggapi sekarang',
                ),
              )
            : SubmitButton(
                label: c.complaint.isReport
                    ? 'Tandai selesai'
                    : 'Tanggapi masukan',
                icon: Icons.task_alt_rounded,
                busy: busy == 'resolve',
                onPressed: busy == null ? _resolve : null,
              ),
      if (c.canReject)
        TextButton.icon(
          style: TextButton.styleFrom(foregroundColor: AppColors.error),
          onPressed: busy == null ? _reject : null,
          icon: const Icon(Icons.block_rounded, size: 18),
          label: const Text('Tolak pengaduan'),
        ),
    ];
    if (children.isEmpty) return null;
    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        for (final (i, w) in children.indexed) ...[
          if (i > 0) const SizedBox(height: 8),
          w,
        ],
      ],
    );
  }

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    final complaint = c.complaint;
    final phone = c.reporterPhone;
    return ListView(
      padding: const EdgeInsets.fromLTRB(16, 20, 16, 32),
      children: [
        PageHeading(
          kicker:
              '${complaint.code} · ${complaint.typeLabel.toUpperCase()}'
              '${complaint.isReport ? ' · ${complaint.categoryLabel.toUpperCase()}' : ''}',
          title: complaint.title,
          subtitle: 'Dilaporkan ${formatDateTime(complaint.createdAt)}',
        ),
        const SizedBox(height: 16),
        StatusTrackerCard(
          tone: staffComplaintTone(c),
          headline: staffComplaintHeadline(c),
          body: staffComplaintBody(c),
          updatedAt: c.updatedAt,
          steps: staffComplaintSteps(c),
          action: _actions(),
        ),
        const SizedBox(height: 14),
        SectionCard(
          children: [
            const SectionHeader(title: 'Pelapor', kicker: 'WARGA'),
            const SizedBox(height: 10),
            InfoRow(label: 'Kepala keluarga', value: c.reporterName),
            if (c.reporterAddress != null)
              InfoRow(label: 'Alamat', value: c.reporterAddress!),
            if (c.rtCode != null)
              InfoRow(label: 'Wilayah', value: 'RT ${c.rtCode}'),
            if (phone != null)
              OutlinedButton.icon(
                onPressed: () => _call(phone),
                icon: const Icon(Icons.call_outlined, size: 18),
                label: Text('Telepon ${formatPhone(phone)}'),
              ),
          ],
        ),
        const SizedBox(height: 14),
        SectionCard(
          children: [
            const SectionHeader(title: 'Laporan', kicker: 'ISI'),
            const SizedBox(height: 10),
            if (complaint.location != null)
              InfoRow(label: 'Lokasi', value: complaint.location!),
            Text(complaint.description, style: theme.textTheme.bodyLarge),
            if (complaint.photos.isNotEmpty) ...[
              const SizedBox(height: 14),
              _Photos(
                id: c.id,
                photos: complaint.photos,
                label: 'Foto laporan',
              ),
            ],
          ],
        ),
        const SizedBox(height: 14),
        SectionCard(
          children: [
            const SectionHeader(title: 'Riwayat lengkap', kicker: 'PERJALANAN'),
            const SizedBox(height: 14),
            EventTimeline(
              entries: [
                for (var i = complaint.events.length - 1; i >= 0; i--)
                  _entry(complaint.events[i], c.actors.elementAtOrNull(i)),
              ],
            ),
            for (final e in complaint.events.reversed.where(
              (e) => e.photos.isNotEmpty,
            )) ...[
              Text('Foto bukti penanganan', style: theme.textTheme.labelLarge),
              const SizedBox(height: 8),
              _Photos(id: c.id, photos: e.photos, label: 'Foto bukti'),
              const SizedBox(height: 8),
            ],
          ],
        ),
      ],
    );
  }

  TimelineEntry _entry(ComplaintEvent e, String? actor) {
    final base = e.toTimeline(softResolve: !c.complaint.isReport);
    return TimelineEntry(
      title: base.title,
      at: base.at,
      tone: base.tone,
      note: eventNote(e.note, actor),
    );
  }
}

class _Photos extends StatelessWidget {
  const _Photos({required this.id, required this.photos, required this.label});

  final String id;
  final List<String> photos;
  final String label;

  @override
  Widget build(BuildContext context) {
    final staff = AppScope.of(context).staff;
    return Wrap(
      spacing: 8,
      runSpacing: 8,
      children: [
        for (var i = 0; i < photos.length; i++)
          InkWell(
            borderRadius: BorderRadius.circular(10),
            onTap: () => showAuthImage(
              context,
              path: staff.complaintPhotoPath(id, photos[i]),
              label: '$label ${i + 1}',
            ),
            child: SizedBox(
              width: 104,
              child: ClipRRect(
                borderRadius: BorderRadius.circular(10),
                child: AuthImage(
                  path: staff.complaintPhotoPath(id, photos[i]),
                  semanticLabel: '$label ${i + 1}',
                  height: 104,
                ),
              ),
            ),
          ),
      ],
    );
  }
}
