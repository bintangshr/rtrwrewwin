import 'package:flutter/material.dart';

import '../format/formatters.dart';
import '../theme/app_colors.dart';

/// Pelacak status ala pesanan (surat, pengaduan): kartu status + langkah.

enum TrackState { done, current, upcoming, attention, failed }

class TrackStep {
  const TrackStep({
    required this.label,
    required this.icon,
    required this.state,
    this.at,
    this.pendingCaption = 'Sedang diproses',
  });

  final String label;

  /// Ikon saat langkah belum selesai; selesai/ditolak/perlu tindakan memakai ikon status.
  final IconData icon;
  final TrackState state;
  final DateTime? at;

  /// Keterangan di bawah langkah yang sedang berjalan atau menunggu tindakan.
  final String pendingCaption;
}

class TrackTone {
  const TrackTone(this.fg, this.bg, this.icon);

  final Color fg;
  final Color bg;
  final IconData icon;

  static const progress = TrackTone(
    AppColors.navy,
    AppColors.blueSoft,
    Icons.hourglass_top_rounded,
  );
  static const attention = TrackTone(
    AppColors.warning,
    AppColors.warningSoft,
    Icons.edit_note_rounded,
  );
  static const success = TrackTone(
    AppColors.success,
    AppColors.successSoft,
    Icons.task_alt_rounded,
  );
  static const failed = TrackTone(
    AppColors.error,
    AppColors.errorSoft,
    Icons.block_rounded,
  );
}

Color trackColor(TrackState state) => switch (state) {
  TrackState.done => AppColors.success,
  TrackState.current => AppColors.navy,
  TrackState.attention => AppColors.warning,
  TrackState.failed => AppColors.error,
  TrackState.upcoming => AppColors.outline,
};

String _stateLabel(TrackState state) => switch (state) {
  TrackState.done => 'selesai',
  TrackState.current => 'sedang diproses',
  TrackState.upcoming => 'belum',
  TrackState.attention => 'perlu tindakan Anda',
  TrackState.failed => 'ditolak',
};

/// Kartu di atas halaman detail: apa yang terjadi, langkahnya, dan aksi utama.
class StatusTrackerCard extends StatelessWidget {
  const StatusTrackerCard({
    super.key,
    required this.tone,
    required this.headline,
    required this.body,
    required this.updatedAt,
    required this.steps,
    this.next,
    this.action,
  });

  final TrackTone tone;
  final String headline;
  final String body;
  final DateTime? updatedAt;
  final List<TrackStep> steps;
  final String? next;
  final Widget? action;

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    return DecoratedBox(
      decoration: BoxDecoration(
        color: Colors.white,
        borderRadius: BorderRadius.circular(AppColors.radiusCard),
        border: Border.all(color: AppColors.outline.withValues(alpha: 0.65)),
        boxShadow: AppColors.cardShadow,
      ),
      child: ClipRRect(
        borderRadius: BorderRadius.circular(AppColors.radiusCard),
        child: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          Container(
            color: tone.bg,
            padding: const EdgeInsets.fromLTRB(18, 18, 18, 16),
            child: Row(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Container(
                  width: 44,
                  height: 44,
                  decoration: const BoxDecoration(
                    color: Colors.white,
                    shape: BoxShape.circle,
                  ),
                  child: Icon(tone.icon, color: tone.fg),
                ),
                const SizedBox(width: 14),
                Expanded(
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Text(
                        'Diperbarui ${formatRelative(updatedAt).toLowerCase()}',
                        style: theme.textTheme.labelMedium?.copyWith(
                          color: tone.fg,
                        ),
                      ),
                      const SizedBox(height: 2),
                      Semantics(
                        liveRegion: true,
                        child: Text(
                          headline,
                          style: theme.textTheme.titleLarge?.copyWith(
                            color: tone.fg,
                          ),
                        ),
                      ),
                      const SizedBox(height: 6),
                      Text(body, style: theme.textTheme.bodyMedium),
                    ],
                  ),
                ),
              ],
            ),
          ),
          Padding(
            padding: const EdgeInsets.fromLTRB(8, 18, 8, 4),
            child: StatusStepper(steps: steps),
          ),
          if (next != null)
            Padding(
              padding: const EdgeInsets.fromLTRB(18, 8, 18, 0),
              child: Row(
                children: [
                  const Icon(
                    Icons.arrow_forward_rounded,
                    size: 16,
                    color: AppColors.muted,
                  ),
                  const SizedBox(width: 6),
                  Expanded(
                    child: Text(
                      next!,
                      style: theme.textTheme.bodyMedium?.copyWith(
                        color: AppColors.muted,
                      ),
                    ),
                  ),
                ],
              ),
            ),
          if (action != null)
            Padding(
              padding: const EdgeInsets.fromLTRB(18, 14, 18, 0),
              child: action,
            ),
          const SizedBox(height: 18),
        ],
        ),
      ),
    );
  }
}

/// Langkah horizontal status surat / pengaduan.
class StatusStepper extends StatelessWidget {
  const StatusStepper({super.key, required this.steps});

  final List<TrackStep> steps;

  @override
  Widget build(BuildContext context) {
    final activeIndex = steps.indexWhere(
      (s) => s.state != TrackState.done && s.state != TrackState.upcoming,
    );
    final summary = activeIndex < 0
        ? 'Semua ${steps.length} langkah selesai'
        : 'Langkah ${activeIndex + 1} dari ${steps.length}: '
              '${steps[activeIndex].label}, '
              '${_stateLabel(steps[activeIndex].state)}';
    return Semantics(
      label: summary,
      excludeSemantics: true,
      child: Row(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          for (var i = 0; i < steps.length; i++)
            Expanded(
              child: _StepColumn(
                step: steps[i],
                left: i == 0 ? null : steps[i].state != TrackState.upcoming,
                right: i == steps.length - 1
                    ? null
                    : steps[i + 1].state != TrackState.upcoming,
              ),
            ),
        ],
      ),
    );
  }
}

class _StepColumn extends StatelessWidget {
  const _StepColumn({required this.step, this.left, this.right});

  final TrackStep step;

  /// Garis penghubung: null = tidak ada, true = sudah dilalui.
  final bool? left;
  final bool? right;

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    final color = trackColor(step.state);
    final upcoming = step.state == TrackState.upcoming;
    return Column(
      children: [
        SizedBox(
          height: 40,
          child: Row(
            children: [
              Expanded(child: _line(left)),
              _Dot(step: step, color: color),
              Expanded(child: _line(right)),
            ],
          ),
        ),
        const SizedBox(height: 6),
        Text(
          step.label,
          textAlign: TextAlign.center,
          maxLines: 2,
          overflow: TextOverflow.ellipsis,
          style: theme.textTheme.labelLarge?.copyWith(
            fontSize: 11,
            height: 1.2,
            color: upcoming ? AppColors.muted : AppColors.ink,
            fontWeight: upcoming ? FontWeight.w500 : FontWeight.w700,
          ),
        ),
        const SizedBox(height: 2),
        Text(
          step.at != null
              ? formatShortDateTime(step.at)
              : switch (step.state) {
                  TrackState.current ||
                  TrackState.attention => step.pendingCaption,
                  TrackState.failed => 'Ditolak',
                  _ => '',
                },
          textAlign: TextAlign.center,
          maxLines: 2,
          style: theme.textTheme.labelMedium?.copyWith(
            color: step.at == null && !upcoming ? color : AppColors.muted,
            fontWeight: FontWeight.w500,
          ),
        ),
      ],
    );
  }

  Widget _line(bool? reached) => Container(
    height: 3,
    margin: const EdgeInsets.symmetric(horizontal: 4),
    decoration: BoxDecoration(
      color: reached == null
          ? Colors.transparent
          : reached
          ? AppColors.success
          : AppColors.outline,
      borderRadius: BorderRadius.circular(2),
    ),
  );
}

class _Dot extends StatelessWidget {
  const _Dot({required this.step, required this.color});

  final TrackStep step;
  final Color color;

  @override
  Widget build(BuildContext context) {
    final upcoming = step.state == TrackState.upcoming;
    final icon = switch (step.state) {
      TrackState.done => Icons.check_rounded,
      TrackState.failed => Icons.close_rounded,
      TrackState.attention => Icons.priority_high_rounded,
      _ => step.icon,
    };
    final dot = Container(
      width: 32,
      height: 32,
      decoration: BoxDecoration(
        color: upcoming ? Colors.white : color,
        shape: BoxShape.circle,
        border: upcoming
            ? Border.all(color: AppColors.outline, width: 2)
            : null,
      ),
      child: Icon(
        icon,
        size: 17,
        color: upcoming ? AppColors.muted : Colors.white,
      ),
    );
    // MOTION 1: cincin statis pada langkah aktif (tanpa pulse loop).
    if (step.state != TrackState.current) return dot;
    return SizedBox(
      width: 40,
      height: 40,
      child: Stack(
        alignment: Alignment.center,
        children: [
          Container(
            width: 40,
            height: 40,
            decoration: BoxDecoration(
              shape: BoxShape.circle,
              border: Border.all(color: color.withValues(alpha: 0.35), width: 2),
            ),
          ),
          dot,
        ],
      ),
    );
  }
}

/// Bilah progres ringkas untuk kartu di daftar.
class StatusProgressBar extends StatelessWidget {
  const StatusProgressBar({super.key, required this.states});

  final List<TrackState> states;

  @override
  Widget build(BuildContext context) {
    return ExcludeSemantics(
      child: Row(
        children: [
          for (var i = 0; i < states.length; i++) ...[
            if (i > 0) const SizedBox(width: 4),
            Expanded(
              child: Container(
                height: 4,
                decoration: BoxDecoration(
                  color: trackColor(states[i]),
                  borderRadius: BorderRadius.circular(2),
                ),
              ),
            ),
          ],
        ],
      ),
    );
  }
}

/// Kartu daftar: ikon status, judul, kode, bilah progres, status & waktu.
class StatusListCard extends StatelessWidget {
  const StatusListCard({
    super.key,
    required this.tone,
    required this.title,
    required this.meta,
    required this.states,
    required this.headline,
    required this.updatedAt,
    required this.onTap,
    this.note,
    this.hint,
    this.compact = false,
  });

  final TrackTone tone;
  final String title;
  final String meta;
  final List<TrackState> states;
  final String headline;
  final DateTime? updatedAt;
  final VoidCallback onTap;
  final String? note;
  final String? hint;
  /// Arsip / status akhir: baris lebih rapat, tanpa bilah progres penuh.
  final bool compact;

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    if (compact) {
      return Padding(
        padding: const EdgeInsets.only(bottom: 10),
        child: DecoratedBox(
          decoration: BoxDecoration(
            color: Colors.white,
            borderRadius: BorderRadius.circular(AppColors.radiusCard),
            border: Border.all(
              color: AppColors.outline.withValues(alpha: 0.55),
            ),
            boxShadow: AppColors.cardShadow,
          ),
          child: Material(
            color: Colors.transparent,
            child: InkWell(
              borderRadius: BorderRadius.circular(AppColors.radiusCard),
              onTap: onTap,
              child: Padding(
                padding: const EdgeInsets.symmetric(
                  horizontal: 14,
                  vertical: 12,
                ),
                child: Row(
                  children: [
                    Container(
                      width: 40,
                      height: 40,
                      decoration: BoxDecoration(
                        color: tone.bg,
                        borderRadius: BorderRadius.circular(AppColors.radiusWell),
                      ),
                      child: Icon(tone.icon, color: tone.fg, size: 20),
                    ),
                    const SizedBox(width: 12),
                    Expanded(
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          Text(
                            title,
                            style: theme.textTheme.titleMedium?.copyWith(
                              fontWeight: FontWeight.w600,
                            ),
                          ),
                          const SizedBox(height: 2),
                          Text(
                            '$meta · $headline',
                            maxLines: 1,
                            overflow: TextOverflow.ellipsis,
                            style: theme.textTheme.labelMedium?.copyWith(
                              color: AppColors.muted,
                            ),
                          ),
                        ],
                      ),
                    ),
                    Text(
                      formatRelative(updatedAt),
                      style: theme.textTheme.labelMedium?.copyWith(
                        color: AppColors.muted,
                      ),
                    ),
                    Icon(
                      Icons.chevron_right_rounded,
                      color: AppColors.navy.withValues(alpha: 0.4),
                      size: 20,
                    ),
                  ],
                ),
              ),
            ),
          ),
        ),
      );
    }
    return Padding(
      padding: const EdgeInsets.only(bottom: 12),
      child: DecoratedBox(
        decoration: BoxDecoration(
          color: Colors.white,
          borderRadius: BorderRadius.circular(AppColors.radiusCard),
          border: Border.all(color: AppColors.outline.withValues(alpha: 0.65)),
          boxShadow: AppColors.cardShadow,
        ),
        child: Material(
          color: Colors.transparent,
          child: InkWell(
            borderRadius: BorderRadius.circular(AppColors.radiusCard),
            onTap: onTap,
            child: IntrinsicHeight(
              child: Row(
                crossAxisAlignment: CrossAxisAlignment.stretch,
                children: [
                  Container(
                    width: 4,
                    decoration: BoxDecoration(
                      color: tone.fg,
                      borderRadius: const BorderRadius.horizontal(
                        left: Radius.circular(AppColors.radiusCard),
                      ),
                    ),
                  ),
                  Expanded(
                    child: Padding(
                      padding: const EdgeInsets.fromLTRB(14, 18, 18, 18),
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          Row(
                            crossAxisAlignment: CrossAxisAlignment.start,
                            children: [
                              Container(
                                width: 42,
                                height: 42,
                                decoration: BoxDecoration(
                                  color: tone.bg,
                                  borderRadius: BorderRadius.circular(
                                    AppColors.radiusWell,
                                  ),
                                ),
                                child: Icon(tone.icon, color: tone.fg, size: 22),
                              ),
                              const SizedBox(width: 12),
                              Expanded(
                                child: Column(
                                  crossAxisAlignment: CrossAxisAlignment.start,
                                  children: [
                                    Text(
                                      title,
                                      style: theme.textTheme.titleMedium,
                                    ),
                                    const SizedBox(height: 2),
                                    Text(
                                      meta,
                                      style: theme.textTheme.labelMedium
                                          ?.copyWith(color: AppColors.muted),
                                    ),
                                  ],
                                ),
                              ),
                              const Icon(
                                Icons.chevron_right,
                                color: AppColors.muted,
                              ),
                            ],
                          ),
                          const SizedBox(height: 14),
                          StatusProgressBar(states: states),
                          const SizedBox(height: 10),
                          Row(
                            children: [
                              Expanded(
                                child: Text(
                                  headline,
                                  style: theme.textTheme.labelLarge?.copyWith(
                                    color: tone.fg,
                                  ),
                                ),
                              ),
                              Text(
                                formatRelative(updatedAt),
                                style: theme.textTheme.labelMedium?.copyWith(
                                  color: AppColors.muted,
                                ),
                              ),
                            ],
                          ),
                          if (note != null) ...[
                            const SizedBox(height: 6),
                            Text(
                              note!,
                              maxLines: 2,
                              overflow: TextOverflow.ellipsis,
                              style: theme.textTheme.bodyMedium,
                            ),
                          ],
                          if (hint != null) ...[
                            const SizedBox(height: 4),
                            Text(
                              hint!,
                              style: theme.textTheme.labelMedium?.copyWith(
                                color: tone.fg,
                              ),
                            ),
                          ],
                        ],
                      ),
                    ),
                  ),
                ],
              ),
            ),
          ),
        ),
      ),
    );
  }
}
