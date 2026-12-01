import 'package:flutter/material.dart';
import 'package:go_router/go_router.dart';

import '../../../app/app_router.dart';
import '../../../app/app_services.dart';
import '../../../core/files/file_actions.dart';
import '../../../core/files/pdf_preview.dart';
import '../../../core/format/formatters.dart';
import '../../../core/network/api_exception.dart';
import '../../../core/theme/app_colors.dart';
import '../../../core/widgets/async_view.dart';
import '../../../core/widgets/event_timeline.dart';
import '../../../core/widgets/form_parts.dart';
import '../../../core/widgets/list_entry_card.dart';
import '../../../core/widgets/page_heading.dart';
import '../../../core/widgets/section_header.dart';
import '../../notifications/domain/notification_models.dart';
import '../domain/letter_models.dart';
import 'widgets/letter_tracker.dart';

class LetterDetailScreen extends StatelessWidget {
  const LetterDetailScreen({
    super.key,
    required this.letterId,
    this.submitted = false,
  });

  final String letterId;
  final bool submitted;

  @override
  Widget build(BuildContext context) {
    final services = AppScope.of(context);
    final repo = services.letters;
    return Scaffold(
      appBar: AppBar(title: const Text('Detail surat')),
      body: AsyncView<Letter>(
        load: () async {
          final letter = await repo.detail(letterId);
          services.notifications
              .markReadFor(NotificationType.letter, letterId)
              .ignore();
          return letter;
        },
        refreshOn: services.dataChanged,
        builder: (context, letter, reload) => RefreshIndicator(
          onRefresh: reload,
          child: _LetterDetail(
            letter: letter,
            reload: reload,
            submitted: submitted,
          ),
        ),
      ),
    );
  }
}

class _LetterDetail extends StatefulWidget {
  const _LetterDetail({
    required this.letter,
    required this.reload,
    required this.submitted,
  });

  final Letter letter;
  final Future<void> Function() reload;
  final bool submitted;

  @override
  State<_LetterDetail> createState() => _LetterDetailState();
}

class _LetterDetailState extends State<_LetterDetail> {
  bool _busy = false;

  Future<void> _withBusy(Future<void> Function() action) async {
    if (_busy) return;
    setState(() => _busy = true);
    try {
      await action();
    } finally {
      if (mounted) setState(() => _busy = false);
    }
  }

  Future<void> _previewDocument() => openDownloadedPreview(
    context,
    title: widget.letter.code,
    load: () => AppScope.of(context).letters.document(widget.letter.id),
  );

  Future<void> _download() => _withBusy(() async {
    try {
      final file = await AppScope.of(
        context,
      ).letters.document(widget.letter.id);
      final saved = await saveDownloadedFile(file);
      if (mounted && saved) showSnack(context, '${file.fileName} tersimpan.');
    } on ApiException catch (e) {
      if (mounted) showSnack(context, e.message);
    } catch (_) {
      if (mounted) {
        showSnack(context, 'Gagal menyimpan berkas. Coba unduh ulang.');
      }
    }
  });

  Future<void> _revise() async {
    final path = widget.letter.externalPdf
        ? '/letters/${widget.letter.id}/external/revise'
        : '/letters/${widget.letter.id}/revise';
    await context.push(path);
    await widget.reload();
  }

  Future<void> _previewSource() => openDownloadedPreview(
    context,
    title: 'PDF asli · ${widget.letter.code}',
    load: () => AppScope.of(context).letters.sourcePdf(widget.letter.id),
  );

  Future<void> _downloadSource() => _withBusy(() async {
    try {
      final file = await AppScope.of(
        context,
      ).letters.sourcePdf(widget.letter.id);
      final saved = await saveDownloadedFile(file);
      if (mounted && saved) showSnack(context, '${file.fileName} tersimpan.');
    } on ApiException catch (e) {
      if (mounted) showSnack(context, e.message);
    } catch (_) {
      if (mounted) {
        showSnack(context, 'Gagal menyimpan berkas. Coba unduh ulang.');
      }
    }
  });

  @override
  Widget build(BuildContext context) {
    final letter = widget.letter;
    final theme = Theme.of(context);
    return ListView(
      padding: const EdgeInsets.fromLTRB(16, 20, 16, 32),
      children: [
        if (widget.submitted) ...[
          NoticeBanner(
            icon: Icons.check_circle_outline,
            background: AppColors.successSoft,
            foreground: AppColors.success,
            message: letter.externalPdf
                ? 'Permintaan TTD PDF berhasil dikirim dan sedang diperiksa pengurus.'
                : 'Pengajuan surat berhasil dikirim dan sedang diperiksa pengurus.',
          ),
          const SizedBox(height: 14),
        ],
        PageHeading(
          kicker: letter.externalPdf
              ? '${letter.code} · PDF EKSTERNAL'
              : letter.code,
          title: letter.templateName,
          subtitle: 'Diajukan ${formatDateTime(letter.createdAt)}',
        ),
        const SizedBox(height: 12),
        Align(
          alignment: Alignment.centerLeft,
          child: OutlinedButton.icon(
            onPressed: () => context.push(AppRoutes.rtContact),
            icon: const Icon(Icons.chat_outlined, size: 18),
            label: const Text('Hubungi RT'),
          ),
        ),
        const SizedBox(height: 16),
        LetterStatusCard(
          letter: letter,
          action: switch (letter.status) {
            LetterStatus.revision when letter.canEdit => SubmitButton(
              label: 'Perbaiki & ajukan ulang',
              icon: Icons.edit_outlined,
              busy: false,
              onPressed: _revise,
            ),
            LetterStatus.signed => Column(
              crossAxisAlignment: CrossAxisAlignment.stretch,
              children: [
                SubmitButton(
                  label: letter.hasDocument
                      ? (letter.externalPdf
                            ? 'Lihat PDF bertanda tangan'
                            : 'Lihat surat')
                      : 'Dokumen sedang disiapkan',
                  icon: Icons.visibility_outlined,
                  busy: false,
                  onPressed: letter.hasDocument && !_busy
                      ? _previewDocument
                      : null,
                ),
                if (letter.hasDocument) ...[
                  const SizedBox(height: 8),
                  OutlinedButton.icon(
                    onPressed: _busy ? null : _download,
                    icon: _busy
                        ? const SizedBox.square(
                            dimension: 16,
                            child: CircularProgressIndicator(strokeWidth: 2),
                          )
                        : const Icon(Icons.download_outlined, size: 18),
                    label: Text(
                      letter.externalPdf
                          ? 'Unduh PDF bertanda tangan'
                          : 'Unduh surat',
                    ),
                  ),
                ],
              ],
            ),
            LetterStatus.rejected => OutlinedButton.icon(
              onPressed: () => context.push(
                letter.externalPdf
                    ? AppRoutes.letterExternalCreate
                    : AppRoutes.letterCreate,
              ),
              icon: const Icon(Icons.note_add_outlined, size: 18),
              label: const Text('Ajukan surat baru'),
            ),
            _ => null,
          },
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
              if (letter.note != null &&
                  letter.status != LetterStatus.revision &&
                  letter.status != LetterStatus.rejected)
                InfoRow(label: 'Catatan', value: letter.note!),
              if (letter.hasSourcePdf) ...[
                const SizedBox(height: 8),
                OutlinedButton.icon(
                  onPressed: _busy ? null : _previewSource,
                  icon: const Icon(Icons.visibility_outlined, size: 18),
                  label: const Text('Lihat PDF asli'),
                ),
                TextButton.icon(
                  onPressed: _busy ? null : _downloadSource,
                  icon: const Icon(Icons.download_outlined, size: 18),
                  label: const Text('Unduh PDF asli'),
                ),
              ],
            ] else ...[
              for (final f in letter.fields)
                InfoRow(
                  label: f.field.label,
                  value: f.field.type == FieldType.date
                      ? formatPlainDate(f.value)
                      : (f.value == null || f.value!.trim().isEmpty
                            ? '-'
                            : f.value!),
                ),
              if (letter.attachments.isNotEmpty) ...[
                const Divider(height: 20),
                Text('Lampiran', style: theme.textTheme.titleMedium),
                for (final a in letter.attachments)
                  Padding(
                    padding: const EdgeInsets.only(top: 8),
                    child: Row(
                      children: [
                        IconWell(
                          icon: Icons.attach_file,
                          size: 36,
                          iconSize: 18,
                          radius: 10,
                        ),
                        const SizedBox(width: 10),
                        Expanded(
                          child: Column(
                            crossAxisAlignment: CrossAxisAlignment.start,
                            children: [
                              Text(
                                a.name,
                                style: theme.textTheme.titleSmall?.copyWith(
                                  fontWeight: FontWeight.w600,
                                ),
                              ),
                              Text(
                                formatFileSize(a.size),
                                style: theme.textTheme.labelMedium?.copyWith(
                                  color: AppColors.muted,
                                ),
                              ),
                            ],
                          ),
                        ),
                      ],
                    ),
                  ),
              ],
            ],
          ],
        ),
        if (letter.status == LetterStatus.signed) ...[
          const SizedBox(height: 14),
          SectionCard(
            children: [
              const SectionHeader(title: 'Pengesahan resmi', kicker: 'DOKUMEN'),
              const SizedBox(height: 10),
              Text(
                letter.externalPdf
                    ? 'PDF bertanda tangan memuat TTD pejabat dan (bila ada) cap RW, plus kode QR. Buka pratinjau di app atau unduh untuk dibawa keluar.'
                    : 'Surat resmi memuat stempel RW 08 Rewwin dan tanda tangan pejabat. Lihat pratinjau di app; unduh bila perlu menyimpan berkas.',
                style: theme.textTheme.bodyMedium?.copyWith(
                  color: AppColors.muted,
                ),
              ),
              const SizedBox(height: 12),
              Row(
                children: [
                  Expanded(
                    child: _SealPlaceholder(
                      icon: Icons.verified_outlined,
                      label: 'Stempel RW',
                      ready: letter.hasDocument,
                    ),
                  ),
                  const SizedBox(width: 10),
                  Expanded(
                    child: _SealPlaceholder(
                      icon: Icons.draw_outlined,
                      label: 'TTD pejabat',
                      ready: letter.hasDocument,
                    ),
                  ),
                ],
              ),
              if (letter.number != null) ...[
                const SizedBox(height: 12),
                InfoRow(label: 'Nomor surat', value: letter.number!),
              ],
            ],
          ),
        ],
        const SizedBox(height: 14),
        SectionCard(
          children: [
            const SectionHeader(title: 'Riwayat lengkap', kicker: 'PERJALANAN'),
            const SizedBox(height: 14),
            EventTimeline(
              entries: letter.events.reversed
                  .map((e) => e.toTimeline())
                  .toList(),
            ),
          ],
        ),
      ],
    );
  }
}

class _SealPlaceholder extends StatelessWidget {
  const _SealPlaceholder({
    required this.icon,
    required this.label,
    required this.ready,
  });

  final IconData icon;
  final String label;
  final bool ready;

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    return Container(
      padding: const EdgeInsets.symmetric(vertical: 16, horizontal: 12),
      decoration: BoxDecoration(
        color: AppColors.blueSurface,
        borderRadius: BorderRadius.circular(14),
        border: Border.all(color: AppColors.outline.withValues(alpha: 0.65)),
      ),
      child: Column(
        children: [
          Icon(
            icon,
            color: ready ? AppColors.navy : AppColors.muted,
            size: 28,
          ),
          const SizedBox(height: 8),
          Text(
            label,
            textAlign: TextAlign.center,
            style: theme.textTheme.labelLarge?.copyWith(
              color: ready ? AppColors.ink : AppColors.muted,
            ),
          ),
          const SizedBox(height: 4),
          Text(
            ready ? 'Siap dilihat / diunduh' : 'Menunggu berkas',
            textAlign: TextAlign.center,
            style: theme.textTheme.labelMedium?.copyWith(
              color: AppColors.muted,
            ),
          ),
        ],
      ),
    );
  }
}
