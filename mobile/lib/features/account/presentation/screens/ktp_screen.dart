import 'package:flutter/material.dart';

import '../../../../app/app_services.dart';
import '../../../../app/leave_page.dart';
import '../../../../core/files/file_actions.dart';
import '../../../../core/network/api_exception.dart';
import '../../../../core/theme/app_colors.dart';
import '../../../../core/widgets/app_states.dart';
import '../../../../core/widgets/attachment_picker.dart';
import '../../../../core/widgets/auth_image.dart';
import '../../../../core/widgets/form_parts.dart';
import '../../../../core/widgets/page_heading.dart';
import '../../../../core/widgets/status_chip.dart';

const _ktpPath = '/warga/household/ktp';

class KtpScreen extends StatefulWidget {
  const KtpScreen({super.key});

  @override
  State<KtpScreen> createState() => _KtpScreenState();
}

class _KtpScreenState extends State<KtpScreen> {
  bool _busy = false;
  String? _error;
  int _version = 0;
  bool _saved = false;
  String? _uploadedName;

  Future<void> _upload() async {
    final household = SessionScope.of(context).profile?.household;
    if (household == null) return;
    final hasKtp = household.hasKtp;
    final source = await chooseUploadSource(context);
    if (source == null || !mounted) return;
    final picked = await pickUploadFiles(
      maxFiles: 1,
      single: true,
      source: source,
    );
    if (!mounted) return;
    if (picked.warning != null) showSnack(context, picked.warning!);
    if (picked.files.isEmpty) return;
    if (hasKtp) {
      final replace = await confirmAction(
        context,
        title: 'Ganti foto KTP?',
        message:
            'Foto KTP lama akan diganti dengan ${picked.files.single.name}.',
        confirmLabel: 'Ganti foto',
      );
      if (!replace || !mounted) return;
    }
    setState(() {
      _busy = true;
      _error = null;
    });
    try {
      final services = AppScope.of(context);
      final session = SessionScope.of(context);
      final updated = await services.account.uploadKtp(picked.files.single);
      AuthImage.evict(_ktpPath);
      session.updateHousehold(updated);
      if (!mounted) return;
      AppScope.of(context).dataChanged.ping();
      setState(() {
        _version++;
        _saved = true;
        _uploadedName = picked.files.single.name;
      });
    } on ApiException catch (e) {
      if (mounted) setState(() => _error = e.message);
    } finally {
      if (mounted) setState(() => _busy = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    final household = SessionScope.of(context).profile?.household;
    if (household == null) return const SizedBox.shrink();
    final hasKtp = household.hasKtp;
    final isFirst = ModalRoute.of(context)?.isFirst ?? true;
    return PopScope<bool>(
      canPop: !_busy && !isFirst,
      onPopInvokedWithResult: (didPop, _) async {
        if (didPop || _busy) return;
        await leavePage(context, result: _saved);
      },
      child: Scaffold(
        appBar: AppBar(
          title: const Text('Foto KTP'),
          actions: [
            TextButton(
              onPressed: _busy
                  ? null
                  : () => leavePage(context, result: _saved),
              child: const Text('Selesai'),
            ),
          ],
        ),
        body: DockedForm(
          action: Column(
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              SubmitButton(
                label: hasKtp ? 'Ganti foto KTP' : 'Unggah foto KTP',
                icon: Icons.upload_file_outlined,
                busy: _busy,
                onPressed: _upload,
              ),
              const SizedBox(height: 8),
              Text(
                'Format JPG atau PNG, maksimal 5 MB.',
                textAlign: TextAlign.center,
                style: Theme.of(context).textTheme.labelMedium,
              ),
              if (_saved) ...[
                const SizedBox(height: 12),
                OutlinedButton(
                  onPressed: _busy
                      ? null
                      : () => leavePage(context, result: true),
                  child: const Text('Selesai'),
                ),
              ],
            ],
          ),
          children: [
            const PageHeading(
              kicker: 'DOKUMEN',
              title: 'Foto KTP kepala keluarga',
              subtitle:
                  'Dipakai pengurus RT untuk memverifikasi data dan surat. Hanya pengurus '
                  'berwenang yang bisa melihatnya. Lokasi foto dihapus otomatis.',
            ),
            const SizedBox(height: 16),
            if (_error != null) ...[
              FormErrorBanner(message: _error!),
              const SizedBox(height: 12),
            ],
            if (_saved) ...[
              const NoticeBanner(
                icon: Icons.check_circle_outline,
                background: AppColors.successSoft,
                foreground: AppColors.success,
                message:
                    'Foto KTP berhasil disimpan dan siap diperiksa pengurus RT.',
              ),
              if (_uploadedName != null) ...[
                const SizedBox(height: 6),
                Text(
                  'Berkas: $_uploadedName',
                  textAlign: TextAlign.center,
                  style: Theme.of(context).textTheme.labelMedium,
                ),
              ],
              const SizedBox(height: 12),
            ],
            if (hasKtp)
              SectionCard(
                children: [
                  Row(
                    children: [
                      const Expanded(
                        child: Text(
                          'Foto KTP tersimpan',
                          style: TextStyle(fontWeight: FontWeight.w700),
                        ),
                      ),
                      StatusChip(
                        label: _saved ? 'Baru' : 'Tersedia',
                        tone: StatusTone.success,
                      ),
                    ],
                  ),
                  const SizedBox(height: 12),
                  AuthImage(
                    key: ValueKey(_version),
                    path: _ktpPath,
                    height: 220,
                    fit: BoxFit.contain,
                    semanticLabel: 'Foto KTP kepala keluarga',
                  ),
                ],
              )
            else
              const NoticeBanner(
                icon: Icons.badge_outlined,
                message:
                    'Belum ada foto KTP. Pastikan foto jelas, tidak terpotong, dan tidak silau.',
              ),
          ],
        ),
      ),
    );
  }
}
