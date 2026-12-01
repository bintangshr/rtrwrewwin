import 'package:flutter_test/flutter_test.dart';
import 'package:rewwin/features/letters/domain/letter_models.dart';
import 'package:rewwin/features/letters/domain/letter_progress.dart';

Letter _letter(String status, List<String> actions, {String? flow}) =>
    Letter.fromJson({
      'id': 'l1',
      'code': 'SRT-001',
      'template': {'id': 't1', 'name': 'Surat Domisili', 'flow': ?flow},
      'status': status,
      'events': [
        for (var i = 0; i < actions.length; i++)
          {'action': actions[i], 'at': '2026-10-1${i}T08:00:00.000Z'},
      ],
      'createdAt': '2026-10-10T08:00:00.000Z',
      'finalizedAt': status == 'SIGNED' ? '2026-10-13T08:00:00.000Z' : null,
    });

List<(LetterStepKind, LetterStepState)> _steps(Letter l) => [
  for (final s in LetterProgress.of(l).steps) (s.kind, s.state),
];

void main() {
  test('menunggu RT: diajukan selesai, RT sedang diproses', () {
    expect(_steps(_letter('WAIT_RT', ['SUBMIT'])), [
      (LetterStepKind.submitted, LetterStepState.done),
      (LetterStepKind.rt, LetterStepState.current),
      (LetterStepKind.rw, LetterStepState.upcoming),
      (LetterStepKind.done, LetterStepState.upcoming),
    ]);
  });

  test('menunggu RW setelah TTD RT', () {
    final p = LetterProgress.of(_letter('WAIT_RW', ['SUBMIT', 'SIGN_RT']));
    expect(p.steps.map((s) => s.state), [
      LetterStepState.done,
      LetterStepState.done,
      LetterStepState.current,
      LetterStepState.upcoming,
    ]);
    expect(p.steps[1].at, isNotNull);
    expect(p.completed, 2);
  });

  test('menunggu RW tanpa TTD RT ditebak sebagai alur RW saja', () {
    final p = LetterProgress.of(_letter('WAIT_RW', ['SUBMIT']));
    expect(p.flow, LetterFlow.rwOnly);
    expect(p.steps.map((s) => s.kind), [
      LetterStepKind.submitted,
      LetterStepKind.rw,
      LetterStepKind.done,
    ]);
  });

  test('flow dari API dipakai bila tersedia', () {
    final p = LetterProgress.of(
      _letter('WAIT_RT', ['SUBMIT'], flow: 'RT_ONLY'),
    );
    expect(p.needsRw, isFalse);
    expect(p.steps.map((s) => s.kind), isNot(contains(LetterStepKind.rw)));
  });

  test('selesai: semua langkah selesai, tidak ada langkah aktif', () {
    final p = LetterProgress.of(
      _letter('SIGNED', ['SUBMIT', 'SIGN_RT', 'SIGN_RW']),
    );
    expect(p.active, isNull);
    expect(p.steps.every((s) => s.state == LetterStepState.done), isTrue);
    expect(p.steps.last.at, isNotNull);
  });

  test('perlu diperbaiki menandai langkah pengajuan', () {
    expect(_steps(_letter('REVISION_CITIZEN', ['SUBMIT', 'REVISE'])).first, (
      LetterStepKind.submitted,
      LetterStepState.attention,
    ));
  });

  test('ditolak RW setelah RT menandatangani', () {
    final steps = _steps(_letter('REJECTED', ['SUBMIT', 'SIGN_RT', 'REJECT']));
    expect(steps[2], (LetterStepKind.rw, LetterStepState.failed));
    expect(steps[1], (LetterStepKind.rt, LetterStepState.done));
  });

  test('ditolak RT sebelum ada tanda tangan', () {
    final steps = _steps(_letter('REJECTED', ['SUBMIT', 'REJECT']));
    expect(steps[1], (LetterStepKind.rt, LetterStepState.failed));
    expect(steps[2].$2, LetterStepState.upcoming);
  });
}
