import 'dart:typed_data';

import 'package:flutter/material.dart';
import 'package:pdfrx/pdfrx.dart';

import '../network/api_client.dart';
import '../network/api_exception.dart';
import '../theme/app_colors.dart';
import '../widgets/form_parts.dart';
import 'file_actions.dart';

bool isPdfFile(DownloadedFile file) {
  final type = file.contentType.toLowerCase();
  if (type.contains('pdf')) return true;
  if (file.fileName.toLowerCase().endsWith('.pdf')) return true;
  final b = file.bytes;
  return b.length >= 5 &&
      b[0] == 0x25 &&
      b[1] == 0x50 &&
      b[2] == 0x44 &&
      b[3] == 0x46 &&
      b[4] == 0x2d; // %PDF-
}

/// Buka pratinjau di app. PDF ditampilkan inline; selain itu tawarkan unduh.
Future<void> openDownloadedPreview(
  BuildContext context, {
  required String title,
  required Future<DownloadedFile> Function() load,
}) {
  return Navigator.of(context).push<void>(
    MaterialPageRoute(
      builder: (_) => PdfPreviewScreen(title: title, load: load),
    ),
  );
}

class PdfPreviewScreen extends StatefulWidget {
  const PdfPreviewScreen({
    super.key,
    required this.title,
    required this.load,
  });

  final String title;
  final Future<DownloadedFile> Function() load;

  @override
  State<PdfPreviewScreen> createState() => _PdfPreviewScreenState();
}

class _PdfPreviewScreenState extends State<PdfPreviewScreen> {
  DownloadedFile? _file;
  Object? _error;
  var _loading = true;
  var _saving = false;

  @override
  void initState() {
    super.initState();
    _fetch();
  }

  Future<void> _fetch() async {
    setState(() {
      _loading = true;
      _error = null;
    });
    try {
      final file = await widget.load();
      if (!mounted) return;
      setState(() {
        _file = file;
        _loading = false;
      });
    } on ApiException catch (e) {
      if (!mounted) return;
      setState(() {
        _error = e.message;
        _loading = false;
      });
    } catch (_) {
      if (!mounted) return;
      setState(() {
        _error = 'Gagal memuat pratinjau.';
        _loading = false;
      });
    }
  }

  Future<void> _save() async {
    final file = _file;
    if (file == null || _saving) return;
    setState(() => _saving = true);
    try {
      final saved = await saveDownloadedFile(file);
      if (mounted && saved) showSnack(context, '${file.fileName} tersimpan.');
    } catch (_) {
      if (mounted) showSnack(context, 'Gagal menyimpan berkas.');
    } finally {
      if (mounted) setState(() => _saving = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    final file = _file;
    final pdf = file != null && isPdfFile(file);
    final theme = Theme.of(context);
    return Scaffold(
      backgroundColor: AppColors.blueSurface,
      appBar: AppBar(
        title: Text(
          widget.title,
          maxLines: 1,
          overflow: TextOverflow.ellipsis,
        ),
        actions: [
          if (file != null)
            IconButton(
              tooltip: 'Unduh',
              onPressed: _saving ? null : _save,
              icon: _saving
                  ? const SizedBox.square(
                      dimension: 18,
                      child: CircularProgressIndicator(strokeWidth: 2),
                    )
                  : const Icon(Icons.download_outlined),
            ),
        ],
      ),
      body: _loading
          ? Center(
              child: Column(
                mainAxisSize: MainAxisSize.min,
                children: [
                  const CircularProgressIndicator(),
                  const SizedBox(height: 16),
                  Text(
                    'Menyiapkan pratinjau…',
                    style: theme.textTheme.bodyMedium?.copyWith(
                      color: AppColors.muted,
                    ),
                  ),
                ],
              ),
            )
          : _error != null
          ? Center(
              child: Padding(
                padding: const EdgeInsets.all(24),
                child: Column(
                  mainAxisSize: MainAxisSize.min,
                  children: [
                    Text(
                      '$_error',
                      textAlign: TextAlign.center,
                      style: theme.textTheme.bodyLarge,
                    ),
                    const SizedBox(height: 16),
                    FilledButton(
                      onPressed: _fetch,
                      child: const Text('Coba lagi'),
                    ),
                  ],
                ),
              ),
            )
          : pdf
          ? Column(
              crossAxisAlignment: CrossAxisAlignment.stretch,
              children: [
                Padding(
                  padding: const EdgeInsets.fromLTRB(16, 10, 16, 0),
                  child: Align(
                    alignment: Alignment.centerLeft,
                    child: Container(
                      padding: const EdgeInsets.symmetric(
                        horizontal: 10,
                        vertical: 4,
                      ),
                      decoration: BoxDecoration(
                        color: AppColors.blueSoft,
                        borderRadius: BorderRadius.circular(8),
                      ),
                      child: Text(
                        'Pratinjau',
                        style: theme.textTheme.labelMedium?.copyWith(
                          color: AppColors.navyDeep,
                          fontWeight: FontWeight.w600,
                        ),
                      ),
                    ),
                  ),
                ),
                Expanded(
                  child: Padding(
                    padding: const EdgeInsets.fromLTRB(12, 8, 12, 16),
                    child: DecoratedBox(
                      decoration: BoxDecoration(
                        color: Colors.white,
                        borderRadius: BorderRadius.circular(12),
                        border: Border.all(color: AppColors.outline),
                        boxShadow: [
                          BoxShadow(
                            color: AppColors.navyDeep.withValues(alpha: 0.06),
                            blurRadius: 16,
                            offset: const Offset(0, 6),
                          ),
                        ],
                      ),
                      child: ClipRRect(
                        borderRadius: BorderRadius.circular(12),
                        child: Column(
                          children: [
                            Container(
                              width: double.infinity,
                              padding: const EdgeInsets.symmetric(
                                horizontal: 14,
                                vertical: 10,
                              ),
                              decoration: const BoxDecoration(
                                color: AppColors.blueSoft,
                                border: Border(
                                  bottom: BorderSide(color: AppColors.outline),
                                ),
                              ),
                              child: Text(
                                file.fileName,
                                maxLines: 1,
                                overflow: TextOverflow.ellipsis,
                                style: theme.textTheme.labelMedium?.copyWith(
                                  color: AppColors.navyDeep,
                                ),
                              ),
                            ),
                            Expanded(
                              child: PdfViewer.data(
                                Uint8List.fromList(file.bytes),
                                sourceName:
                                    '${file.fileName}-${file.bytes.length}',
                              ),
                            ),
                          ],
                        ),
                      ),
                    ),
                  ),
                ),
              ],
            )
          : _NonPdfBody(file: file!, onSave: _saving ? null : _save),
    );
  }
}

class _NonPdfBody extends StatelessWidget {
  const _NonPdfBody({required this.file, required this.onSave});

  final DownloadedFile file;
  final VoidCallback? onSave;

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    return Center(
      child: Padding(
        padding: const EdgeInsets.all(24),
        child: Column(
          mainAxisSize: MainAxisSize.min,
          children: [
            Container(
              padding: const EdgeInsets.all(18),
              decoration: BoxDecoration(
                color: AppColors.blueSoft,
                borderRadius: BorderRadius.circular(16),
              ),
              child: const Icon(
                Icons.description_outlined,
                size: 40,
                color: AppColors.navy,
              ),
            ),
            const SizedBox(height: 16),
            Text(
              'Pratinjau langsung hanya untuk PDF.',
              textAlign: TextAlign.center,
              style: theme.textTheme.titleMedium?.copyWith(
                fontWeight: FontWeight.w600,
              ),
            ),
            const SizedBox(height: 8),
            Text(
              'Server mengirim ${file.fileName}. Unduh lalu buka di aplikasi Word, '
              'atau pasang LibreOffice di server agar pratinjau PDF tersedia.',
              textAlign: TextAlign.center,
              style: theme.textTheme.bodyMedium?.copyWith(color: AppColors.muted),
            ),
            const SizedBox(height: 20),
            FilledButton.icon(
              onPressed: onSave,
              icon: const Icon(Icons.download_outlined, size: 18),
              label: const Text('Unduh berkas'),
            ),
          ],
        ),
      ),
    );
  }
}
