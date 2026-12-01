import 'dart:typed_data';

import 'package:flutter/material.dart';

import '../../app/app_services.dart';
import '../theme/app_colors.dart';

/// Gambar privat dari API: diunduh dengan header Authorization, bukan `Image.network`.
class AuthImage extends StatefulWidget {
  const AuthImage({
    super.key,
    required this.path,
    required this.semanticLabel,
    this.height = 180,
    this.fit = BoxFit.cover,
  });

  final String path;
  final String semanticLabel;
  final double height;
  final BoxFit fit;

  static final _cache = <String, Uint8List>{};
  static const _cacheLimit = 40;
  static const _cacheBytesLimit = 20 * 1024 * 1024;
  static var _cacheBytes = 0;

  static Uint8List? _read(String path) {
    final bytes = _cache.remove(path);
    if (bytes != null) _cache[path] = bytes;
    return bytes;
  }

  static void _write(String path, Uint8List bytes) {
    evict(path);
    _cache[path] = bytes;
    _cacheBytes += bytes.lengthInBytes;
    while (_cache.length > 1 &&
        (_cache.length > _cacheLimit || _cacheBytes > _cacheBytesLimit)) {
      evict(_cache.keys.first);
    }
  }

  static void evict(String path) {
    final removed = _cache.remove(path);
    if (removed != null) _cacheBytes -= removed.lengthInBytes;
  }

  /// Hapus gambar privat ketika sesi berakhir agar user berikutnya tidak
  /// melihat data dari sesi sebelumnya.
  static void clearCache() {
    _cache.clear();
    _cacheBytes = 0;
  }

  @override
  State<AuthImage> createState() => _AuthImageState();
}

class _AuthImageState extends State<AuthImage> {
  Future<Uint8List>? _future;

  @override
  void didChangeDependencies() {
    super.didChangeDependencies();
    _future ??= _load();
  }

  @override
  void didUpdateWidget(AuthImage oldWidget) {
    super.didUpdateWidget(oldWidget);
    if (oldWidget.path != widget.path) _future = _load();
  }

  Future<Uint8List> _load() async {
    final cached = AuthImage._read(widget.path);
    if (cached != null) return cached;
    final file = await AppScope.of(
      context,
    ).clientFor(widget.path).download(widget.path);
    AuthImage._write(widget.path, file.bytes);
    return file.bytes;
  }

  void _openFull(Uint8List bytes) {
    showDialog<void>(
      context: context,
      builder: (context) => Dialog(
        insetPadding: const EdgeInsets.all(12),
        child: Stack(
          children: [
            InteractiveViewer(child: Image.memory(bytes, fit: BoxFit.contain)),
            Positioned(
              right: 4,
              top: 4,
              child: IconButton.filledTonal(
                tooltip: 'Tutup',
                onPressed: () => Navigator.pop(context),
                icon: const Icon(Icons.close),
              ),
            ),
          ],
        ),
      ),
    );
  }

  @override
  Widget build(BuildContext context) {
    return ClipRRect(
      borderRadius: BorderRadius.circular(12),
      child: SizedBox(
        height: widget.height,
        width: double.infinity,
        child: FutureBuilder<Uint8List>(
          future: _future,
          builder: (context, snapshot) {
            if (snapshot.hasData) {
              return Semantics(
                image: true,
                label: widget.semanticLabel,
                button: true,
                child: InkWell(
                  onTap: () => _openFull(snapshot.data!),
                  child: Image.memory(
                    snapshot.data!,
                    fit: widget.fit,
                    // BoxFit.cover bisa memperbesar foto potret; sisakan 2x agar tetap tajam.
                    cacheHeight:
                        (widget.height *
                                MediaQuery.devicePixelRatioOf(context) *
                                2)
                            .round(),
                  ),
                ),
              );
            }
            return ColoredBox(
              color: AppColors.blueSoft,
              child: Center(
                child: snapshot.hasError
                    ? TextButton.icon(
                        onPressed: () => setState(() => _future = _load()),
                        icon: const Icon(Icons.broken_image_outlined),
                        label: const Text('Gagal memuat. Coba lagi'),
                      )
                    : const CircularProgressIndicator(),
              ),
            );
          },
        ),
      ),
    );
  }
}
