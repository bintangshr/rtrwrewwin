import 'dart:typed_data';

import 'package:file_picker/file_picker.dart';
import 'package:image_picker/image_picker.dart';

import '../network/api_client.dart';

const maxUploadBytes = 5 * 1024 * 1024;

class PickResult {
  const PickResult(this.files, {this.warning});

  final List<UploadFile> files;
  final String? warning;
}

enum UploadSource { camera, gallery, files }

/// Foto kamera/galeri diperkecil dulu supaya muat di batas 5 MB dan hemat kuota.
const _photoMaxSide = 1920.0;
const _photoQuality = 80;

/// Pilih JPG/PNG (dan PDF bila [allowPdf]). Batas ukuran default [maxUploadBytes] (5 MB).
Future<PickResult> pickUploadFiles({
  required int maxFiles,
  bool allowPdf = false,
  bool single = false,
  UploadSource source = UploadSource.files,
  int? maxBytes,
  bool pdfOnly = false,
}) async {
  final limit = maxBytes ?? maxUploadBytes;
  final extensions = pdfOnly
      ? ['pdf']
      : ['jpg', 'jpeg', 'png', if (allowPdf) 'pdf'];
  final picked = await _pick(source, extensions, single || maxFiles == 1);

  final files = <UploadFile>[];
  final warnings = <String>[];
  for (final file in picked) {
    if (files.length >= maxFiles) {
      warnings.add('Maksimal $maxFiles berkas.');
      break;
    }
    final ext = file.extension?.toLowerCase();
    if (ext == null || !extensions.contains(ext)) {
      warnings.add(
        '${file.name} bukan ${pdfOnly
            ? 'PDF'
            : allowPdf
            ? 'JPG/PNG/PDF'
            : 'JPG/PNG'}.',
      );
      continue;
    }
    final bytes = await file.readAsBytes();
    if (bytes.length > limit) {
      final mb = (limit / (1024 * 1024)).round();
      warnings.add('${file.name} lebih dari $mb MB.');
      continue;
    }
    files.add(UploadFile(name: file.name, bytes: bytes));
  }
  return PickResult(
    files,
    warning: warnings.isEmpty ? null : warnings.join(' '),
  );
}

typedef _Picked = ({
  String name,
  String? extension,
  Future<Uint8List> Function() readAsBytes,
});

Future<List<_Picked>> _pick(
  UploadSource source,
  List<String> extensions,
  bool single,
) async {
  if (source == UploadSource.files) {
    final picked = single
        ? [
            ?await FilePicker.pickFile(
              type: FileType.custom,
              allowedExtensions: extensions,
            ),
          ]
        : await FilePicker.pickFiles(
            type: FileType.custom,
            allowedExtensions: extensions,
          );
    return [
      for (final f in picked)
        (name: f.name, extension: f.extension, readAsBytes: f.readAsBytes),
    ];
  }
  final picker = ImagePicker();
  final List<XFile> images;
  if (source == UploadSource.camera || single) {
    final image = await picker.pickImage(
      source: source == UploadSource.camera
          ? ImageSource.camera
          : ImageSource.gallery,
      maxWidth: _photoMaxSide,
      maxHeight: _photoMaxSide,
      imageQuality: _photoQuality,
    );
    images = [?image];
  } else {
    images = await picker.pickMultiImage(
      maxWidth: _photoMaxSide,
      maxHeight: _photoMaxSide,
      imageQuality: _photoQuality,
    );
  }
  return [
    for (final x in images)
      (
        name: x.name,
        extension: x.name.contains('.') ? x.name.split('.').last : null,
        readAsBytes: x.readAsBytes,
      ),
  ];
}

/// Simpan berkas unduhan. Android/iOS membuka dialog simpan; web mengunduh lewat browser.
Future<bool> saveDownloadedFile(DownloadedFile file) async {
  final uri = await FilePicker.saveFile(
    fileName: file.fileName,
    bytes: file.bytes,
    mimeType: file.contentType,
  );
  return uri != null;
}
