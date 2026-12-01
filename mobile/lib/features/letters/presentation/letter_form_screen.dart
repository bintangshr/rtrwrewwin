import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:go_router/go_router.dart';

import '../../../app/app_router.dart';
import '../../../app/app_services.dart';
import '../../../app/leave_page.dart';
import '../../../core/network/api_client.dart';
import '../../../core/network/api_exception.dart';
import '../../../core/theme/app_colors.dart';
import '../../../core/widgets/app_states.dart';
import '../../../core/widgets/async_view.dart';
import '../../../core/widgets/attachment_picker.dart';
import '../../../core/widgets/form_parts.dart';
import '../../../core/widgets/page_heading.dart';
import '../../account/presentation/widgets/date_field.dart';
import '../domain/letter_models.dart';
import 'widgets/letter_tracker.dart';

const _maxAttachments = 3;

class _FormData {
  const _FormData(this.templates, this.letter);

  final List<LetterTemplate> templates;
  final Letter? letter;
}

/// Ajukan surat baru, atau perbaiki & ajukan ulang bila [reviseId] diisi.
class LetterFormScreen extends StatelessWidget {
  const LetterFormScreen({super.key, this.reviseId});

  final String? reviseId;

  @override
  Widget build(BuildContext context) {
    final repo = AppScope.of(context).letters;
    return Scaffold(
      appBar: AppBar(
        title: Text(reviseId == null ? 'Ajukan surat' : 'Perbaiki surat'),
      ),
      body: AsyncView<_FormData>(
        load: () async {
          final letter = reviseId == null ? null : await repo.detail(reviseId!);
          return _FormData(await repo.templates(), letter);
        },
        builder: (context, data, _) => data.letter?.canEdit == false
            ? const AppEmptyState(
                icon: Icons.lock_outline,
                title: 'Surat tidak bisa diubah',
                message:
                    'Surat ini sudah diproses pengurus sehingga tidak bisa diperbaiki lagi.',
              )
            : _LetterForm(templates: data.templates, revising: data.letter),
      ),
    );
  }
}

class _LetterForm extends StatefulWidget {
  const _LetterForm({required this.templates, this.revising});

  final List<LetterTemplate> templates;
  final Letter? revising;

  @override
  State<_LetterForm> createState() => _LetterFormState();
}

class _LetterFormState extends State<_LetterForm> {
  final _formKey = GlobalKey<FormState>();
  final _controllers = <String, TextEditingController>{};
  final _dates = <String, String?>{};
  LetterTemplate? _template;
  List<UploadFile> _files = [];
  bool _busy = false;
  bool _dirty = false;
  bool _leaving = false;
  ApiException? _error;

  bool get _revising => widget.revising != null;

  @override
  void initState() {
    super.initState();
    final revising = widget.revising;
    if (revising != null) {
      _template =
          widget.templates
              .where((t) => t.id == revising.templateId)
              .firstOrNull ??
          LetterTemplate(
            id: revising.templateId,
            name: revising.templateName,
            description: null,
            fields: revising.fields.map((f) => f.field).toList(),
          );
      _bind(_template!, revising.values);
    } else if (widget.templates.length == 1) {
      _template = widget.templates.single;
      _bind(_template!, const {});
    }
  }

  @override
  void dispose() {
    for (final c in _controllers.values) {
      c.dispose();
    }
    super.dispose();
  }

  void _bind(LetterTemplate template, Map<String, String> values) {
    for (final c in _controllers.values) {
      c.dispose();
    }
    _controllers.clear();
    _dates.clear();
    for (final field in template.fields) {
      if (field.type == FieldType.date) {
        _dates[field.key] = values[field.key];
      } else {
        _controllers[field.key] = TextEditingController(
          text: values[field.key],
        );
      }
    }
  }

  Map<String, String> _values() => {
    for (final e in _controllers.entries)
      if (e.value.text.trim().isNotEmpty) e.key: e.value.text.trim(),
    for (final e in _dates.entries)
      if (e.value != null) e.key: e.value!,
  };

  Future<void> _submit() async {
    if (_busy || _template == null || !_formKey.currentState!.validate()) {
      return;
    }
    setState(() {
      _busy = true;
      _error = null;
    });
    final repo = AppScope.of(context).letters;
    try {
      final letter = _revising
          ? await repo.resubmit(
              id: widget.revising!.id,
              data: _values(),
              files: _files,
            )
          : await repo.submit(
              templateId: _template!.id,
              data: _values(),
              files: _files,
            );
      if (!mounted) return;
      showSnack(
        context,
        _revising
            ? 'Perbaikan terkirim. Surat kembali diperiksa pengurus.'
            : 'Surat ${letter.code} terkirim. Status: ${letterHeadline(letter)}.',
      );
      setState(() {
        _leaving = true;
        _dirty = false;
        _busy = false;
      });
      await WidgetsBinding.instance.endOfFrame;
      if (!mounted) return;
      if (_revising) {
        await leavePage(context, result: true);
      } else {
        context.pushReplacement('/letters/${letter.id}?submitted=1');
      }
    } on ApiException catch (e) {
      if (mounted) setState(() => _error = e);
    } finally {
      if (mounted && !_leaving) setState(() => _busy = false);
    }
  }

  Future<bool> _confirmDiscard() async {
    if (!_dirty) return true;
    return confirmAction(
      context,
      title: 'Buang isian?',
      message: 'Isian surat dan lampiran yang belum dikirim akan hilang.',
      confirmLabel: 'Buang',
      destructive: true,
    );
  }

  String? _validate(TemplateField field, String? value) {
    final v = value?.trim() ?? '';
    if (field.required && v.isEmpty) return '${field.label} wajib diisi.';
    if (field.maxLength != null && v.length > field.maxLength!) {
      return 'Maksimal ${field.maxLength} karakter.';
    }
    if (field.type == FieldType.number &&
        v.isNotEmpty &&
        num.tryParse(v) == null) {
      return '${field.label} harus berupa angka.';
    }
    return null;
  }

  Widget _fieldInput(TemplateField field) {
    final serverError =
        _error?.fieldErrors[field.key] ??
        _error?.fieldErrors['data.${field.key}'];
    final label = field.required ? field.label : '${field.label} (opsional)';
    if (field.type == FieldType.date) {
      return DateField(
        label: label,
        value: _dates[field.key],
        onChanged: (v) => setState(() {
          _dates[field.key] = v;
          _dirty = true;
        }),
        validator: (_) => _validate(field, _dates[field.key]),
        errorText: serverError,
      );
    }
    return TextFormField(
      controller: _controllers[field.key],
      maxLines: field.type == FieldType.textarea ? 4 : 1,
      maxLength: field.maxLength,
      keyboardType: field.type == FieldType.number
          ? TextInputType.number
          : TextInputType.text,
      inputFormatters: field.type == FieldType.number
          ? [FilteringTextInputFormatter.allow(RegExp(r'[0-9.-]'))]
          : null,
      textCapitalization: TextCapitalization.sentences,
      onChanged: (_) => setState(() => _dirty = true),
      validator: (v) => _validate(field, v),
      decoration: InputDecoration(
        labelText: label,
        alignLabelWithHint: field.type == FieldType.textarea,
        errorText: serverError,
      ),
    );
  }

  @override
  Widget build(BuildContext context) {
    final error = _error;
    if (widget.templates.isEmpty && !_revising) {
      return const Center(
        child: AppEmptyState(
          icon: Icons.description_outlined,
          scene: BrandSceneKind.letters,
          title: 'Belum ada jenis surat',
          message:
              'Pengurus RW belum mengaktifkan jenis surat. Coba lagi nanti.',
        ),
      );
    }
    return PopScope(
      canPop: _leaving || (!_busy && !_dirty),
      onPopInvokedWithResult: (didPop, _) async {
        if (didPop || _busy || _leaving) return;
        if (await _confirmDiscard() && context.mounted) {
          setState(() {
            _leaving = true;
            _dirty = false;
          });
          await leavePage(context);
        }
      },
      child: Form(
        key: _formKey,
        child: DockedForm(
          action: SubmitButton(
            label: _revising ? 'Kirim perbaikan' : 'Kirim pengajuan',
            icon: Icons.send_outlined,
            busy: _busy,
            onPressed: _submit,
          ),
          children: [
            PageHeading(
              kicker: _revising ? 'PERBAIKAN' : 'PENGAJUAN BARU',
              title: _revising
                  ? widget.revising!.templateName
                  : 'Pilih jenis surat',
              subtitle: _revising
                  ? 'Perbaiki isian sesuai catatan pengurus, lalu kirim ulang.'
                  : 'Data kepala keluarga dan alamat diambil otomatis dari data KK Anda.',
            ),
            const SizedBox(height: 16),
            if (_revising && widget.revising!.note != null) ...[
              NoticeBanner(
                icon: Icons.edit_note,
                background: AppColors.primaryFixed,
                foreground: AppColors.navy,
                message: 'Catatan pengurus: ${widget.revising!.note}',
              ),
              const SizedBox(height: 14),
            ],
            if (error != null) ...[
              FormErrorBanner(message: error.message),
              if (error.code == 'HOUSEHOLD_INCOMPLETE')
                Align(
                  alignment: Alignment.centerRight,
                  child: TextButton(
                    onPressed: () {
                      final missing =
                          AppScope.of(
                            context,
                          ).session.profile?.household?.missing ??
                          const [];
                      final ktpOnly =
                          missing.length == 1 && missing.first.key == 'ktp';
                      context.push(
                        ktpOnly ? AppRoutes.ktp : AppRoutes.household,
                      );
                    },
                    child: const Text('Lengkapi data keluarga'),
                  ),
                ),
              const SizedBox(height: 14),
            ],
            SectionCard(
              children: [
                if (!_revising) ...[
                  DropdownButtonFormField<String>(
                    initialValue: _template?.id,
                    isExpanded: true,
                    decoration: const InputDecoration(labelText: 'Jenis surat'),
                    items: [
                      for (final t in widget.templates)
                        DropdownMenuItem(value: t.id, child: Text(t.name)),
                    ],
                    validator: (v) => v == null ? 'Pilih jenis surat.' : null,
                    onChanged: (id) => setState(() {
                      _template = widget.templates.firstWhere(
                        (t) => t.id == id,
                      );
                      _bind(_template!, const {});
                      _dirty = true;
                    }),
                  ),
                  if (_template?.description != null) ...[
                    const SizedBox(height: 8),
                    Text(
                      _template!.description!,
                      style: Theme.of(
                        context,
                      ).textTheme.bodyMedium?.copyWith(color: AppColors.muted),
                    ),
                  ],
                  if (_template != null && _template!.fields.isNotEmpty)
                    const SizedBox(height: 14),
                ],
                if (_template != null)
                  for (final field in _template!.fields) ...[
                    _fieldInput(field),
                    const SizedBox(height: 14),
                  ],
              ],
            ),
            const SizedBox(height: 14),
            SectionCard(
              children: [
                AttachmentPicker(
                  label: 'Lampiran (opsional)',
                  files: _files,
                  maxFiles: _maxAttachments,
                  allowPdf: true,
                  onChanged: (files) => setState(() {
                    _files = files;
                    _dirty = true;
                  }),
                ),
                if (_revising && widget.revising!.attachments.isNotEmpty) ...[
                  const SizedBox(height: 8),
                  Text(
                    _files.isEmpty
                        ? 'Lampiran lama (${widget.revising!.attachments.length}) tetap dipakai.'
                        : 'Lampiran baru akan menggantikan semua lampiran lama.',
                    style: Theme.of(context).textTheme.labelMedium,
                  ),
                ],
              ],
            ),
          ],
        ),
      ),
    );
  }
}
