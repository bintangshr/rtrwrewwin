import 'package:flutter/material.dart';

import '../../../app/app_services.dart';
import '../../../app/leave_page.dart';
import '../../../core/format/validators.dart';
import '../../../core/network/api_client.dart';
import '../../../core/network/api_exception.dart';
import '../../../core/widgets/app_states.dart';
import '../../../core/widgets/async_view.dart';
import '../../../core/widgets/attachment_picker.dart';
import '../../../core/widgets/form_parts.dart';
import '../../../core/widgets/page_heading.dart';
import '../domain/complaint_models.dart';

class ComplaintFormScreen extends StatelessWidget {
  const ComplaintFormScreen({super.key});

  @override
  Widget build(BuildContext context) {
    final repo = AppScope.of(context).complaints;
    return Scaffold(
      appBar: AppBar(title: const Text('Kirim ke pengurus')),
      body: AsyncView<ComplaintCatalog>(
        load: repo.catalog,
        builder: (context, catalog, _) => _ComplaintForm(catalog: catalog),
      ),
    );
  }
}

class _ComplaintForm extends StatefulWidget {
  const _ComplaintForm({required this.catalog});

  final ComplaintCatalog catalog;

  @override
  State<_ComplaintForm> createState() => _ComplaintFormState();
}

class _ComplaintFormState extends State<_ComplaintForm> {
  final _formKey = GlobalKey<FormState>();
  final _title = TextEditingController();
  final _description = TextEditingController();
  final _location = TextEditingController();
  String? _type;
  String? _category;
  List<UploadFile> _photos = [];
  bool _busy = false;
  bool _dirty = false;
  bool _leaving = false;
  ApiException? _error;

  ComplaintType get _selectedType => ComplaintType.parse(_type);

  @override
  void dispose() {
    _title.dispose();
    _description.dispose();
    _location.dispose();
    super.dispose();
  }

  Future<void> _submit() async {
    if (_busy || !_formKey.currentState!.validate()) return;
    if (_type == null) return;
    setState(() {
      _busy = true;
      _error = null;
    });
    try {
      await AppScope.of(context).complaints.submit(
        type: _type!,
        category: _selectedType.needsCategory ? _category : null,
        title: _title.text,
        description: _description.text,
        location: _selectedType.needsCategory ? _location.text : null,
        photos: _selectedType.needsCategory ? _photos : const [],
      );
      if (!mounted) return;
      setState(() {
        _leaving = true;
        _dirty = false;
        _busy = false;
      });
      await leavePage(context, result: true);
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
      message: 'Isian yang belum dikirim akan hilang.',
      confirmLabel: 'Buang',
      destructive: true,
    );
  }

  @override
  Widget build(BuildContext context) {
    final fieldErrors = _error?.fieldErrors ?? const {};
    final isReport = _type != null && _selectedType.needsCategory;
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
            label: 'Kirim',
            icon: Icons.send_outlined,
            busy: _busy,
            onPressed: _submit,
          ),
          children: [
            const PageHeading(
              kicker: 'MASUKAN',
              title: 'Apa yang ingin disampaikan?',
              subtitle:
                  'Kritik, saran, atau laporan ke pengurus. Untuk darurat, pakai tombol darurat.',
            ),
            const SizedBox(height: 16),
            if (_error != null) ...[
              FormErrorBanner(message: _error!.message),
              const SizedBox(height: 14),
            ],
            SectionCard(
              children: [
                DropdownButtonFormField<String>(
                  initialValue: _type,
                  isExpanded: true,
                  decoration: InputDecoration(
                    labelText: 'Jenis',
                    errorText: fieldErrors['type'],
                  ),
                  items: [
                    for (final t in widget.catalog.types)
                      DropdownMenuItem(value: t.value, child: Text(t.label)),
                  ],
                  validator: (v) => v == null ? 'Pilih jenis masukan.' : null,
                  onChanged: (v) => setState(() {
                    _type = v;
                    if (!_selectedType.needsCategory) {
                      _category = null;
                      _photos = [];
                      _location.clear();
                    }
                    _dirty = true;
                  }),
                ),
                if (isReport) ...[
                  const SizedBox(height: 14),
                  DropdownButtonFormField<String>(
                    initialValue: _category,
                    isExpanded: true,
                    decoration: InputDecoration(
                      labelText: 'Kategori laporan',
                      errorText: fieldErrors['category'],
                    ),
                    items: [
                      for (final c in widget.catalog.categories)
                        DropdownMenuItem(value: c.value, child: Text(c.label)),
                    ],
                    validator: (v) => isReport && v == null
                        ? 'Pilih kategori laporan.'
                        : null,
                    onChanged: (v) => setState(() {
                      _category = v;
                      _dirty = true;
                    }),
                  ),
                ],
                const SizedBox(height: 14),
                TextFormField(
                  controller: _title,
                  onChanged: (_) => setState(() => _dirty = true),
                  maxLength: 120,
                  textCapitalization: TextCapitalization.sentences,
                  validator: (v) =>
                      Validators.length(v, 'Judul', min: 5, max: 120),
                  decoration: InputDecoration(
                    labelText: 'Judul',
                    hintText: isReport
                        ? 'Mis. Lampu jalan blok C mati'
                        : 'Mis. Pelayanan surat terlalu lama',
                    errorText: fieldErrors['title'],
                  ),
                ),
                const SizedBox(height: 6),
                TextFormField(
                  controller: _description,
                  onChanged: (_) => setState(() => _dirty = true),
                  maxLines: 5,
                  maxLength: 2000,
                  textCapitalization: TextCapitalization.sentences,
                  validator: (v) =>
                      Validators.length(v, 'Keterangan', min: 10, max: 2000),
                  decoration: InputDecoration(
                    labelText: 'Keterangan',
                    alignLabelWithHint: true,
                    errorText: fieldErrors['description'],
                  ),
                ),
                if (isReport) ...[
                  const SizedBox(height: 6),
                  TextFormField(
                    controller: _location,
                    onChanged: (_) => setState(() => _dirty = true),
                    maxLength: 120,
                    decoration: InputDecoration(
                      labelText: 'Lokasi (opsional)',
                      hintText: 'Mis. depan rumah C-12',
                      errorText: fieldErrors['location'],
                    ),
                  ),
                ],
              ],
            ),
            if (isReport) ...[
              const SizedBox(height: 14),
              SectionCard(
                children: [
                  AttachmentPicker(
                    label: 'Foto (opsional)',
                    files: _photos,
                    maxFiles: 3,
                    onChanged: (files) => setState(() {
                      _photos = files;
                      _dirty = true;
                    }),
                  ),
                ],
              ),
            ],
          ],
        ),
      ),
    );
  }
}
