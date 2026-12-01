import 'package:flutter/material.dart';
import 'package:go_router/go_router.dart';

import '../../../app/app_services.dart';
import '../../../app/leave_page.dart';
import '../../../core/files/file_actions.dart';
import '../../../core/network/api_client.dart';
import '../../../core/network/api_exception.dart';
import '../../../core/theme/app_colors.dart';
import '../../../core/widgets/app_states.dart';
import '../../../core/widgets/form_parts.dart';
import '../../../core/widgets/page_heading.dart';
import '../domain/letter_models.dart';
import '../domain/letter_progress.dart';

/// Minta TTD atas form PDF eksternal (mis. Disdukcapil); bukan surat dari template RW.
class ExternalLetterFormScreen extends StatefulWidget {
  const ExternalLetterFormScreen({super.key, this.reviseId});

  final String? reviseId;

  @override
  State<ExternalLetterFormScreen> createState() =>
      _ExternalLetterFormScreenState();
}

class _ExternalLetterFormScreenState extends State<ExternalLetterFormScreen> {
  static const _maxBytes = 10 * 1024 * 1024;

  final _note = TextEditingController();
  LetterFlow _flow = LetterFlow.rtRw;
  UploadFile? _file;
  String? _existingName;
  bool _loading = false;
  bool _busy = false;
  bool _locked = false;
  bool _dirty = false;
  bool _leaving = false;
  String? _error;
  Map<String, String> _fieldErrors = const {};

  bool get _revising => widget.reviseId != null;

  @override
  void initState() {
    super.initState();
    if (_revising) _load();
  }

  @override
  void dispose() {
    _note.dispose();
    super.dispose();
  }

  Future<void> _load() async {
    setState(() => _loading = true);
    try {
      final letter = await AppScope.of(
        context,
      ).letters.detail(widget.reviseId!);
      if (!mounted) return;
      if (!letter.canEdit) {
        setState(() {
          _loading = false;
          _locked = true;
        });
        return;
      }
      setState(() {
        _flow = letter.flow ?? LetterFlow.rtRw;
        _note.text = letter.note ?? '';
        _existingName = letter.sourceFileName;
        _loading = false;
      });
    } on ApiException catch (e) {
      if (mounted) {
        setState(() {
          _loading = false;
          _error = e.message;
        });
      }
    }
  }

  Future<void> _pick() async {
    final result = await pickUploadFiles(
      maxFiles: 1,
      single: true,
      pdfOnly: true,
      maxBytes: _maxBytes,
      source: UploadSource.files,
    );
    if (!mounted) return;
    if (result.warning != null) showSnack(context, result.warning!);
    if (result.files.isEmpty) return;
    setState(() {
      _file = result.files.first;
      _dirty = true;
    });
  }

  Future<bool> _confirmDiscard() async {
    if (!_dirty && _file == null && _note.text.trim().isEmpty) return true;
    return confirmAction(
      context,
      title: 'Buang isian?',
      message: 'Berkas dan catatan yang belum dikirim akan hilang.',
      confirmLabel: 'Buang',
      destructive: true,
    );
  }

  Future<void> _submit() async {
    if (_busy) return;
    if (!_revising && _file == null) {
      showSnack(context, 'Pilih berkas PDF terlebih dahulu.');
      return;
    }
    if (_revising && _file == null && _existingName == null) {
      showSnack(context, 'Pilih berkas PDF terlebih dahulu.');
      return;
    }

    final ok = await confirmAction(
      context,
      title: _revising ? 'Ajukan ulang dokumen?' : 'Kirim permintaan TTD?',
      message: _revising
          ? 'PDF akan dikirim ulang ke pengurus sesuai pilihan penandatangan.'
          : 'PDF akan dikirim ke pengurus untuk ditandatangani. '
                'Pastikan form sudah diisi sebelum diunggah.',
      confirmLabel: _revising ? 'Ajukan ulang' : 'Kirim sekarang',
    );
    if (!ok || !mounted) return;

    setState(() {
      _busy = true;
      _error = null;
      _fieldErrors = const {};
    });
    try {
      final repo = AppScope.of(context).letters;
      final Letter letter;
      if (_revising) {
        letter = await repo.resubmitExternal(
          id: widget.reviseId!,
          file: _file,
          note: _note.text,
        );
      } else {
        letter = await repo.submitExternal(
          flow: _flowCode(_flow),
          file: _file!,
          note: _note.text,
        );
      }
      if (!mounted) return;
      setState(() {
        _leaving = true;
        _dirty = false;
        _busy = false;
      });
      await WidgetsBinding.instance.endOfFrame;
      if (!mounted) return;
      context.pushReplacement('/letters/${letter.id}?submitted=1');
    } on ApiException catch (e) {
      if (!mounted) return;
      setState(() {
        _error = e.message;
        _fieldErrors = e.fieldErrors;
      });
    } finally {
      if (mounted && !_leaving) setState(() => _busy = false);
    }
  }

  String _flowCode(LetterFlow f) => switch (f) {
    LetterFlow.rtRw => 'RT_RW',
    LetterFlow.rtOnly => 'RT_ONLY',
    LetterFlow.rwOnly => 'RW_ONLY',
  };

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    if (_locked) {
      return Scaffold(
        appBar: AppBar(title: const Text('Perbaiki dokumen PDF')),
        body: const AppEmptyState(
          icon: Icons.lock_outline,
          title: 'Dokumen tidak bisa diubah',
          message:
              'Permintaan ini sudah diproses pengurus sehingga tidak bisa diperbaiki lagi.',
        ),
      );
    }

    return PopScope(
      canPop: _leaving,
      onPopInvokedWithResult: (didPop, _) async {
        if (didPop || _leaving) return;
        if (await _confirmDiscard() && context.mounted) {
          setState(() {
            _leaving = true;
            _dirty = false;
          });
          await leavePage(context);
        }
      },
      child: Scaffold(
        appBar: AppBar(
          title: Text(_revising ? 'Perbaiki dokumen PDF' : 'TTD dokumen PDF'),
        ),
        body: _loading
            ? const Center(child: AppLoadingState(label: 'Memuat dokumen…'))
            : DockedForm(
                action: SubmitButton(
                  label: _revising ? 'Ajukan ulang' : 'Kirim ke pengurus',
                  icon: Icons.send_outlined,
                  busy: _busy,
                  onPressed: _submit,
                ),
                children: [
                  const PageHeading(
                    kicker: 'DOKUMEN EKSTERNAL',
                    title: 'Minta tanda tangan RT/RW',
                    subtitle:
                        'Untuk form PDF dari Disdukcapil atau instansi lain. '
                        'Isi form dulu, lalu unggah di sini. Bukan surat dari template RW.',
                  ),
                  const SizedBox(height: 16),
                  if (_error != null) ...[
                    FormErrorBanner(message: _error!),
                    const SizedBox(height: 12),
                  ],
                  SectionCard(
                    children: [
                      Text(
                        'Siapa yang menandatangani?',
                        style: theme.textTheme.titleMedium?.copyWith(
                          fontWeight: FontWeight.w600,
                        ),
                      ),
                      const SizedBox(height: 10),
                      SegmentedButton<LetterFlow>(
                        showSelectedIcon: false,
                        segments: const [
                          ButtonSegment(
                            value: LetterFlow.rtRw,
                            label: Text('RT & RW'),
                          ),
                          ButtonSegment(
                            value: LetterFlow.rtOnly,
                            label: Text('RT saja'),
                          ),
                          ButtonSegment(
                            value: LetterFlow.rwOnly,
                            label: Text('RW saja'),
                          ),
                        ],
                        selected: {_flow},
                        onSelectionChanged: _revising
                            ? null
                            : (v) => setState(() {
                                _flow = v.first;
                                _dirty = true;
                              }),
                      ),
                      const SizedBox(height: 6),
                      Text(
                        _revising
                            ? 'Alur penandatangan tidak bisa diubah saat perbaikan.'
                            : switch (_flow) {
                                LetterFlow.rtRw =>
                                  'Ketua RT menandatangani dulu, kemudian RW.',
                                LetterFlow.rtOnly =>
                                  'Cukup tanda tangan Ketua RT.',
                                LetterFlow.rwOnly =>
                                  'Cukup tanda tangan pengurus RW.',
                              },
                        style: theme.textTheme.labelMedium?.copyWith(
                          color: AppColors.muted,
                          height: 1.45,
                        ),
                      ),
                    ],
                  ),
                  const SizedBox(height: 14),
                  SectionCard(
                    children: [
                      Text(
                        'Berkas PDF',
                        style: theme.textTheme.titleMedium?.copyWith(
                          fontWeight: FontWeight.w600,
                        ),
                      ),
                      const SizedBox(height: 6),
                      Text(
                        'PDF maksimal 10 MB dan 20 halaman, tanpa sandi. Pastikan sudah diisi.',
                        style: theme.textTheme.labelMedium?.copyWith(
                          color: AppColors.muted,
                          height: 1.45,
                        ),
                      ),
                      const SizedBox(height: 12),
                      OutlinedButton.icon(
                        onPressed: _busy ? null : _pick,
                        icon: const Icon(Icons.upload_file_outlined),
                        label: Text(
                          _file != null
                              ? _file!.name
                              : _existingName != null
                              ? 'Ganti: $_existingName'
                              : 'Pilih PDF',
                        ),
                      ),
                      if (_fieldErrors['file'] != null)
                        Padding(
                          padding: const EdgeInsets.only(top: 6),
                          child: Text(
                            _fieldErrors['file']!,
                            style: const TextStyle(
                              color: AppColors.error,
                              fontSize: 12,
                            ),
                          ),
                        ),
                      const SizedBox(height: 14),
                      TextFormField(
                        controller: _note,
                        maxLines: 3,
                        maxLength: 500,
                        onChanged: (_) => _dirty = true,
                        decoration: const InputDecoration(
                          labelText: 'Catatan untuk pengurus (opsional)',
                          alignLabelWithHint: true,
                        ),
                      ),
                    ],
                  ),
                ],
              ),
      ),
    );
  }
}
