import 'dart:typed_data';

import 'package:file_picker/file_picker.dart';
import 'package:flutter/material.dart';
import 'package:go_router/go_router.dart';

import '../../../app/app_services.dart';
import '../../../core/network/api_client.dart';
import '../../../core/network/api_exception.dart';
import '../../../core/theme/app_colors.dart';
import '../../../core/widgets/form_parts.dart';
import '../../../core/widgets/page_heading.dart';
import '../../announcements/domain/announcement_models.dart';
import '../domain/staff_models.dart';

class StaffAnnouncementCreateScreen extends StatefulWidget {
  const StaffAnnouncementCreateScreen({super.key});

  @override
  State<StaffAnnouncementCreateScreen> createState() =>
      _StaffAnnouncementCreateScreenState();
}

class _StaffAnnouncementCreateScreenState
    extends State<StaffAnnouncementCreateScreen> {
  final _title = TextEditingController();
  final _body = TextEditingController();
  AnnouncementCategory _category = AnnouncementCategory.general;
  UploadFile? _image;
  bool _busy = false;
  String? _error;

  @override
  void dispose() {
    _title.dispose();
    _body.dispose();
    super.dispose();
  }

  Future<void> _pickImage() async {
    final file = await FilePicker.pickFile(
      type: FileType.custom,
      allowedExtensions: const ['png', 'jpg', 'jpeg'],
    );
    if (file == null) return;
    final bytes = await file.readAsBytes();
    if (bytes.isEmpty) return;
    if (bytes.length > 5 * 1024 * 1024) {
      setState(() => _error = 'Gambar maksimal 5 MB.');
      return;
    }
    final lower = file.name.toLowerCase();
    final name = lower.endsWith('.png') ||
            lower.endsWith('.jpg') ||
            lower.endsWith('.jpeg')
        ? file.name
        : '${file.name}.jpg';
    setState(() {
      _image = UploadFile(name: name, bytes: Uint8List.fromList(bytes));
      _error = null;
    });
  }

  Future<void> _submit() async {
    final title = _title.text.trim();
    final body = _body.text.trim();
    if (title.length < 3) {
      setState(() => _error = 'Judul minimal 3 karakter.');
      return;
    }
    if (body.length < 5) {
      setState(() => _error = 'Isi minimal 5 karakter.');
      return;
    }
    setState(() {
      _busy = true;
      _error = null;
    });
    final profile = SessionScope.of(context).staff;
    final repo = AppScope.of(context).staff;
    try {
      await repo.createAnnouncement(
        title: title,
        body: body,
        category: _category.code,
        targetAll: profile?.role == StaffRole.rw,
        image: _image,
      );
      if (!mounted) return;
      AppScope.of(context).dataChanged.ping();
      context.pop(true);
    } on ApiException catch (e) {
      if (mounted) setState(() => _error = e.message);
    } finally {
      if (mounted) setState(() => _busy = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    final profile = SessionScope.of(context).staff;
    final isRt = profile?.role == StaffRole.rt;
    return Scaffold(
      appBar: AppBar(title: const Text('Buat pengumuman')),
      body: DockedForm(
        action: SubmitButton(
          label: 'Terbitkan',
          icon: Icons.send_outlined,
          busy: _busy,
          onPressed: _submit,
        ),
        children: [
            PageHeading(
              kicker: 'PENGUMUMAN',
              title: isRt ? 'Untuk warga RT Anda' : 'Terbitkan pengumuman',
              subtitle: isRt
                  ? 'Otomatis dikirim ke warga RT ${profile?.rtCode ?? ''}.'
                  : 'Default: semua RT. Untuk pilihan RT spesifik, pakai dashboard web.',
            ),
            const SizedBox(height: 16),
            if (_error != null) ...[
              FormErrorBanner(message: _error!),
              const SizedBox(height: 12),
            ],
            SectionCard(
              children: [
                TextFormField(
                  controller: _title,
                  textInputAction: TextInputAction.next,
                  decoration: const InputDecoration(labelText: 'Judul'),
                ),
                const SizedBox(height: 12),
                TextFormField(
                  controller: _body,
                  maxLines: 6,
                  decoration: const InputDecoration(labelText: 'Isi'),
                ),
                const SizedBox(height: 12),
                DropdownButtonFormField<AnnouncementCategory>(
                  initialValue: _category,
                  decoration: const InputDecoration(labelText: 'Kategori'),
                  items: [
                    for (final c in AnnouncementCategory.values)
                      DropdownMenuItem(value: c, child: Text(c.label)),
                  ],
                  onChanged: _busy
                      ? null
                      : (v) {
                          if (v != null) setState(() => _category = v);
                        },
                ),
                const SizedBox(height: 14),
                OutlinedButton.icon(
                  onPressed: _busy ? null : _pickImage,
                  icon: const Icon(Icons.image_outlined),
                  label: Text(
                    _image == null ? 'Tambah gambar (opsional)' : 'Ganti gambar',
                  ),
                ),
                if (_image != null) ...[
                  const SizedBox(height: 8),
                  Text(
                    _image!.name,
                    style: Theme.of(context).textTheme.bodySmall?.copyWith(
                      color: AppColors.muted,
                    ),
                  ),
                ],
              ],
            ),
          ],
        ),
    );
  }
}
