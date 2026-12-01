import 'dart:math' as math;
import 'dart:typed_data';
import 'dart:ui' as ui;

import 'package:file_picker/file_picker.dart';
import 'package:flutter/material.dart';
import 'package:go_router/go_router.dart';

import '../../../app/app_services.dart';
import '../../../core/network/api_exception.dart';
import '../../../core/theme/app_colors.dart';
import '../../../core/widgets/auth_image.dart';
import '../../../core/widgets/form_parts.dart';
import '../../../core/widgets/page_heading.dart';
import '../data/staff_repository.dart';

/// Tanda tangan: unggah PNG atau gambar, lalu geser/perbesar sebelum simpan.
class SignatureScreen extends StatefulWidget {
  const SignatureScreen({super.key});

  @override
  State<SignatureScreen> createState() => _SignatureScreenState();
}

enum _Step { choose, draw, place }

class _SignatureScreenState extends State<SignatureScreen> {
  _Step _step = _Step.choose;
  final List<List<Offset>> _strokes = [];
  Size _padSize = Size.zero;
  bool _busy = false;
  String? _error;

  ui.Image? _sourceImage;
  Offset _offset = Offset.zero;
  double _scale = 1.0;
  double _baseScale = 1.0;
  Offset _baseOffset = Offset.zero;

  bool _withName = true;
  final _name = TextEditingController();
  bool _nameSeeded = false;

  bool get _drawEmpty => _strokes.every((s) => s.length < 2);

  String? get _caption {
    if (!_withName) return null;
    final n = _name.text.trim();
    return n.isEmpty ? null : n;
  }

  @override
  void didChangeDependencies() {
    super.didChangeDependencies();
    if (_nameSeeded) return;
    final n = SessionScope.of(context).staff?.name.trim();
    if (n == null || n.isEmpty) return;
    _nameSeeded = true;
    _name.text = n;
  }

  @override
  void dispose() {
    _name.dispose();
    _sourceImage?.dispose();
    super.dispose();
  }

  Future<void> _pickPng() async {
    setState(() => _error = null);
    final file = await FilePicker.pickFile(
      type: FileType.custom,
      allowedExtensions: const ['png'],
    );
    if (file == null) return;
    final bytes = await file.readAsBytes();
    if (bytes.isEmpty) return;
    if (bytes.length > 1024 * 1024) {
      setState(() => _error = 'Ukuran PNG maksimal 1 MB.');
      return;
    }
    await _openPlace(Uint8List.fromList(bytes));
  }

  Future<void> _openPlace(Uint8List png) async {
    final codec = await ui.instantiateImageCodec(png);
    final frame = await codec.getNextFrame();
    _sourceImage?.dispose();
    setState(() {
      _sourceImage = frame.image;
      _offset = Offset.zero;
      _scale = 1.0;
      _step = _Step.place;
      _error = null;
    });
  }

  Future<void> _fromDraw() async {
    if (_drawEmpty || _padSize == Size.zero) return;
    final png = await _exportStrokes();
    await _openPlace(png);
  }

  Future<Uint8List> _exportStrokes() async {
    const scale = 3.0;
    final recorder = ui.PictureRecorder();
    final canvas = Canvas(recorder)..scale(scale);
    _SignaturePainter(_strokes).paint(canvas, _padSize);
    final image = await recorder.endRecording().toImage(
      (_padSize.width * scale).round(),
      (_padSize.height * scale).round(),
    );
    final data = await image.toByteData(format: ui.ImageByteFormat.png);
    image.dispose();
    return data!.buffer.asUint8List();
  }

  Future<Uint8List> _exportPlaced() async {
    final img = _sourceImage;
    if (img == null || _padSize == Size.zero) {
      throw StateError('Tidak ada gambar tanda tangan.');
    }
    const outScale = 3.0;
    final w = (_padSize.width * outScale).round();
    final h = (_padSize.height * outScale).round();
    final recorder = ui.PictureRecorder();
    final canvas = Canvas(recorder);
    canvas.scale(outScale);
    canvas.save();
    canvas.translate(
      _padSize.width / 2 + _offset.dx,
      _padSize.height / 2 + _offset.dy,
    );
    canvas.scale(_scale);
    final src = Rect.fromLTWH(0, 0, img.width.toDouble(), img.height.toDouble());
    // Muat gambar agar muat di pad (contain), lalu scale/offset pengguna.
    final fit = _containSize(
      Size(img.width.toDouble(), img.height.toDouble()),
      _padSize,
    );
    final dst = Rect.fromCenter(
      center: Offset.zero,
      width: fit.width,
      height: fit.height,
    );
    canvas.drawImageRect(img, src, dst, Paint()..filterQuality = FilterQuality.high);
    canvas.restore();
    _paintCaption(canvas, _padSize, _caption);
    final out = await recorder.endRecording().toImage(w, h);
    final data = await out.toByteData(format: ui.ImageByteFormat.png);
    out.dispose();
    return data!.buffer.asUint8List();
  }

  Size _containSize(Size src, Size box) {
    final s = math.min(box.width / src.width, box.height / src.height);
    return Size(src.width * s, src.height * s);
  }

  Future<void> _save() async {
    if (_busy || _sourceImage == null) return;
    setState(() {
      _busy = true;
      _error = null;
    });
    final session = SessionScope.of(context);
    final staff = AppScope.of(context).staff;
    try {
      await staff.saveSignaturePng(await _exportPlaced());
      AuthImage.evict(StaffRepository.signatureImagePath);
      await session.refreshProfile();
      if (mounted) context.pop(true);
    } on ApiException catch (e) {
      if (mounted) setState(() => _error = e.message);
    } finally {
      if (mounted) setState(() => _busy = false);
    }
  }

  void _resetAll() {
    _sourceImage?.dispose();
    setState(() {
      _step = _Step.choose;
      _strokes.clear();
      _sourceImage = null;
      _offset = Offset.zero;
      _scale = 1.0;
      _error = null;
    });
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      appBar: AppBar(
        title: Text(switch (_step) {
          _Step.choose => 'Tanda tangan',
          _Step.draw => 'Gambar tanda tangan',
          _Step.place => 'Atur posisi',
        }),
      ),
      body: SafeArea(
        child: Padding(
          padding: const EdgeInsets.fromLTRB(16, 16, 16, 20),
          child: switch (_step) {
            _Step.choose => _buildChoose(context),
            _Step.draw => _buildDraw(context),
            _Step.place => _buildPlace(context),
          },
        ),
      ),
    );
  }

  Widget _buildChoose(BuildContext context) {
    final theme = Theme.of(context);
    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        const PageHeading(
          kicker: 'PENGURUS',
          title: 'Tanda tangan digital',
          subtitle:
              'Unggah PNG (hasil edit di HP) atau gambar di layar, lalu geser agar pas di surat.',
        ),
        const SizedBox(height: 16),
        if (_error != null) ...[
          FormErrorBanner(message: _error!),
          const SizedBox(height: 12),
        ],
        _ChoiceCard(
          icon: Icons.upload_file_outlined,
          title: 'Unggah PNG',
          subtitle: 'File transparan .png, maks. 1 MB',
          onTap: _busy ? null : _pickPng,
        ),
        const SizedBox(height: 12),
        _ChoiceCard(
          icon: Icons.draw_outlined,
          title: 'Gambar di layar',
          subtitle: 'Goreskan, lalu atur posisi sebelum simpan',
          onTap: _busy
              ? null
              : () => setState(() {
                  _step = _Step.draw;
                  _error = null;
                }),
        ),
        const Spacer(),
        Text(
          'Tanda tangan baru dipakai untuk surat berikutnya. Surat yang sudah jadi tidak berubah.',
          style: theme.textTheme.bodySmall?.copyWith(color: AppColors.muted),
          textAlign: TextAlign.center,
        ),
      ],
    );
  }

  Widget _buildDraw(BuildContext context) {
    final theme = Theme.of(context);
    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        Text(
          'Goreskan di kotak putih. Setelah selesai, atur posisi.',
          style: theme.textTheme.bodyMedium?.copyWith(color: AppColors.muted),
        ),
        const SizedBox(height: 12),
        if (_error != null) ...[
          FormErrorBanner(message: _error!),
          const SizedBox(height: 12),
        ],
        SectionCard(
          padding: const EdgeInsets.all(14),
          children: [
            AspectRatio(
              aspectRatio: 2.2,
              child: Semantics(
                label: 'Area tanda tangan',
                child: DecoratedBox(
                  decoration: BoxDecoration(
                    color: Colors.white,
                    border: Border.all(color: AppColors.outline, width: 1.5),
                    borderRadius: BorderRadius.circular(12),
                  ),
                  child: LayoutBuilder(
                    builder: (context, constraints) {
                      _padSize = constraints.biggest;
                      return GestureDetector(
                        onPanStart: (d) =>
                            setState(() => _strokes.add([d.localPosition])),
                        onPanUpdate: (d) => setState(
                          () => _strokes.last.add(d.localPosition),
                        ),
                        child: CustomPaint(
                          painter: _SignaturePainter(_strokes),
                          child: _drawEmpty
                              ? Center(
                                  child: Text(
                                    'Tanda tangan di sini',
                                    style: theme.textTheme.bodyMedium
                                        ?.copyWith(color: AppColors.muted),
                                  ),
                                )
                              : const SizedBox.expand(),
                        ),
                      );
                    },
                  ),
                ),
              ),
            ),
            const SizedBox(height: 8),
            Row(
              children: [
                TextButton(
                  onPressed: () => setState(() => _step = _Step.choose),
                  child: const Text('Kembali'),
                ),
                const Spacer(),
                TextButton.icon(
                  onPressed: _strokes.isEmpty || _busy
                      ? null
                      : () => setState(_strokes.clear),
                  icon: const Icon(Icons.refresh, size: 18),
                  label: const Text('Ulangi'),
                ),
              ],
            ),
          ],
        ),
        const Spacer(),
        SubmitButton(
          label: 'Atur posisi',
          icon: Icons.open_with,
          busy: _busy,
          onPressed: _drawEmpty ? null : _fromDraw,
        ),
      ],
    );
  }

  Widget _buildPlace(BuildContext context) {
    final theme = Theme.of(context);
    final img = _sourceImage;
    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        Expanded(
          child: ListView(
            children: [
        Text(
          'Geser dan cubit untuk memperbesar/perkecil. Nama opsional tampil di bawah TTD.',
          style: theme.textTheme.bodyMedium?.copyWith(color: AppColors.muted),
        ),
        const SizedBox(height: 12),
        if (_error != null) ...[
          FormErrorBanner(message: _error!),
          const SizedBox(height: 12),
        ],
        SectionCard(
          padding: const EdgeInsets.all(14),
          children: [
            AspectRatio(
              aspectRatio: 2.2,
              child: LayoutBuilder(
                builder: (context, constraints) {
                  _padSize = constraints.biggest;
                  return DecoratedBox(
                    decoration: BoxDecoration(
                      color: const Color(0xFFF7F9FC),
                      border: Border.all(color: AppColors.outline, width: 1.5),
                      borderRadius: BorderRadius.circular(12),
                    ),
                    child: ClipRRect(
                      borderRadius: BorderRadius.circular(11),
                      child: GestureDetector(
                        onScaleStart: (d) {
                          _baseScale = _scale;
                          _baseOffset = _offset;
                        },
                        onScaleUpdate: (d) {
                          setState(() {
                            _scale = (_baseScale * d.scale).clamp(0.35, 4.0);
                            _offset = _baseOffset + d.focalPointDelta;
                          });
                        },
                        child: CustomPaint(
                          painter: _PlacedPainter(
                            image: img,
                            offset: _offset,
                            scale: _scale,
                            caption: _caption,
                          ),
                          child: const SizedBox.expand(),
                        ),
                      ),
                    ),
                  );
                },
              ),
            ),
            const SizedBox(height: 10),
            Row(
              children: [
                Text(
                  'Ukuran',
                  style: theme.textTheme.labelMedium?.copyWith(
                    color: AppColors.muted,
                  ),
                ),
                Expanded(
                  child: Slider(
                    value: _scale,
                    min: 0.35,
                    max: 4.0,
                    onChanged: (v) => setState(() => _scale = v),
                  ),
                ),
              ],
            ),
            SwitchListTile(
              contentPadding: EdgeInsets.zero,
              value: _withName,
              onChanged: _busy
                  ? null
                  : (v) => setState(() => _withName = v),
              title: const Text('Tampilkan nama di bawah TTD'),
              subtitle: Text(
                'Boleh dimatikan bila nama sudah ada di template surat.',
                style: theme.textTheme.bodySmall?.copyWith(
                  color: AppColors.muted,
                ),
              ),
            ),
            if (_withName) ...[
              const SizedBox(height: 4),
              TextField(
                controller: _name,
                enabled: !_busy,
                textCapitalization: TextCapitalization.words,
                textInputAction: TextInputAction.done,
                onChanged: (_) => setState(() {}),
                decoration: const InputDecoration(
                  labelText: 'Nama di bawah tanda tangan',
                  hintText: 'Kosongkan bila tanpa nama',
                ),
              ),
            ],
            const SizedBox(height: 8),
            Row(
              children: [
                TextButton(
                  onPressed: _busy ? null : _resetAll,
                  child: const Text('Mulai ulang'),
                ),
                const Spacer(),
                TextButton(
                  onPressed: _busy
                      ? null
                      : () => setState(() {
                          _offset = Offset.zero;
                          _scale = 1.0;
                        }),
                  child: const Text('Reset posisi'),
                ),
              ],
            ),
          ],
        ),
            ],
          ),
        ),
        const SizedBox(height: 12),
        SubmitButton(
          label: 'Simpan tanda tangan',
          icon: Icons.check,
          busy: _busy,
          onPressed: _sourceImage == null ? null : _save,
        ),
      ],
    );
  }
}

class _ChoiceCard extends StatelessWidget {
  const _ChoiceCard({
    required this.icon,
    required this.title,
    required this.subtitle,
    required this.onTap,
  });

  final IconData icon;
  final String title;
  final String subtitle;
  final VoidCallback? onTap;

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    return Material(
      color: Colors.white,
      borderRadius: BorderRadius.circular(AppColors.radiusCard),
      clipBehavior: Clip.antiAlias,
      child: InkWell(
        onTap: onTap,
        child: DecoratedBox(
          decoration: BoxDecoration(
            borderRadius: BorderRadius.circular(AppColors.radiusCard),
            boxShadow: AppColors.cardShadow,
          ),
          child: Padding(
            padding: const EdgeInsets.fromLTRB(16, 18, 16, 18),
            child: Row(
              children: [
                Container(
                  width: 48,
                  height: 48,
                  decoration: BoxDecoration(
                    color: AppColors.blueSoft,
                    borderRadius: BorderRadius.circular(14),
                  ),
                  child: Icon(icon, color: AppColors.navy),
                ),
                const SizedBox(width: 14),
                Expanded(
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Text(
                        title,
                        style: theme.textTheme.titleMedium?.copyWith(
                          fontWeight: FontWeight.w700,
                          color: AppColors.navyDeep,
                        ),
                      ),
                      const SizedBox(height: 2),
                      Text(
                        subtitle,
                        style: theme.textTheme.bodyMedium?.copyWith(
                          color: AppColors.muted,
                        ),
                      ),
                    ],
                  ),
                ),
                Icon(
                  Icons.chevron_right_rounded,
                  color: AppColors.navy.withValues(alpha: 0.4),
                ),
              ],
            ),
          ),
        ),
      ),
    );
  }
}

void _paintCaption(Canvas canvas, Size size, String? caption) {
  final text = caption?.trim();
  if (text == null || text.isEmpty) return;
  final tp = TextPainter(
    text: TextSpan(
      text: text,
      style: const TextStyle(
        color: AppColors.ink,
        fontSize: 13,
        fontWeight: FontWeight.w600,
        height: 1.2,
      ),
    ),
    textAlign: TextAlign.center,
    textDirection: TextDirection.ltr,
    maxLines: 2,
    ellipsis: '…',
  )..layout(maxWidth: math.max(24, size.width - 16));
  tp.paint(
    canvas,
    Offset((size.width - tp.width) / 2, size.height - tp.height - 8),
  );
}

class _PlacedPainter extends CustomPainter {
  _PlacedPainter({
    required this.image,
    required this.offset,
    required this.scale,
    this.caption,
  });

  final ui.Image? image;
  final Offset offset;
  final double scale;
  final String? caption;

  @override
  void paint(Canvas canvas, Size size) {
    final img = image;
    if (img == null) return;
    canvas.save();
    canvas.clipRect(Offset.zero & size);
    canvas.translate(size.width / 2 + offset.dx, size.height / 2 + offset.dy);
    canvas.scale(scale);
    final src = Rect.fromLTWH(0, 0, img.width.toDouble(), img.height.toDouble());
    final s = math.min(size.width / img.width, size.height / img.height);
    final dst = Rect.fromCenter(
      center: Offset.zero,
      width: img.width * s,
      height: img.height * s,
    );
    canvas.drawImageRect(
      img,
      src,
      dst,
      Paint()..filterQuality = FilterQuality.high,
    );
    canvas.restore();
    _paintCaption(canvas, size, caption);
  }

  @override
  bool shouldRepaint(covariant _PlacedPainter oldDelegate) =>
      oldDelegate.image != image ||
      oldDelegate.offset != offset ||
      oldDelegate.scale != scale ||
      oldDelegate.caption != caption;
}

class _SignaturePainter extends CustomPainter {
  _SignaturePainter(this.strokes);

  final List<List<Offset>> strokes;

  @override
  void paint(Canvas canvas, Size size) {
    final paint = Paint()
      ..color = AppColors.ink
      ..strokeWidth = 2.6
      ..strokeCap = StrokeCap.round
      ..strokeJoin = StrokeJoin.round
      ..style = PaintingStyle.stroke;
    canvas.clipRect(Offset.zero & size);
    for (final stroke in strokes) {
      if (stroke.length < 2) continue;
      final path = Path()..moveTo(stroke.first.dx, stroke.first.dy);
      for (final p in stroke.skip(1)) {
        path.lineTo(p.dx, p.dy);
      }
      canvas.drawPath(path, paint);
    }
  }

  @override
  bool shouldRepaint(_SignaturePainter oldDelegate) => true;
}
