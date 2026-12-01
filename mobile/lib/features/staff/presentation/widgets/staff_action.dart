import 'package:flutter/material.dart';

import '../../../../app/app_services.dart';
import '../../../../core/files/file_actions.dart';
import '../../../../core/files/pdf_preview.dart';
import '../../../../core/network/api_client.dart';
import '../../../../core/network/api_exception.dart';
import '../../../../core/widgets/auth_image.dart';
import '../../../../core/widgets/form_parts.dart';

/// Menjalankan aksi pengurus satu per satu, lalu memberi tahu layar lain
/// lewat `dataChanged` (detail & daftar memuat ulang diam-diam).
mixin StaffActionRunner<T extends StatefulWidget> on State<T> {
  String? busy;

  /// Aksi dari KK sendiri ditolak server (`CONFLICT_OF_INTEREST`).
  bool conflictOfInterest = false;

  Future<void> runAction(
    String key,
    Future<void> Function() action, {
    required String success,
  }) async {
    if (busy != null || conflictOfInterest) return;
    setState(() => busy = key);
    try {
      await action();
      if (!mounted) return;
      showSnack(context, success);
      AppScope.of(context).dataChanged.ping();
    } on ApiException catch (e) {
      if (!mounted) return;
      showSnack(context, e.message);
      if (e.code == 'CONFLICT_OF_INTEREST') {
        setState(() => conflictOfInterest = true);
      }
      // Diproses orang lain / status berubah: tampilkan keadaan terbaru.
      if (e.statusCode == 409 || e.statusCode == 422) {
        AppScope.of(context).dataChanged.ping();
      }
    } finally {
      if (mounted) setState(() => busy = null);
    }
  }

  Future<void> saveFile(
    String key,
    Future<DownloadedFile> Function() load,
  ) async {
    if (busy != null) return;
    setState(() => busy = key);
    try {
      final file = await load();
      final saved = await saveDownloadedFile(file);
      if (mounted && saved) showSnack(context, '${file.fileName} tersimpan.');
    } on ApiException catch (e) {
      if (mounted) showSnack(context, e.message);
    } catch (_) {
      if (mounted) showSnack(context, 'Gagal menyimpan berkas. Coba lagi.');
    } finally {
      if (mounted) setState(() => busy = null);
    }
  }

  /// Pratinjau di app (PDF inline). Unduh tetap lewat tombol di layar pratinjau.
  Future<void> previewFile(
    Future<DownloadedFile> Function() load, {
    required String title,
  }) async {
    if (busy != null) return;
    await openDownloadedPreview(context, title: title, load: load);
  }
}

/// Gambar privat layar penuh (lampiran, KTP, foto pengaduan).
Future<void> showAuthImage(
  BuildContext context, {
  required String path,
  required String label,
}) => showDialog<void>(
  context: context,
  builder: (context) => Dialog.fullscreen(
    backgroundColor: Colors.black,
    child: Stack(
      children: [
        Positioned.fill(
          child: InteractiveViewer(
            maxScale: 5,
            child: Center(
              child: AuthImage(
                path: path,
                semanticLabel: label,
                height: MediaQuery.sizeOf(context).height * 0.8,
                fit: BoxFit.contain,
              ),
            ),
          ),
        ),
        SafeArea(
          child: Align(
            alignment: Alignment.topRight,
            child: IconButton(
              tooltip: 'Tutup',
              color: Colors.white,
              onPressed: () => Navigator.of(context).pop(),
              icon: const Icon(Icons.close),
            ),
          ),
        ),
      ],
    ),
  ),
);
