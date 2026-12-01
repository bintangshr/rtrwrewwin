import 'package:flutter/material.dart';

import '../../../../core/theme/app_colors.dart';
import '../../../../core/widgets/status_tracker.dart';
import '../../../complaints/domain/complaint_models.dart';
import '../../../complaints/presentation/widgets/complaint_tracker.dart';
import '../../../letters/domain/letter_models.dart';
import '../../../letters/domain/letter_progress.dart';
import '../../../letters/presentation/widgets/letter_tracker.dart';
import '../../domain/staff_models.dart';

/// Menunggu tindakan pengurus yang sedang masuk.
const _yourTurn = TrackTone(
  AppColors.warning,
  AppColors.warningSoft,
  Icons.pending_actions_rounded,
);

const _withCitizen = TrackTone(
  AppColors.navy,
  AppColors.blueSoft,
  Icons.edit_note_rounded,
);

String? _lastNote(List<StaffEvent> events, Set<String> actions) => events
    .lastWhere(
      (e) => actions.contains(e.action),
      orElse: () => const StaffEvent(action: ''),
    )
    .note;

/// Catatan riwayat + nama pelaku, mis. "Data kurang lengkap\noleh Budi".
String? eventNote(String? note, String? actor) {
  final parts = [?note, if (actor != null) 'oleh $actor'];
  return parts.isEmpty ? null : parts.join('\n');
}

// ───────────── Surat ─────────────

TrackTone staffLetterTone(StaffLetter l) => l.needsAction
    ? _yourTurn
    : switch (l.letter.status) {
        LetterStatus.revision => _withCitizen,
        final s => letterTone(s),
      };

String staffLetterHeadline(StaffLetter l, StaffRole role) {
  final status = l.letter.status;
  if (l.needsAction) {
    return role == StaffRole.rt && l.flow != LetterFlow.rtOnly
        ? 'Perlu Anda cek'
        : 'Menunggu tanda tangan Anda';
  }
  return switch (status) {
    LetterStatus.waitRt => 'Di tahap RT',
    LetterStatus.waitRw => 'Menunggu tanda tangan RW',
    LetterStatus.revision => 'Dikembalikan ke warga',
    LetterStatus.signed => 'Surat selesai',
    LetterStatus.rejected => 'Ditolak',
  };
}

String staffLetterBody(StaffLetter l, StaffRole role) {
  final letter = l.letter;
  if (l.needsAction) {
    if (role == StaffRole.rt) {
      return l.flow == LetterFlow.rtOnly
          ? 'Cek data dan lampiran pemohon. Jika sesuai, tanda tangani: '
                'surat langsung jadi dan dikirim ke warga.'
          : 'Cek data dan lampiran pemohon. Jika sesuai, setujui: tanda '
                'tangan Anda dibubuhkan sebagai TTD RT dan surat diteruskan ke RW.';
    }
    return l.flow == LetterFlow.rwOnly
        ? 'Cek data pemohon. Jika sesuai, tanda tangani: nomor surat dibuat '
              'otomatis dan surat dikirim ke warga.'
        : 'Sudah disetujui RT. Tanda tangani: nomor surat dibuat otomatis '
              'dan surat dikirim ke warga.';
  }
  return switch (letter.status) {
    LetterStatus.waitRt => 'Menunggu pengurus RT mengecek pengajuan ini.',
    LetterStatus.waitRw =>
      role == StaffRole.rt
          ? 'Sudah disetujui RT. Menunggu tanda tangan RW.'
          : 'Menunggu tanda tangan RW.',
    LetterStatus.revision =>
      'Menunggu warga memperbaiki. Catatan: '
          '${_lastNote(l.events, {'REVISE'}) ?? '-'}',
    LetterStatus.signed =>
      'Nomor ${letter.number ?? '-'}. Dokumen final sudah tersedia untuk warga.',
    LetterStatus.rejected =>
      'Alasan: ${_lastNote(l.events, {'REJECT'}) ?? '-'}',
  };
}

List<TrackStep> staffLetterSteps(StaffLetter l) => letterTrackSteps(
  l.letter,
  waitingCaption: 'Menunggu warga',
  turnCaption: l.needsAction ? 'Menunggu Anda' : null,
);

String staffLetterTimelineTitle(StaffEvent e, LetterFlow flow) =>
    switch (e.action) {
      'SUBMIT' => 'Diajukan warga',
      'RESUBMIT' => 'Diajukan ulang warga',
      'SIGN_RT' =>
        flow == LetterFlow.rtOnly ? 'Ditandatangani RT' : 'Disetujui RT',
      'CHECK_RW' => 'Diperiksa RW',
      'SIGN_RW' => 'Ditandatangani RW',
      'REVISE' => 'Dikembalikan untuk diperbaiki',
      'REJECT' => 'Ditolak',
      _ => e.action,
    };

// ───────────── Pengaduan ─────────────

TrackTone staffComplaintTone(StaffComplaint c) =>
    c.canAct && c.complaint.status == ComplaintStatus.submitted
    ? _yourTurn
    : complaintTone(c.complaint.status);

String staffComplaintHeadline(StaffComplaint c) => switch (c.complaint.status) {
  ComplaintStatus.submitted =>
    c.canAct ? 'Pengaduan baru, perlu ditanggapi' : 'Menunggu ditanggapi RT',
  ComplaintStatus.inProgress =>
    c.canAct ? 'Sedang Anda tangani' : 'Sedang ditangani RT',
  ComplaintStatus.done => 'Selesai',
  ComplaintStatus.rejected => 'Ditolak',
};

String staffComplaintBody(StaffComplaint c) {
  final note = complaintLatestNote(c.complaint);
  return switch (c.complaint.status) {
    ComplaintStatus.submitted when c.canAct =>
      'Tinjau laporan warga. Tandai diproses agar warga tahu pengaduannya '
          'ditindaklanjuti, atau langsung selesaikan bila sudah beres.',
    ComplaintStatus.inProgress when c.canAct =>
      'Setelah masalah beres, tandai selesai dengan catatan dan foto bukti.',
    ComplaintStatus.submitted || ComplaintStatus.inProgress =>
      'Ditangani pengurus RT ${c.rtCode ?? ''}. Admin RW hanya dapat melihat.',
    ComplaintStatus.done => 'Catatan penyelesaian: ${note ?? '-'}',
    ComplaintStatus.rejected => 'Alasan: ${note ?? '-'}',
  };
}

List<TrackStep> staffComplaintSteps(StaffComplaint c) => complaintSteps(
  c.complaint,
  waitingCaption: c.canAct ? 'Menunggu Anda' : 'Menunggu RT',
);
