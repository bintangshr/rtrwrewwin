import 'package:flutter/material.dart';
import 'package:go_router/go_router.dart';

import '../../../../app/app_router.dart';
import '../../../../app/app_services.dart';
import '../../../../core/format/validators.dart';
import '../../../../core/network/api_exception.dart';
import '../../../../core/theme/app_colors.dart';
import '../../../../core/widgets/form_parts.dart';
import '../widgets/auth_card.dart';

class ForgotPasswordScreen extends StatefulWidget {
  const ForgotPasswordScreen({super.key});

  @override
  State<ForgotPasswordScreen> createState() => _ForgotPasswordScreenState();
}

class _ForgotPasswordScreenState extends State<ForgotPasswordScreen> {
  final _formKey = GlobalKey<FormState>();
  final _phone = TextEditingController();
  bool _busy = false;
  String? _error;
  String? _sent;

  @override
  void dispose() {
    _phone.dispose();
    super.dispose();
  }

  Future<void> _submit() async {
    if (_busy || !_formKey.currentState!.validate()) return;
    setState(() {
      _busy = true;
      _error = null;
    });
    try {
      final message = await AppScope.of(
        context,
      ).account.forgotPassword(_phone.text);
      if (mounted) setState(() => _sent = message);
    } on ApiException catch (e) {
      if (mounted) setState(() => _error = e.message);
    } finally {
      if (mounted) setState(() => _busy = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      backgroundColor: AppColors.blueSurface,
      appBar: AppBar(title: const Text('Lupa password')),
      body: AuthCard(
        showLogo: false,
        title: 'Atur ulang password',
        subtitle:
            'Permintaan diteruskan ke pengurus RT. Pengurus akan memberi password baru, '
            'dan Anda wajib menggantinya saat masuk.',
        children: [
          if (_sent != null) ...[
            NoticeBanner(
              icon: Icons.check_circle_outline,
              background: AppColors.successSoft,
              foreground: AppColors.success,
              message: _sent!,
            ),
            const SizedBox(height: 16),
            FilledButton(
              onPressed: () => context.go(AppRoutes.login),
              child: const Text('Kembali ke halaman masuk'),
            ),
          ] else ...[
            if (_error != null) ...[
              FormErrorBanner(message: _error!),
              const SizedBox(height: 14),
            ],
            Form(
              key: _formKey,
              child: TextFormField(
                controller: _phone,
                keyboardType: TextInputType.phone,
                validator: Validators.phone,
                onFieldSubmitted: (_) => _submit(),
                decoration: const InputDecoration(
                  labelText: 'No. HP terdaftar',
                  hintText: '0812xxxxxxxx',
                  prefixIcon: Icon(Icons.phone_outlined),
                ),
              ),
            ),
            const SizedBox(height: 16),
            SubmitButton(
              label: 'Kirim permintaan',
              busy: _busy,
              onPressed: _submit,
            ),
          ],
        ],
      ),
    );
  }
}
