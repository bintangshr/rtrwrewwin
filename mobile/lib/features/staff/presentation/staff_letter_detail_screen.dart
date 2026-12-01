import 'package:flutter/material.dart';
import 'package:go_router/go_router.dart';

import '../../../app/app_router.dart';
import '../../../app/app_services.dart';
import '../../../core/format/formatters.dart';
import '../../../core/theme/app_colors.dart';
import '../../../core/widgets/app_states.dart';
import '../../../core/widgets/async_view.dart';
import '../../../core/widgets/event_timeline.dart';
import '../../../core/widgets/form_parts.dart';
import '../../../core/widgets/page_heading.dart';
import '../../../core/widgets/section_header.dart';
import '../../../core/widgets/list_entry_card.dart';
import '../../../core/widgets/status_tracker.dart';
import '../../letters/domain/letter_models.dart';
import '../../letters/domain/letter_progress.dart';
import '../../notifications/domain/notification_models.dart';
import '../domain/staff_models.dart';
import 'widgets/note_sheet.dart';
import 'widgets/staff_action.dart';
import 'widgets/staff_tracker.dart';

class StaffLetterDetailScreen extends StatelessWidget {
  const StaffLetterDetailScreen({super.key, required this.letterId});

  final String letterId;

  @override
  Widget build(BuildContext context) {
    final services = AppScope.of(context);
    return Scaffold(
      appBar: AppBar(title: const Text('Periksa surat')),
      body: AsyncView<StaffLetter>(
        load: () async {
          final letter = await services.staff.letter(letterId);
          services.notifications
              .markStaffReadFor(NotificationType.letterWaiting, letterId)
              .ignore();
          return letter;
        },
        refreshOn: services.dataChanged,
        builder: (context, letter, reload) => RefreshIndicator(
          onRefresh: reload,
          child: _Detail(letter: letter, reload: reload),
        ),
      ),
    );
  }
}

class _Detail extends StatefulWidget {
  const _Detail({required this.letter, required this.reload});

  final StaffLetter letter;
  final Future<void> Function() reload;

  @override
  State<_Detail> createState() => _DetailState();
}

class _DetailState extends State<_Detail> with StaffActionRunner {
  StaffLetter get l => widget.letter;

  StaffRole get _role => SessionScope.of(context).staff!.role;

  /// Revisi RW mundur ke RT, kecuali alur "RW saja" (langsung ke warga).
  bool get _reviseToRt => _role == StaffRole.rw && l.flow != LetterFlow.rwOnly;

  String get _signLabel => switch ((_role, l.flow)) {
    (StaffRole.rt, LetterFlow.rtOnly) => 'Setujui & tanda tangani',
    (StaffRole.rt, _) => 'Setujui & teruskan ke RW',
    _ => 'Tanda tangani surat',
  };

  Future<void> _sign() async {
    final staff = AppScope.of(context).staff;
    final forwards = _role == StaffRole.rt && l.flow != LetterFlow.rtOnly;
    final success = forwards
        ? 'Surat disetujui dan diteruskan ke RW.'
        : 'Surat ditandatangani dan dikirim ke warga.';

    // PDF eksternal: letakkan TTD di pratinjau (layout form tidak seragam).
    final needsPlacement =
        l.letter.externalPdf || l.letter.hasSourcePdf;
    if (needsPlacement) {
      if (!l.hasSignature) {
        await _openSignature();
        return;
      }
      final placed = await context.push<bool>(
        '/staff/letters/${l.id}/sign-place?version=${l.version}',
      );
      if (placed == true && mounted) {
        showSnack(context, success);
        await widget.reload();
      }
      return;
    }

    final ok = await confirmAction(
      context,
      title: forwards ? 'Setujui surat ini?' : 'Tanda tangani surat ini?',
      message: forwards
          ? 'Tanda tangan Anda dibubuhkan sebagai TTD RT, lalu surat '
                'diteruskan ke RW. Pemohon: ${l.applicantName}.'
          : 'Surat diberi nomor dan langsung dikirim ke ${l.applicantName}. '
                'Tindakan ini tidak bisa dibatalkan.',
      confirmLabel: forwards ? 'Setujui' : 'Tanda tangani',
    );
    if (!ok || !mounted) return;
    await runAction(
      'sign',
      () => staff.signLetter(l),
      success: success,
    );
  }

  Future<void> _check() => runAction(
    'check',
    () => AppScope.of(context).staff.checkLetter(l),
    success: 'Surat ditandai sudah diperiksa.',
  );

  Future<void> _revise() async {
    final staff = AppScope.of(context).staff;
    final result = await showNoteSheet(
      context,
      title: _reviseToRt ? 'Kembalikan ke RT' : 'Kembalikan ke warga',
      message: _reviseToRt
          ? 'Surat kembali ke pengurus RT untuk dicek ulang. TTD RT dibatalkan.'
          : 'Warga akan diberi tahu dan bisa memperbaiki lalu mengajukan ulang.',
      label: 'Apa yang perlu diperbaiki?',
      confirmLabel: 'Kembalikan',
    );
    if (result == null || !mounted) return;
    await runAction(
      'revise',
      () => staff.reviseLetter(l, result.note),
      success: _reviseToRt
          ? 'Surat dikembalikan ke RT.'
          : 'Surat dikembalikan ke warga untuk diperbaiki.',
    );
  }

  Future<void> _reject() async {
    final staff = AppScope.of(context).staff;
    final result = await showNoteSheet(
      context,
      title: 'Tolak pengajuan',
      message:
          'Pengajuan ditutup dan warga harus mengajukan surat baru. Gunakan '
          '"Kembalikan" bila cukup diperbaiki.',
      label: 'Alasan penolakan',
      confirmLabel: 'Tolak pengajuan',
      destructive: true,
    );
    if (result == null || !mounted) return;
    await runAction(
      'reject',
      () => staff.rejectLetter(l, result.note),
      success: 'Pengajuan ditolak. Warga sudah diberi tahu.',
    );
  }

  Future<void> _openSignature() async {
    await context.push(AppRoutes.staffSignature);
    await widget.reload();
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
    final staff = AppScope.of(context).staff;
    final children = <Widget>[
      if (l.canSign)
        SubmitButton(
          label: _signLabel,
          icon: Icons.draw_rounded,
          busy: busy == 'sign',
          onPressed: l.hasSignature && busy == null ? _sign : null,
        ),
      if (l.canCheck)
        OutlinedButton.icon(
          onPressed: busy == null ? _check : null,
          icon: const Icon(Icons.fact_check_outlined, size: 18),
          label: const Text('Tandai sudah diperiksa'),
        ),
      if (l.canRevise)
        OutlinedButton.icon(
          onPressed: busy == null ? _revise : null,
          icon: const Icon(Icons.undo_rounded, size: 18),
          label: Text(_reviseToRt ? 'Kembalikan ke RT' : 'Kembalikan ke warga'),
        ),
      if (l.canReject)
        TextButton.icon(
          style: TextButton.styleFrom(foregroundColor: AppColors.error),
          onPressed: busy == null ? _reject : null,
          icon: const Icon(Icons.block_rounded, size: 18),
          label: const Text('Tolak pengajuan'),
        ),
      if (l.letter.status == LetterStatus.signed) ...[
        SubmitButton(
          label: l.letter.hasDocument
              ? (l.letter.externalPdf
                    ? 'Lihat PDF bertanda tangan'
                    : 'Lihat surat')
              : 'Dokumen sedang disiapkan',
          icon: Icons.visibility_outlined,
          busy: busy == 'document',
          onPressed: l.letter.hasDocument
              ? () => previewFile(
                  () => staff.letterDocument(l.id),
                  title: l.letter.code,
                )
              : null,
        ),
        if (l.letter.hasDocument)
          TextButton.icon(
            onPressed: busy == null
                ? () => saveFile('document', () => staff.letterDocument(l.id))
                : null,
            icon: const Icon(Icons.download_outlined, size: 18),
            label: Text(
              l.letter.externalPdf
                  ? 'Unduh PDF bertanda tangan'
                  : 'Unduh surat',
            ),
          ),
      ] else if (l.letter.status.inProgress) ...[
        OutlinedButton.icon(
          onPressed: busy == null
              ? () => previewFile(
                  () => staff.letterPreview(l.id),
                  title: 'Pratinjau ${l.letter.code}',
                )
              : null,
          icon: const Icon(Icons.visibility_outlined, size: 18),
          label: Text(
            l.letter.externalPdf ? 'Pratinjau PDF + TTD' : 'Pratinjau surat',
          ),
        ),
        TextButton.icon(
          onPressed: busy == null
              ? () => saveFile('preview', () => staff.letterPreview(l.id))
              : null,
          icon: const Icon(Icons.download_outlined, size: 18),
          label: const Text('Unduh pratinjau'),
        ),
      ],
      if (l.letter.hasSourcePdf) ...[
        OutlinedButton.icon(
          onPressed: busy == null
              ? () => previewFile(
                  () => staff.letterSourcePdf(l.id),
                  title: 'PDF asli · ${l.letter.code}',
                )
              : null,
          icon: const Icon(Icons.picture_as_pdf_outlined, size: 18),
          label: const Text('Lihat PDF asli warga'),
        ),
        TextButton.icon(
          onPressed: busy == null
              ? () => saveFile('source', () => staff.letterSourcePdf(l.id))
              : null,
          icon: const Icon(Icons.download_outlined, size: 18),
          label: const Text('Unduh PDF asli warga'),
        ),
      ],
    ];
    if (children.isEmpty) return null;
    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        for (final (i, c) in children.indexed) ...[
          if (i > 0) const SizedBox(height: 8),
          c,
        ],
      ],
    );
  }

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    final staff = AppScope.of(context).staff;
    final letter = l.letter;
    return ListView(
      padding: const EdgeInsets.fromLTRB(16, 20, 16, 32),
      children: [
        PageHeading(
          kicker: letter.externalPdf
              ? '${letter.code} · PDF EKSTERNAL'
              : letter.code,
          title: letter.templateName,
          subtitle: [
            'Diajukan ${formatDateTime(letter.createdAt)}',
            if (letter.sourceFileName != null) letter.sourceFileName!,
          ].join(' · '),
        ),
        const SizedBox(height: 16),
        if (l.canSign && !l.hasSignature) ...[
          NoticeBanner(
            icon: Icons.draw_outlined,
            background: AppColors.warningSoft,
            foreground: AppColors.warning,
            message:
                'Anda belum menyimpan tanda tangan. Buat dulu agar bisa '
                'menyetujui surat.',
            action: TextButton(
              onPressed: _openSignature,
              child: const Text('Buat tanda tangan'),
            ),
          ),
          const SizedBox(height: 14),
        ],
        StatusTrackerCard(
          tone: staffLetterTone(l),
          headline: staffLetterHeadline(l, _role),
          body: staffLetterBody(l, _role),
          updatedAt: l.updatedAt,
          steps: staffLetterSteps(l),
          action: _actions(),
        ),
        const SizedBox(height: 14),
        SectionCard(
          children: [
            const SectionHeader(title: 'Pemohon', kicker: 'WARGA'),
            const SizedBox(height: 10),
            InfoRow(label: 'Kepala keluarga', value: l.applicantName),
            if (l.applicantNik != null)
              InfoRow(label: 'NIK', value: l.applicantNik!),
            if (l.rtCode != null)
              InfoRow(label: 'Wilayah', value: 'RT ${l.rtCode}'),
          ],
        ),
        const SizedBox(height: 14),
        SectionCard(
          children: [
            SectionHeader(
              title: letter.externalPdf ? 'Dokumen' : 'Isian pengajuan',
              kicker: 'DATA',
            ),
            const SizedBox(height: 10),
            if (letter.externalPdf) ...[
              InfoRow(
                label: 'Berkas',
                value: letter.sourceFileName ?? 'dokumen.pdf',
              ),
              if (letter.note != null && letter.note!.trim().isNotEmpty)
                InfoRow(label: 'Catatan warga', value: letter.note!),
              if (letter.hasSourcePdf) ...[
                const SizedBox(height: 8),
                OutlinedButton.icon(
                  onPressed: busy == null
                      ? () => previewFile(
                          () => staff.letterSourcePdf(l.id),
                          title: 'PDF asli · ${letter.code}',
                        )
                      : null,
                  icon: const Icon(Icons.visibility_outlined, size: 18),
                  label: const Text('Lihat PDF asli'),
                ),
              ],
            ] else ...[
              for (final f in letter.fields)
                InfoRow(
                  label: f.field.label,
                  value: f.field.type == FieldType.date
                      ? formatPlainDate(f.value)
                      : (f.value?.isNotEmpty == true ? f.value! : '-'),
                ),
            ],
            if (l.attachments.isNotEmpty) ...[
              const Divider(height: 20),
              Text('Lampiran', style: theme.textTheme.titleMedium),
              for (final a in l.attachments)
                ListEntryCard(
                  margin: const EdgeInsets.only(top: 8),
                  icon: a.isImage ? Icons.image_outlined : Icons.attach_file,
                  title: a.name,
                  subtitle: Text(
                    a.isImage
                        ? 'Ketuk untuk melihat'
                        : a.size == null
                        ? 'Ketuk untuk mengunduh'
                        : formatFileSize(a.size!),
                  ),
                  trailing: Icon(
                    a.isImage ? Icons.open_in_full : Icons.download_outlined,
                    size: 20,
                    color: AppColors.muted,
                  ),
                  onTap: () => a.isImage
                      ? showAuthImage(
                          context,
                          path: staff.letterAttachmentPath(l.id, a.key),
                          label: a.name,
                        )
                      : saveFile(
                          'att-${a.key}',
                          () => staff.letterAttachment(l.id, a.key),
                        ),
                ),
            ],
          ],
        ),
        const SizedBox(height: 18),
        const SectionHeader(title: 'Riwayat lengkap', kicker: 'PERJALANAN'),
        const SizedBox(height: 10),
        EventTimeline(
          entries: [
            for (final e in l.events.reversed)
              TimelineEntry(
                title: staffLetterTimelineTitle(e, l.flow),
                at: e.at,
                note: eventNote(e.note, e.actor),
                tone: switch (e.action) {
                  'SIGN_RT' || 'SIGN_RW' => AppColors.success,
                  'REVISE' => AppColors.warning,
                  'REJECT' => AppColors.error,
                  _ => AppColors.navy,
                },
              ),
          ],
        ),
      ],
    );
  }
}
