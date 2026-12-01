import 'package:flutter/material.dart';
import 'package:go_router/go_router.dart';

import '../../../app/app_router.dart';
import '../../../app/app_services.dart';
import '../../../core/network/api_exception.dart';
import '../../../core/theme/app_colors.dart';
import '../../../core/widgets/app_states.dart';
import '../../../core/widgets/civic_bottom_nav.dart';
import '../../../core/widgets/form_parts.dart';
import '../../../core/widgets/page_heading.dart';
import '../../../core/widgets/paged_list_view.dart';
import '../../../core/widgets/status_tracker.dart';
import '../../letters/domain/letter_models.dart';
import '../domain/staff_models.dart';
import 'widgets/staff_tracker.dart';

/// Kotak masuk surat: yang menunggu tindakan saya, atau semua surat.
class StaffLettersTab extends StatefulWidget {
  const StaffLettersTab({super.key});

  @override
  State<StaffLettersTab> createState() => _StaffLettersTabState();
}

class _StaffLettersTabState extends State<StaffLettersTab> {
  bool _mine = true;
  bool _bulkBusy = false;
  final _lists = {
    for (final mine in [true, false])
      mine: GlobalKey<PagedListViewState<StaffLetter>>(),
  };

  Future<void> _open(StaffLetter l) async {
    await context.push('/staff/letters/${l.id}');
    await _lists[_mine]!.currentState?.refresh();
  }

  Future<void> _bulkSign() async {
    if (_bulkBusy) return;
    final session = SessionScope.of(context);
    final profile = session.staff;
    if (profile == null || profile.role != StaffRole.rw) return;

    if (!profile.hasActiveSignature) {
      await context.push(AppRoutes.staffSignature);
      await session.refreshProfile();
      if (!mounted) return;
      if (session.staff?.hasActiveSignature != true) return;
    }

    final repo = AppScope.of(context).staff;
    final waiting = repo.waitingLetters.value;
    setState(() => _bulkBusy = true);
    try {
      // Server membatasi 50 ID per POST /letters/sign — ulangi batch sampai antrean habis.
      const batchSize = 50;
      final first = await repo.letters(page: 1, mine: true, pageSize: batchSize);
      final firstIds = [
        for (final l in first.items)
          if (l.canSign) l.id,
      ];
      if (!mounted) return;
      if (firstIds.isEmpty) {
        showSnack(context, 'Tidak ada surat yang siap ditandatangani.');
        await _lists[_mine]!.currentState?.refresh();
        return;
      }

      final batchLabel = waiting > batchSize
          ? 'Tanda tangani $batchSize dari $waiting surat?'
          : 'Tanda tangani ${firstIds.length} surat?';
      final ok = await confirmAction(
        context,
        title: batchLabel,
        message: waiting > batchSize
            ? 'Maksimal $batchSize surat per batch. Setelah batch ini selesai, '
                  'tekan lagi untuk menandatangani sisa antrean.'
            : 'Surat yang menunggu Anda akan ditandatangani dan dikirim ke warga. '
                  'Surat yang gagal diproses tetap menunggu.',
        confirmLabel: waiting > batchSize
            ? 'Tanda tangani $batchSize'
            : 'Tanda tangani semua',
      );
      if (!ok || !mounted) return;

      var signed = 0;
      var failed = 0;
      String? firstError;
      var guard = 0;
      while (guard++ < 20) {
        final page = await repo.letters(page: 1, mine: true, pageSize: batchSize);
        final ids = [
          for (final l in page.items)
            if (l.canSign) l.id,
        ];
        if (ids.isEmpty) break;
        final result = await repo.bulkSignLetters(ids);
        signed += result.signed;
        failed += result.failed;
        firstError ??= result.firstError;
        if (result.signed == 0) break; // hindari loop bila server menolak semua
        if (!mounted) return;
      }

      if (!mounted) return;
      if (failed > 0) {
        showSnack(
          context,
          '$signed surat ditandatangani, $failed gagal'
          '${firstError != null ? ': $firstError' : '.'}',
        );
      } else {
        showSnack(
          context,
          '$signed surat ditandatangani & dikirim ke warga.',
        );
      }
      AppScope.of(context).dataChanged.ping();
      await _lists[_mine]!.currentState?.refresh();
    } on ApiException catch (e) {
      if (!mounted) return;
      showSnack(context, e.message);
      if (e.code == 'SIGNATURE_REQUIRED') {
        await context.push(AppRoutes.staffSignature);
        await session.refreshProfile();
      }
    } finally {
      if (mounted) setState(() => _bulkBusy = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    final services = AppScope.of(context);
    final repo = services.staff;
    final role = SessionScope.of(context).staff!.role;
    final isRw = role == StaffRole.rw;
    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        Padding(
          padding: const EdgeInsets.fromLTRB(
            AppColors.gutterMobile,
            12,
            AppColors.gutterMobile,
            12,
          ),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              NavyBannerCard(
                kicker: 'Verifikasi Surat',
                title: role == StaffRole.rt
                    ? 'Cek & setujui surat warga'
                    : 'Tanda tangan surat warga',
                subtitle: role == StaffRole.rt
                    ? 'Panel RT: periksa kelengkapan sebelum ke RW.'
                    : 'Panel RW: tanda tangan digital & terbitkan dokumen.',
              ),
              const SizedBox(height: 14),
              ValueListenableBuilder<int>(
                valueListenable: repo.waitingLetters,
                builder: (context, waiting, _) => Column(
                  crossAxisAlignment: CrossAxisAlignment.stretch,
                  children: [
                    SegmentedButton<bool>(
                      showSelectedIcon: false,
                      segments: [
                        ButtonSegment(
                          value: true,
                          label: Text(
                            waiting > 0
                                ? 'Perlu tindakan ($waiting)'
                                : 'Perlu tindakan',
                          ),
                        ),
                        const ButtonSegment(value: false, label: Text('Semua')),
                      ],
                      selected: {_mine},
                      onSelectionChanged: (v) =>
                          setState(() => _mine = v.first),
                    ),
                    if (isRw && waiting > 0) ...[
                      const SizedBox(height: 12),
                      FilledButton.icon(
                        onPressed: _bulkBusy ? null : _bulkSign,
                        icon: _bulkBusy
                            ? const SizedBox(
                                width: 18,
                                height: 18,
                                child: CircularProgressIndicator(
                                  strokeWidth: 2,
                                ),
                              )
                            : const Icon(Icons.draw_rounded),
                        label: Text(
                          _bulkBusy
                              ? 'Menandatangani…'
                              : waiting > 50
                              ? 'TTD massal (maks. 50 / batch · $waiting antre)'
                              : 'TTD semua yang siap ($waiting)',
                        ),
                      ),
                    ],
                  ],
                ),
              ),
            ],
          ),
        ),
        Expanded(
          child: PagedListView<StaffLetter>(
            key: _lists[_mine],
            padding: EdgeInsets.fromLTRB(
              18,
              4,
              18,
              CivicBottomNav.staffContentClearance(context),
            ),
            refreshOn: services.dataChanged,
            load: (page) => repo.letters(page: page, mine: _mine),
            empty: _mine
                ? const AppEmptyState(
                    icon: Icons.task_alt_rounded,
                    scene: BrandSceneKind.letters,
                    title: 'Semua beres',
                    message: 'Tidak ada surat yang menunggu tindakan Anda.',
                  )
                : const AppEmptyState(
                    icon: Icons.description_outlined,
                    scene: BrandSceneKind.letters,
                    title: 'Belum ada surat',
                    message: 'Pengajuan surat warga akan muncul di sini.',
                  ),
            itemBuilder: (context, l, _) {
              final actionHint = l.canSign
                  ? 'Siap TTD'
                  : l.canCheck
                      ? 'Perlu dicek'
                      : l.canRevise
                          ? 'Minta revisi'
                          : null;
              return StatusListCard(
                tone: staffLetterTone(l),
                title: l.letter.templateName,
                meta: [
                  l.applicantName,
                  if (l.rtCode != null) 'RT ${l.rtCode}',
                  l.letter.code,
                  if (l.letter.externalPdf) 'PDF eksternal',
                  if (l.attachments.isNotEmpty)
                    '${l.attachments.length} lampiran',
                ].join(' · '),
                states: [for (final s in staffLetterSteps(l)) s.state],
                headline: staffLetterHeadline(l, role),
                updatedAt: l.updatedAt,
                onTap: () => _open(l),
                hint: actionHint,
                compact: !_mine &&
                    (l.letter.status == LetterStatus.signed ||
                        l.letter.status == LetterStatus.rejected),
              );
            },
          ),
        ),
      ],
    );
  }
}
