import 'package:flutter/material.dart';

import '../files/file_actions.dart';
import '../format/formatters.dart';
import '../network/api_client.dart';
import '../theme/app_colors.dart';
import 'form_parts.dart';

Future<UploadSource?> chooseUploadSource(
  BuildContext context, {
  bool allowPdf = false,
}) => showModalBottomSheet<UploadSource>(
  context: context,
  showDragHandle: true,
  builder: (context) => SafeArea(
    child: Column(
      mainAxisSize: MainAxisSize.min,
      children: [
        ListTile(
          leading: const Icon(Icons.photo_camera_outlined),
          title: const Text('Ambil foto'),
          onTap: () => Navigator.pop(context, UploadSource.camera),
        ),
        ListTile(
          leading: const Icon(Icons.photo_library_outlined),
          title: const Text('Pilih dari galeri'),
          onTap: () => Navigator.pop(context, UploadSource.gallery),
        ),
        ListTile(
          leading: const Icon(Icons.folder_open_outlined),
          title: Text(allowPdf ? 'Pilih berkas (foto/PDF)' : 'Pilih berkas'),
          onTap: () => Navigator.pop(context, UploadSource.files),
        ),
      ],
    ),
  ),
);

/// Daftar lampiran yang dipilih + tombol tambah, dengan batas jumlah & ukuran dari server.
class AttachmentPicker extends StatelessWidget {
  const AttachmentPicker({
    super.key,
    required this.files,
    required this.onChanged,
    required this.maxFiles,
    required this.label,
    this.allowPdf = false,
  });

  final List<UploadFile> files;
  final ValueChanged<List<UploadFile>> onChanged;
  final int maxFiles;
  final String label;
  final bool allowPdf;

  Future<void> _add(BuildContext context) async {
    final source = await chooseUploadSource(context, allowPdf: allowPdf);
    if (source == null) return;
    final result = await pickUploadFiles(
      maxFiles: maxFiles - files.length,
      allowPdf: allowPdf,
      source: source,
    );
    if (!context.mounted) return;
    if (result.warning != null) showSnack(context, result.warning!);
    if (result.files.isNotEmpty) onChanged([...files, ...result.files]);
  }

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        Text(label, style: theme.textTheme.titleMedium),
        const SizedBox(height: 4),
        Text(
          '${allowPdf ? 'JPG, PNG, atau PDF' : 'JPG atau PNG'}. Paling banyak $maxFiles berkas, maks. 5 MB per berkas.',
          style: theme.textTheme.labelMedium?.copyWith(color: AppColors.muted),
        ),
        const SizedBox(height: 8),
        for (var i = 0; i < files.length; i++)
          ListTile(
            contentPadding: EdgeInsets.zero,
            leading: Icon(
              files[i].name.toLowerCase().endsWith('.pdf')
                  ? Icons.picture_as_pdf_outlined
                  : Icons.image_outlined,
              color: AppColors.navy,
            ),
            title: Text(files[i].name, overflow: TextOverflow.ellipsis),
            subtitle: Text(formatFileSize(files[i].size)),
            trailing: IconButton(
              tooltip: 'Hapus ${files[i].name}',
              onPressed: () => onChanged([...files]..removeAt(i)),
              icon: const Icon(Icons.close),
            ),
          ),
        if (files.length < maxFiles)
          OutlinedButton.icon(
            onPressed: () => _add(context),
            icon: const Icon(Icons.attach_file, size: 18),
            label: const Text('Tambah lampiran'),
          ),
      ],
    );
  }
}
