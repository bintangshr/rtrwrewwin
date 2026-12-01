import 'package:flutter_test/flutter_test.dart';
import 'package:rewwin/core/widgets/status_tracker.dart';
import 'package:rewwin/features/complaints/domain/complaint_models.dart';
import 'package:rewwin/features/complaints/presentation/widgets/complaint_tracker.dart';

Complaint _complaint(String status, List<(String, String?)> events) =>
    Complaint.fromJson({
      'id': 'c1',
      'code': 'ADU-0001',
      'categoryLabel': 'Kebersihan',
      'title': 'Sampah menumpuk',
      'description': 'Belum diangkut 3 hari',
      'status': status,
      'createdAt': '2026-10-01T01:00:00Z',
      'events': [
        for (final (i, (action, note)) in events.indexed)
          {
            'action': action,
            'note': note,
            'photos': <String>[],
            'at': '2026-10-0${i + 1}T02:00:00Z',
          },
      ],
    });

List<TrackState> _states(Complaint c) => [
  for (final s in complaintSteps(c)) s.state,
];

void main() {
  test('baru dikirim: menunggu RT', () {
    final c = _complaint('NEW', [('SUBMIT', null)]);
    expect(_states(c), [
      TrackState.done,
      TrackState.current,
      TrackState.upcoming,
    ]);
    expect(complaintHeadline(c), 'Menunggu ditanggapi RT');
  });

  test('diproses: langkah RT selesai dengan waktu PROCESS', () {
    final c = _complaint('IN_PROGRESS', [
      ('SUBMIT', null),
      ('PROCESS', 'Petugas dijadwalkan besok'),
    ]);
    final steps = complaintSteps(c);
    expect(_states(c), [TrackState.done, TrackState.done, TrackState.current]);
    expect(steps[1].at, DateTime.utc(2026, 10, 2, 2));
    expect(complaintLatestNote(c), 'Petugas dijadwalkan besok');
  });

  test('selesai langsung dari baru: semua langkah selesai', () {
    final c = _complaint('DONE', [('SUBMIT', null), ('RESOLVE', 'Sudah')]);
    final steps = complaintSteps(c);
    expect(_states(c), everyElement(TrackState.done));
    expect(steps[1].at, isNull);
    expect(steps[2].at, DateTime.utc(2026, 10, 2, 2));
  });

  test('ditolak dari baru: gagal di langkah RT', () {
    final c = _complaint('REJECTED', [
      ('SUBMIT', null),
      ('REJECT', 'Duplikat'),
    ]);
    final steps = complaintSteps(c);
    expect(_states(c), [
      TrackState.done,
      TrackState.failed,
      TrackState.upcoming,
    ]);
    expect(steps[1].label, 'Ditolak RT');
  });

  test('ditolak setelah diproses: gagal di langkah akhir', () {
    final c = _complaint('REJECTED', [
      ('SUBMIT', null),
      ('PROCESS', null),
      ('REJECT', 'Di luar wewenang RT'),
    ]);
    expect(_states(c), [TrackState.done, TrackState.done, TrackState.failed]);
    expect(complaintLatestNote(c), 'Di luar wewenang RT');
  });
}
