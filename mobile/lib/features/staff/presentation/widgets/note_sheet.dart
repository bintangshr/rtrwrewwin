import 'package:flutter/material.dart';

import '../../../../core/network/api_client.dart';
import '../../../../core/theme/app_colors.dart';
import '../../../../core/widgets/attachment_picker.dart';

typedef NoteResult = ({String note, List<UploadFile> photos});

/// Lembar bawah untuk catatan aksi (kembalikan, tolak, selesaikan).
/// Mengembalikan null bila dibatalkan.
Future<NoteResult?> showNoteSheet(
  BuildContext context, {
  required String title,
  required String message,
  required String label,
  required String confirmLabel,
  int minLength = 5,
  bool destructive = false,
  int maxPhotos = 0,
  int maxLength = 1000,
}) => showModalBottomSheet<NoteResult>(
  context: context,
  isScrollControlled: true,
  showDragHandle: true,
  builder: (context) => _NoteSheet(
    title: title,
    message: message,
    label: label,
    confirmLabel: confirmLabel,
    minLength: minLength,
    destructive: destructive,
    maxPhotos: maxPhotos,
    maxLength: maxLength,
  ),
);

class _NoteSheet extends StatefulWidget {
  const _NoteSheet({
    required this.title,
    required this.message,
    required this.label,
    required this.confirmLabel,
    required this.minLength,
    required this.destructive,
    required this.maxPhotos,
    required this.maxLength,
  });

  final String title;
  final String message;
  final String label;
  final String confirmLabel;
  final int minLength;
  final bool destructive;
  final int maxPhotos;
  final int maxLength;

  @override
  State<_NoteSheet> createState() => _NoteSheetState();
}

class _NoteSheetState extends State<_NoteSheet> {
  final _formKey = GlobalKey<FormState>();
  final _note = TextEditingController();
  List<UploadFile> _photos = const [];

  @override
  void dispose() {
    _note.dispose();
    super.dispose();
  }

  void _submit() {
    if (!_formKey.currentState!.validate()) return;
    Navigator.of(context).pop((note: _note.text.trim(), photos: _photos));
  }

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    final optional = widget.minLength == 0;
    return Padding(
      padding: EdgeInsets.fromLTRB(
        18,
        0,
        18,
        16 + MediaQuery.viewInsetsOf(context).bottom,
      ),
      child: DecoratedBox(
        decoration: BoxDecoration(
          color: Colors.white,
          borderRadius: const BorderRadius.vertical(
            top: Radius.circular(AppColors.radiusCard),
          ),
          border: Border.all(color: AppColors.outline.withValues(alpha: 0.55)),
          boxShadow: AppColors.cardShadow,
        ),
        child: Padding(
          padding: const EdgeInsets.fromLTRB(20, 8, 20, 20),
          child: Form(
        key: _formKey,
        child: SingleChildScrollView(
          child: Column(
            mainAxisSize: MainAxisSize.min,
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              Text(widget.title, style: theme.textTheme.titleLarge),
              const SizedBox(height: 6),
              Text(widget.message, style: theme.textTheme.bodyMedium),
              const SizedBox(height: 16),
              TextFormField(
                controller: _note,
                autofocus: true,
                minLines: 3,
                maxLines: 6,
                maxLength: widget.maxLength,
                textCapitalization: TextCapitalization.sentences,
                decoration: InputDecoration(
                  labelText: optional
                      ? '${widget.label} (opsional)'
                      : widget.label,
                  alignLabelWithHint: true,
                ),
                validator: (v) {
                  final text = v?.trim() ?? '';
                  if (optional) return null;
                  if (text.length < widget.minLength) {
                    return '${widget.label} minimal ${widget.minLength} karakter.';
                  }
                  return null;
                },
              ),
              if (widget.maxPhotos > 0) ...[
                const SizedBox(height: 8),
                AttachmentPicker(
                  files: _photos,
                  onChanged: (files) => setState(() => _photos = files),
                  maxFiles: widget.maxPhotos,
                  label: 'Foto bukti (opsional)',
                ),
              ],
              const SizedBox(height: 16),
              SizedBox(
                height: 50,
                child: FilledButton(
                  style: FilledButton.styleFrom(
                    backgroundColor: widget.destructive
                        ? AppColors.error
                        : AppColors.navy,
                    foregroundColor: Colors.white,
                    shape: RoundedRectangleBorder(
                      borderRadius: BorderRadius.circular(AppColors.radiusCta),
                    ),
                  ),
                  onPressed: _submit,
                  child: Text(widget.confirmLabel),
                ),
              ),
              const SizedBox(height: 8),
              TextButton(
                onPressed: () => Navigator.of(context).pop(),
                child: const Text('Batal'),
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
