import 'package:flutter/material.dart';

import '../../../../core/widgets/status_tracker.dart';
import '../../domain/letter_models.dart';
import '../../domain/letter_progress.dart';

TrackTone letterTone(LetterStatus status) => switch (status) {
  LetterStatus.waitRt || LetterStatus.waitRw => TrackTone.progress,
  LetterStatus.revision => TrackTone.attention,
  LetterStatus.signed => TrackTone.success,
  LetterStatus.rejected => TrackTone.failed,
};

/// Judul singkat status dari sudut pandang warga.
String letterHeadline(Letter letter) => switch (letter.status) {
  LetterStatus.waitRt => 'Dicek pengurus RT',
  LetterStatus.waitRw => 'Menunggu tanda tangan RW',
  LetterStatus.revision => 'Perlu Anda perbaiki',
  LetterStatus.signed => 'Surat sudah jadi',
  LetterStatus.rejected => 'Pengajuan ditolak',
};

DateTime? letterUpdatedAt(Letter letter) =>
    letter.events.lastOrNull?.at ?? letter.createdAt;

List<TrackState> letterTrackStates(Letter letter) => [
  for (final s in LetterProgress.of(letter).steps) _state(s.state),
];

TrackState _state(LetterStepState s) => TrackState.values.byName(s.name);

String _body(Letter letter, LetterProgress progress) => switch (letter.status) {
  LetterStatus.waitRt =>
    progress.needsRw
        ? 'Pengurus RT sedang mengecek kesesuaian data dan lampiran Anda. '
              'Jika sesuai, surat diteruskan ke RW.'
        : 'Pengurus RT sedang mengecek data Anda. Jika sesuai, surat langsung '
              'ditandatangani RT.',
  LetterStatus.waitRw =>
    progress.flow == LetterFlow.rwOnly
        ? 'Pengurus RW sedang mengecek data Anda. Jika sesuai, surat '
              'langsung ditandatangani.'
        : 'Sudah disetujui RT. Pengurus RW akan menandatangani surat Anda.',
  LetterStatus.revision =>
    'Catatan pengurus: ${letter.note ?? 'Periksa kembali isian Anda.'}',
  LetterStatus.signed =>
    '${letter.number == null ? '' : 'Nomor ${letter.number}. '}'
        'Keaslian surat bisa dicek lewat kode QR pada dokumen.',
  LetterStatus.rejected =>
    '${letter.note == null ? '' : 'Alasan: ${letter.note}. '}'
        'Anda bisa mengajukan surat baru dengan data yang benar.',
};

String? _next(Letter letter, LetterProgress progress) =>
    switch (letter.status) {
      LetterStatus.waitRt =>
        progress.needsRw
            ? 'Berikutnya: diteruskan ke RW untuk ditandatangani'
            : 'Berikutnya: surat jadi dan dikirim ke Anda',
      LetterStatus.waitRw => 'Berikutnya: surat jadi dan dikirim ke Anda',
      LetterStatus.revision =>
        'Setelah diperbaiki, surat dicek ulang oleh '
            '${progress.flow == LetterFlow.rwOnly ? 'RW' : 'RT'}',
      _ => null,
    };

/// Langkah surat untuk stepper. [waitingCaption] menggantikan keterangan langkah
/// yang menunggu warga; [turnCaption] untuk langkah aktif (mis. di sisi pengurus).
List<TrackStep> letterTrackSteps(
  Letter letter, {
  String waitingCaption = 'Menunggu Anda',
  String? turnCaption,
}) {
  final progress = LetterProgress.of(letter);
  return [
    for (final s in progress.steps)
      _step(s, progress.flow, waitingCaption, turnCaption),
  ];
}

/// RT mengecek lalu meneruskan ke RW; hanya di alur "RT saja" RT yang menandatangani.
TrackStep _step(
  LetterStep step,
  LetterFlow flow,
  String waitingCaption,
  String? turnCaption,
) {
  final rtSigns = flow == LetterFlow.rtOnly;
  return TrackStep(
    state: _state(step.state),
    at: step.at,
    label: switch (step.kind) {
      LetterStepKind.submitted =>
        step.state == LetterStepState.attention ? 'Perbaiki' : 'Diajukan',
      LetterStepKind.rt => rtSigns ? 'TTD RT' : 'Dicek RT',
      LetterStepKind.rw => 'TTD RW',
      LetterStepKind.done => 'Surat jadi',
    },
    icon: switch (step.kind) {
      LetterStepKind.submitted => Icons.send_rounded,
      LetterStepKind.rt =>
        rtSigns ? Icons.draw_rounded : Icons.fact_check_rounded,
      LetterStepKind.rw => Icons.draw_rounded,
      LetterStepKind.done => Icons.description_rounded,
    },
    pendingCaption: step.state == LetterStepState.attention
        ? waitingCaption
        : turnCaption ??
              (step.kind == LetterStepKind.rt && !rtSigns
                  ? 'Sedang dicek'
                  : 'Sedang diproses'),
  );
}

/// Kartu status di atas detail surat.
class LetterStatusCard extends StatelessWidget {
  const LetterStatusCard({super.key, required this.letter, this.action});

  final Letter letter;
  final Widget? action;

  @override
  Widget build(BuildContext context) {
    final progress = LetterProgress.of(letter);
    return StatusTrackerCard(
      tone: letterTone(letter.status),
      headline: letterHeadline(letter),
      body: _body(letter, progress),
      updatedAt: letterUpdatedAt(letter),
      steps: letterTrackSteps(letter),
      next: _next(letter, progress),
      action: action,
    );
  }
}
