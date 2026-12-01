import 'package:flutter/material.dart';

import '../../../../core/widgets/status_tracker.dart';
import '../../domain/complaint_models.dart';

TrackTone complaintTone(ComplaintStatus status) => switch (status) {
  ComplaintStatus.submitted || ComplaintStatus.inProgress => TrackTone.progress,
  ComplaintStatus.done => TrackTone.success,
  ComplaintStatus.rejected => TrackTone.failed,
};

String complaintHeadline(Complaint c) => switch (c.status) {
  ComplaintStatus.submitted => 'Menunggu ditanggapi RT',
  ComplaintStatus.inProgress => 'Sedang ditangani RT',
  ComplaintStatus.done => 'Pengaduan selesai',
  ComplaintStatus.rejected => 'Pengaduan ditolak',
};

DateTime? complaintUpdatedAt(Complaint c) =>
    c.events.lastOrNull?.at ?? c.createdAt;

DateTime? _at(Complaint c, String action) =>
    c.events.reversed.where((e) => e.action == action).firstOrNull?.at;

/// Catatan terakhir dari pengurus (selain saat warga mengirim).
String? complaintLatestNote(Complaint c) => c.events.reversed
    .where((e) => e.action != 'SUBMIT' && e.note != null)
    .firstOrNull
    ?.note;

/// Terkirim → Ditangani RT → Selesai. RT bisa langsung menyelesaikan atau
/// menolak dari "Terkirim", jadi langkah tengah bisa tanpa waktu.
List<TrackStep> complaintSteps(
  Complaint c, {
  String waitingCaption = 'Menunggu RT',
}) {
  final submittedAt = _at(c, 'SUBMIT') ?? c.createdAt;
  final processAt = _at(c, 'PROCESS');
  final submitted = TrackStep(
    label: 'Terkirim',
    icon: Icons.send_rounded,
    state: TrackState.done,
    at: submittedAt,
  );
  TrackStep handle(TrackState state, DateTime? at) => TrackStep(
    label: state == TrackState.failed ? 'Ditolak RT' : 'Ditangani RT',
    icon: Icons.engineering_rounded,
    state: state,
    at: at,
    pendingCaption: waitingCaption,
  );
  TrackStep finish(TrackState state, DateTime? at) => TrackStep(
    label: state == TrackState.failed ? 'Ditolak' : 'Selesai',
    icon: Icons.task_alt_rounded,
    state: state,
    at: at,
    pendingCaption: 'Sedang dikerjakan',
  );
  return switch (c.status) {
    ComplaintStatus.submitted => [
      submitted,
      handle(TrackState.current, null),
      finish(TrackState.upcoming, null),
    ],
    ComplaintStatus.inProgress => [
      submitted,
      handle(TrackState.done, processAt),
      finish(TrackState.current, null),
    ],
    ComplaintStatus.done => [
      submitted,
      handle(TrackState.done, processAt),
      finish(TrackState.done, _at(c, 'RESOLVE')),
    ],
    ComplaintStatus.rejected when processAt == null => [
      submitted,
      handle(TrackState.failed, _at(c, 'REJECT')),
      finish(TrackState.upcoming, null),
    ],
    ComplaintStatus.rejected => [
      submitted,
      handle(TrackState.done, processAt),
      finish(TrackState.failed, _at(c, 'REJECT')),
    ],
  };
}

String _body(Complaint c) {
  final note = complaintLatestNote(c);
  return switch (c.status) {
    ComplaintStatus.submitted =>
      'Pengaduan Anda sudah diterima. Pengurus RT akan meninjau dan '
          'menindaklanjutinya.',
    ComplaintStatus.inProgress =>
      note == null
          ? 'Pengurus RT sedang menindaklanjuti pengaduan Anda.'
          : 'Tanggapan pengurus: $note',
    ComplaintStatus.done =>
      note == null
          ? 'Pengurus RT menandai pengaduan ini sudah ditangani.'
          : 'Tanggapan pengurus: $note',
    ComplaintStatus.rejected =>
      '${note == null ? '' : 'Alasan: $note. '}'
          'Anda bisa membuat pengaduan baru bila masalah masih terjadi.',
  };
}

String? _next(ComplaintStatus status) => switch (status) {
  ComplaintStatus.submitted => 'Berikutnya: pengurus RT menindaklanjuti',
  ComplaintStatus.inProgress =>
    'Berikutnya: pengurus menandai selesai setelah ditangani',
  _ => null,
};

/// Kartu status di atas detail pengaduan.
class ComplaintStatusCard extends StatelessWidget {
  const ComplaintStatusCard({super.key, required this.complaint, this.action});

  final Complaint complaint;
  final Widget? action;

  @override
  Widget build(BuildContext context) => StatusTrackerCard(
    tone: complaintTone(complaint.status),
    headline: complaintHeadline(complaint),
    body: _body(complaint),
    updatedAt: complaintUpdatedAt(complaint),
    steps: complaintSteps(complaint),
    next: _next(complaint.status),
    action: action,
  );
}
