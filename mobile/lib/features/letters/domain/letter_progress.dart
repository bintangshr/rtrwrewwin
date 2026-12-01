import 'letter_models.dart';

/// Alur tanda tangan template (`template.flow` di API).
enum LetterFlow {
  rtRw,
  rtOnly,
  rwOnly;

  static LetterFlow? parse(String? value) => switch (value) {
    'RT_RW' => rtRw,
    'RT_ONLY' => rtOnly,
    'RW_ONLY' => rwOnly,
    _ => null,
  };
}

enum LetterStepKind { submitted, rt, rw, done }

enum LetterStepState { done, current, upcoming, attention, failed }

class LetterStep {
  const LetterStep({required this.kind, required this.state, this.at});

  final LetterStepKind kind;
  final LetterStepState state;
  final DateTime? at;
}

/// Pelacak status ala pesanan: langkah yang sudah, sedang, dan akan dilalui.
class LetterProgress {
  const LetterProgress._(this.flow, this.steps);

  final LetterFlow flow;
  final List<LetterStep> steps;

  int get completed =>
      steps.where((s) => s.state == LetterStepState.done).length;

  /// Langkah yang sedang aktif / bermasalah; null bila surat selesai.
  LetterStep? get active => steps
      .where(
        (s) =>
            s.state == LetterStepState.current ||
            s.state == LetterStepState.attention ||
            s.state == LetterStepState.failed,
      )
      .firstOrNull;

  bool get needsRw => flow != LetterFlow.rtOnly;

  factory LetterProgress.of(Letter letter) {
    final flow = letter.flow ?? _inferFlow(letter);
    final status = letter.status;
    final submittedAt =
        _last(letter, const {'RESUBMIT', 'SUBMIT'}) ?? letter.createdAt;
    final rtAt = _last(letter, const {'SIGN_RT'});
    final rwAt = _last(letter, const {'SIGN_RW'});

    final kinds = [
      LetterStepKind.submitted,
      if (flow != LetterFlow.rwOnly) LetterStepKind.rt,
      if (flow != LetterFlow.rtOnly) LetterStepKind.rw,
      LetterStepKind.done,
    ];

    final current = switch (status) {
      LetterStatus.waitRt => LetterStepKind.rt,
      LetterStatus.waitRw => LetterStepKind.rw,
      LetterStatus.revision => LetterStepKind.submitted,
      LetterStatus.signed => null,
      LetterStatus.rejected => _rejectedAt(letter, flow),
    };
    final currentIndex = current == null
        ? kinds.length
        : kinds.indexOf(current).clamp(0, kinds.length - 1);

    final steps = <LetterStep>[
      for (var i = 0; i < kinds.length; i++)
        LetterStep(
          kind: kinds[i],
          state: i < currentIndex
              ? LetterStepState.done
              : i > currentIndex
              ? LetterStepState.upcoming
              : switch (status) {
                  LetterStatus.revision => LetterStepState.attention,
                  LetterStatus.rejected => LetterStepState.failed,
                  _ => LetterStepState.current,
                },
          at: i <= currentIndex
              ? switch (kinds[i]) {
                  LetterStepKind.submitted => submittedAt,
                  LetterStepKind.rt => i < currentIndex ? rtAt : null,
                  LetterStepKind.rw => i < currentIndex ? rwAt : null,
                  LetterStepKind.done => letter.finalizedAt,
                }
              : null,
        ),
    ];
    return LetterProgress._(flow, steps);
  }

  /// API warga belum mengirim `template.flow`; tebak dari riwayat tanda tangan.
  static LetterFlow _inferFlow(Letter letter) {
    final signedRt = letter.events.any((e) => e.action == 'SIGN_RT');
    final signedRw = letter.events.any((e) => e.action == 'SIGN_RW');
    if (letter.status == LetterStatus.signed) {
      if (signedRt && !signedRw) return LetterFlow.rtOnly;
      if (signedRw && !signedRt) return LetterFlow.rwOnly;
      return LetterFlow.rtRw;
    }
    if (letter.status == LetterStatus.waitRw && !signedRt) {
      return LetterFlow.rwOnly;
    }
    return LetterFlow.rtRw;
  }

  /// Ditolak RW bila RT sudah menandatangani sejak pengajuan terakhir.
  static LetterStepKind _rejectedAt(Letter letter, LetterFlow flow) {
    if (flow == LetterFlow.rwOnly) return LetterStepKind.rw;
    if (flow == LetterFlow.rtOnly) return LetterStepKind.rt;
    var signedRt = false;
    for (final e in letter.events) {
      if (e.action == 'SUBMIT' || e.action == 'RESUBMIT') signedRt = false;
      if (e.action == 'SIGN_RT') signedRt = true;
      if (e.action == 'REVISE') signedRt = false;
    }
    return signedRt ? LetterStepKind.rw : LetterStepKind.rt;
  }

  static DateTime? _last(Letter letter, Set<String> actions) => letter
      .events
      .reversed
      .where((e) => actions.contains(e.action))
      .firstOrNull
      ?.at;
}
