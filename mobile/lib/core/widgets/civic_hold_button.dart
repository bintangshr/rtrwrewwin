import 'package:flutter/gestures.dart';
import 'package:flutter/material.dart';
import 'package:flutter/services.dart';

import '../theme/app_colors.dart';

/// Status hold untuk label countdown (Stitch: `Tahan N Detik...`).
typedef CivicHoldChildBuilder = Widget Function(
  BuildContext context, {
  required bool enabled,
  required bool holding,
  required double progress,
  required int secondsLeft,
});

/// Tombol lingkaran tekan-dan-tahan untuk kirim SOS.
///
/// Gesture di-claim sendiri agar [ListView] tidak membatalkan hold saat jari
/// sedikit bergeser.
class CivicHoldButton extends StatefulWidget {
  const CivicHoldButton({
    super.key,
    required this.onCompleted,
    required this.builder,
    this.enabled = true,
    this.size = 168,
    this.holdDuration = const Duration(seconds: 3),
    this.color = AppColors.red,
    this.semanticsLabel = 'Tekan dan tahan untuk kirim SOS',
  });

  final VoidCallback? onCompleted;
  final CivicHoldChildBuilder builder;
  final bool enabled;
  final double size;
  final Duration holdDuration;
  final Color color;
  final String semanticsLabel;

  @override
  State<CivicHoldButton> createState() => _CivicHoldButtonState();
}

class _CivicHoldButtonState extends State<CivicHoldButton>
    with SingleTickerProviderStateMixin {
  late final AnimationController _hold;
  bool _holding = false;
  int _lastSecondAnnounced = -1;
  int? _activePointer;

  @override
  void initState() {
    super.initState();
    _hold = AnimationController(vsync: this, duration: widget.holdDuration)
      ..addListener(_onTick)
      ..addStatusListener((status) {
        if (status == AnimationStatus.completed) {
          HapticFeedback.heavyImpact();
          final done = widget.onCompleted;
          _reset();
          done?.call();
        }
      });
  }

  void _onTick() {
    if (!_holding) return;
    final left = _secondsLeft;
    if (left != _lastSecondAnnounced && left > 0) {
      _lastSecondAnnounced = left;
      HapticFeedback.selectionClick();
    }
  }

  int get _secondsLeft {
    final remainingMs =
        widget.holdDuration.inMilliseconds * (1.0 - _hold.value);
    return remainingMs <= 0 ? 0 : (remainingMs / 1000).ceil().clamp(1, 99);
  }

  @override
  void didUpdateWidget(covariant CivicHoldButton oldWidget) {
    super.didUpdateWidget(oldWidget);
    if (oldWidget.holdDuration != widget.holdDuration) {
      _hold.duration = widget.holdDuration;
    }
    if (!widget.enabled && _holding) _reset();
  }

  @override
  void dispose() {
    _hold.dispose();
    super.dispose();
  }

  void _start(int pointer) {
    if (!widget.enabled || widget.onCompleted == null || _holding) return;
    _activePointer = pointer;
    HapticFeedback.mediumImpact();
    _lastSecondAnnounced = -1;
    setState(() => _holding = true);
    _hold.forward(from: 0);
  }

  void _reset([int? pointer]) {
    if (pointer != null &&
        _activePointer != null &&
        pointer != _activePointer) {
      return;
    }
    _activePointer = null;
    _hold.stop();
    _hold.value = 0;
    _lastSecondAnnounced = -1;
    if (_holding && mounted) setState(() => _holding = false);
  }

  @override
  Widget build(BuildContext context) {
    final enabled = widget.enabled && widget.onCompleted != null;
    final ring = widget.size + 14;

    return Semantics(
      button: true,
      enabled: enabled,
      label: widget.semanticsLabel,
      child: RawGestureDetector(
        behavior: HitTestBehavior.opaque,
        gestures: <Type, GestureRecognizerFactory>{
          _HoldGestureRecognizer:
              GestureRecognizerFactoryWithHandlers<_HoldGestureRecognizer>(
            () => _HoldGestureRecognizer(
              onStart: enabled ? _start : null,
              onEnd: enabled ? _reset : null,
            ),
            (_HoldGestureRecognizer instance) {
              instance
                ..onStart = enabled ? _start : null
                ..onEnd = enabled ? _reset : null;
            },
          ),
        },
        child: SizedBox(
          width: ring,
          height: ring,
          child: AnimatedBuilder(
            animation: _hold,
            builder: (context, _) {
              return CustomPaint(
                painter: _HoldRingPainter(
                  progress: _hold.value,
                  trackColor: AppColors.redSoft,
                  progressColor: Colors.white,
                ),
                child: Center(
                  child: DecoratedBox(
                    decoration: BoxDecoration(
                      shape: BoxShape.circle,
                      boxShadow: AppColors.sosGlow,
                    ),
                    child: Material(
                      color: enabled
                          ? widget.color
                          : widget.color.withValues(alpha: 0.45),
                      shape: const CircleBorder(),
                      clipBehavior: Clip.antiAlias,
                      child: SizedBox(
                        width: widget.size,
                        height: widget.size,
                        child: Center(
                          child: widget.builder(
                            context,
                            enabled: enabled,
                            holding: _holding,
                            progress: _hold.value,
                            secondsLeft: _holding ? _secondsLeft : 3,
                          ),
                        ),
                      ),
                    ),
                  ),
                ),
              );
            },
          ),
        ),
      ),
    );
  }
}

/// Gesture yang menang melawan scroll ListView: hold mulai di pointer-down.
class _HoldGestureRecognizer extends OneSequenceGestureRecognizer {
  _HoldGestureRecognizer({this.onStart, this.onEnd});

  void Function(int pointer)? onStart;
  void Function(int pointer)? onEnd;

  @override
  String get debugDescription => 'civic_hold';

  @override
  void addAllowedPointer(PointerDownEvent event) {
    startTrackingPointer(event.pointer, event.transform);
    resolve(GestureDisposition.accepted);
    onStart?.call(event.pointer);
  }

  @override
  void handleEvent(PointerEvent event) {
    if (event is PointerUpEvent || event is PointerCancelEvent) {
      onEnd?.call(event.pointer);
      stopTrackingPointer(event.pointer);
    }
  }

  @override
  void acceptGesture(int pointer) {}

  @override
  void rejectGesture(int pointer) {
    onEnd?.call(pointer);
  }

  @override
  void didStopTrackingLastPointer(int pointer) {}
}

class _HoldRingPainter extends CustomPainter {
  _HoldRingPainter({
    required this.progress,
    required this.trackColor,
    required this.progressColor,
  });

  final double progress;
  final Color trackColor;
  final Color progressColor;

  @override
  void paint(Canvas canvas, Size size) {
    final center = Offset(size.width / 2, size.height / 2);
    final radius = size.shortestSide / 2 - 3;
    final track = Paint()
      ..color = trackColor
      ..style = PaintingStyle.stroke
      ..strokeWidth = 5
      ..strokeCap = StrokeCap.round;
    final active = Paint()
      ..color = progressColor
      ..style = PaintingStyle.stroke
      ..strokeWidth = 5
      ..strokeCap = StrokeCap.round;

    canvas.drawCircle(center, radius, track);
    if (progress > 0) {
      canvas.drawArc(
        Rect.fromCircle(center: center, radius: radius),
        -1.5708,
        progress * 6.2832,
        false,
        active,
      );
    }
  }

  @override
  bool shouldRepaint(covariant _HoldRingPainter oldDelegate) =>
      oldDelegate.progress != progress;
}
