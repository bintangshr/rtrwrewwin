import 'dart:async';
import 'dart:typed_data';
import 'dart:ui' as ui;

import 'package:flutter/material.dart';
import 'package:go_router/go_router.dart';
import 'package:pdfrx/pdfrx.dart';

import '../../../app/app_services.dart';
import '../../../core/network/api_exception.dart';
import '../../../core/theme/app_colors.dart';
import '../../../core/widgets/auth_image.dart';
import '../../../core/widgets/form_parts.dart';
import '../data/staff_repository.dart';
/// Pratinjau PDF sumber + geser TTD, lalu tanda tangani (surat EXTERNAL_PDF).
class StaffExternalSignScreen extends StatefulWidget {
  const StaffExternalSignScreen({
    super.key,
    required this.letterId,
    required this.version,
  });

  final String letterId;
  final int version;

  @override
  State<StaffExternalSignScreen> createState() =>
      _StaffExternalSignScreenState();
}

class _StaffExternalSignScreenState extends State<StaffExternalSignScreen> {
  ui.Image? _pageImage;
  int _pageIndex = 0;
  int _pageCount = 1;
  double _pageW = 1;
  double _pageH = 1;
  Object? _error;
  var _loading = true;
  var _busy = false;

  /// Pusat TTD di ruang tampilan halaman (0–1 dari kiri / atas CSS).
  Offset _normTopLeft = const Offset(0.5, 0.72);
  double _scale = 1.0;

  @override
  void initState() {
    super.initState();
    _load();
  }

  @override
  void dispose() {
    _pageImage?.dispose();
    super.dispose();
  }

  Future<void> _load() async {
    setState(() {
      _loading = true;
      _error = null;
    });
    try {
      final file =
          await AppScope.of(context).staff.letterSourcePdf(widget.letterId);
      final doc = await PdfDocument.openData(
        Uint8List.fromList(file.bytes),
        sourceName: 'sign-${widget.letterId}-${file.bytes.length}',
      );
      _pageCount = doc.pages.length;
      _pageIndex = _pageCount - 1;
      await _renderPage(doc, _pageIndex);
      await doc.dispose();
      if (!mounted) return;
      setState(() => _loading = false);
    } on ApiException catch (e) {
      if (!mounted) return;
      setState(() {
        _error = e.message;
        _loading = false;
      });
    } catch (e) {
      if (!mounted) return;
      setState(() {
        _error = 'Gagal memuat PDF.';
        _loading = false;
      });
    }
  }

  Future<void> _renderPage(PdfDocument doc, int index) async {
    final page = doc.pages[index];
    _pageW = page.width;
    _pageH = page.height;
    final maxSide = 1400.0;
    final scale = maxSide / (_pageW > _pageH ? _pageW : _pageH);
    final fw = _pageW * scale;
    final fh = _pageH * scale;
    final pdfImage = await page.render(fullWidth: fw, fullHeight: fh);
    if (pdfImage == null) throw StateError('render null');
    final completer = Completer<ui.Image>();
    ui.decodeImageFromPixels(
      pdfImage.pixels,
      pdfImage.width,
      pdfImage.height,
      ui.PixelFormat.bgra8888,
      completer.complete,
    );
    final image = await completer.future;
    pdfImage.dispose();
    _pageImage?.dispose();
    _pageImage = image;
  }

  Future<void> _sign() async {
    if (_busy) return;
    setState(() => _busy = true);
    final staff = AppScope.of(context).staff;
    try {
      // CSS top-origin → PDF bottom-origin
      final nx = _normTopLeft.dx.clamp(0.0, 1.0);
      final ny = (1.0 - _normTopLeft.dy).clamp(0.0, 1.0);
      await staff.signLetterPlacement(
        letterId: widget.letterId,
        version: widget.version,
        nx: nx,
        ny: ny,
        page: _pageIndex,
        scale: _scale,
      );
      if (!mounted) return;
      AppScope.of(context).dataChanged.ping();
      context.pop(true);
    } on ApiException catch (e) {
      if (mounted) {
        setState(() => _error = e.message);
        showSnack(context, e.message);
      }
    } finally {
      if (mounted) setState(() => _busy = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    return Scaffold(
      backgroundColor: AppColors.blueSurface,
      appBar: AppBar(title: const Text('Letakkan tanda tangan')),
      body: _loading
          ? const Center(child: CircularProgressIndicator())
          : _error != null && _pageImage == null
          ? Center(
              child: Padding(
                padding: const EdgeInsets.all(24),
                child: Column(
                  mainAxisSize: MainAxisSize.min,
                  children: [
                    Text('$_error', textAlign: TextAlign.center),
                    const SizedBox(height: 12),
                    FilledButton(onPressed: _load, child: const Text('Coba lagi')),
                  ],
                ),
              ),
            )
          : Column(
              crossAxisAlignment: CrossAxisAlignment.stretch,
              children: [
                Padding(
                  padding: const EdgeInsets.fromLTRB(16, 12, 16, 8),
                  child: Text(
                    'Tarik kotak “Geser TTD”, atau pakai tombol panah. '
                    'Letakkan di kotak pejabat yang benar, lalu konfirmasi.',
                    style: theme.textTheme.bodyMedium?.copyWith(
                      color: AppColors.muted,
                    ),
                  ),
                ),
                Padding(
                  padding: const EdgeInsets.fromLTRB(16, 0, 16, 8),
                  child: Row(
                    children: [
                      IconButton.filledTonal(
                        tooltip: 'Kiri',
                        onPressed: () => setState(() {
                          _normTopLeft = Offset(
                            (_normTopLeft.dx - 0.04).clamp(0.05, 0.95),
                            _normTopLeft.dy,
                          );
                        }),
                        icon: const Icon(Icons.arrow_back),
                      ),
                      IconButton.filledTonal(
                        tooltip: 'Atas',
                        onPressed: () => setState(() {
                          _normTopLeft = Offset(
                            _normTopLeft.dx,
                            (_normTopLeft.dy - 0.04).clamp(0.05, 0.95),
                          );
                        }),
                        icon: const Icon(Icons.arrow_upward),
                      ),
                      IconButton.filledTonal(
                        tooltip: 'Bawah',
                        onPressed: () => setState(() {
                          _normTopLeft = Offset(
                            _normTopLeft.dx,
                            (_normTopLeft.dy + 0.04).clamp(0.05, 0.95),
                          );
                        }),
                        icon: const Icon(Icons.arrow_downward),
                      ),
                      IconButton.filledTonal(
                        tooltip: 'Kanan',
                        onPressed: () => setState(() {
                          _normTopLeft = Offset(
                            (_normTopLeft.dx + 0.04).clamp(0.05, 0.95),
                            _normTopLeft.dy,
                          );
                        }),
                        icon: const Icon(Icons.arrow_forward),
                      ),
                      const Spacer(),
                      Text(
                        'Geser / panah',
                        style: theme.textTheme.labelMedium?.copyWith(
                          color: AppColors.muted,
                        ),
                      ),
                    ],
                  ),
                ),
                if (_error != null)
                  Padding(
                    padding: const EdgeInsets.symmetric(horizontal: 16),
                    child: FormErrorBanner(message: '$_error'),
                  ),
                Expanded(
                  child: Padding(
                    padding: const EdgeInsets.fromLTRB(12, 4, 12, 8),
                    child: LayoutBuilder(
                      builder: (context, constraints) {
                        final img = _pageImage;
                        if (img == null) return const SizedBox.shrink();
                        final box = Size(constraints.maxWidth, constraints.maxHeight);
                        final fit = _fitContain(
                          Size(img.width.toDouble(), img.height.toDouble()),
                          box,
                        );
                        final left = (box.width - fit.width) / 2;
                        final top = (box.height - fit.height) / 2;
                        final sigW = fit.width * 0.28 * _scale;
                        final sigH = sigW / 2.8;
                        final cx = left + _normTopLeft.dx * fit.width;
                        final cy = top + _normTopLeft.dy * fit.height;

                        return Stack(
                          children: [
                            Positioned(
                              left: left,
                              top: top,
                              width: fit.width,
                              height: fit.height,
                              child: DecoratedBox(
                                decoration: BoxDecoration(
                                  color: Colors.white,
                                  border: Border.all(color: AppColors.outline),
                                  boxShadow: AppColors.cardShadow,
                                ),
                                child: RawImage(image: img, fit: BoxFit.fill),
                              ),
                            ),
                            Positioned(
                              left: cx - sigW / 2,
                              top: cy - sigH / 2,
                              width: sigW,
                              height: sigH,
                              child: GestureDetector(
                                behavior: HitTestBehavior.opaque,
                                onPanUpdate: (d) {
                                  setState(() {
                                    _normTopLeft = Offset(
                                      (_normTopLeft.dx + d.delta.dx / fit.width)
                                          .clamp(0.05, 0.95),
                                      (_normTopLeft.dy + d.delta.dy / fit.height)
                                          .clamp(0.05, 0.95),
                                    );
                                  });
                                },
                                child: Material(
                                  color: Colors.white.withValues(alpha: 0.72),
                                  elevation: 2,
                                  shape: RoundedRectangleBorder(
                                    side: const BorderSide(
                                      color: AppColors.navy,
                                      width: 2,
                                    ),
                                    borderRadius: BorderRadius.circular(6),
                                  ),
                                  clipBehavior: Clip.antiAlias,
                                  child: Column(
                                    crossAxisAlignment:
                                        CrossAxisAlignment.stretch,
                                    children: [
                                      ColoredBox(
                                        color: AppColors.navy,
                                        child: Padding(
                                          padding: const EdgeInsets.symmetric(
                                            vertical: 2,
                                          ),
                                          child: Text(
                                            'Geser TTD',
                                            textAlign: TextAlign.center,
                                            style: theme.textTheme.labelSmall
                                                ?.copyWith(
                                                  color: Colors.white,
                                                  fontWeight: FontWeight.w700,
                                                  fontSize: 10,
                                                ),
                                          ),
                                        ),
                                      ),
                                      const Expanded(
                                        child: IgnorePointer(
                                          child: AuthImage(
                                            path: StaffRepository
                                                .signatureImagePath,
                                            semanticLabel: 'Tanda tangan Anda',
                                            height: 80,
                                            fit: BoxFit.contain,
                                          ),
                                        ),
                                      ),
                                    ],
                                  ),
                                ),
                              ),
                            ),
                          ],
                        );
                      },
                    ),
                  ),
                ),
                Padding(
                  padding: const EdgeInsets.fromLTRB(16, 0, 16, 8),
                  child: Row(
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
                          min: 0.5,
                          max: 2.2,
                          onChanged: (v) => setState(() => _scale = v),
                        ),
                      ),
                    ],
                  ),
                ),
                SafeArea(
                  top: false,
                  child: Padding(
                    padding: const EdgeInsets.fromLTRB(16, 0, 16, 16),
                    child: SubmitButton(
                      label: 'Tanda tangani di sini',
                      icon: Icons.check,
                      busy: _busy,
                      onPressed: _busy ? null : _sign,
                    ),
                  ),
                ),
              ],
            ),
    );
  }

  Size _fitContain(Size src, Size box) {
    final s = (box.width / src.width < box.height / src.height)
        ? box.width / src.width
        : box.height / src.height;
    return Size(src.width * s, src.height * s);
  }
}
