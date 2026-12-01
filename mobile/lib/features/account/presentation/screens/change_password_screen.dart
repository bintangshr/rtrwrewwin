import 'package:flutter/material.dart';
import 'package:go_router/go_router.dart';

import '../../../../app/app_router.dart';
import '../../../../app/app_services.dart';
import '../../../../core/format/validators.dart';
import '../../../../core/network/api_exception.dart';
import '../../../../core/widgets/form_parts.dart';
import '../widgets/auth_card.dart';

/// Dipakai untuk ganti password biasa dan wajib ganti password awal (`mustChangePassword`).
class ChangePasswordScreen extends StatefulWidget {
  const ChangePasswordScreen({super.key});

  @override
  State<ChangePasswordScreen> createState() => _ChangePasswordScreenState();
}

class _ChangePasswordScreenState extends State<ChangePasswordScreen> {
  final _formKey = GlobalKey<FormState>();
  final _current = TextEditingController();
  final _next = TextEditingController();
  final _confirm = TextEditingController();
  bool _busy = false;
  ApiException? _error;

  @override
  void dispose() {
    _current.dispose();
    _next.dispose();
    _confirm.dispose();
    super.dispose();
  }

  Future<void> _submit(bool forced) async {
    if (_busy || !_formKey.currentState!.validate()) return;
    setState(() {
      _busy = true;
      _error = null;
    });
    try {
      await SessionScope.of(context).changePassword(_current.text, _next.text);
      if (!mounted) return;
      showSnack(context, 'Password berhasil diganti.');
      forced ? context.go(AppRoutes.home) : context.pop();
    } on ApiException catch (e) {
      if (mounted) setState(() => _error = e);
    } finally {
      if (mounted) setState(() => _busy = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    final session = SessionScope.of(context);
    final forced = session.mustChangePassword;
    return PopScope(
      canPop: !forced,
      child: Scaffold(
        appBar: AppBar(
          automaticallyImplyLeading: !forced,
          title: const Text('Ganti password'),
        ),
        body: AuthCard(
          showLogo: false,
          title: forced ? 'Buat password baru' : 'Ganti password',
          subtitle: forced
              ? 'Isi “Password awal” dengan password yang baru diberikan pengurus, lalu buat password pribadi Anda.'
              : 'Perangkat lain yang masuk dengan akun ini akan dikeluarkan.',
          children: [
            if (_error != null) ...[
              FormErrorBanner(message: _error!.message),
              const SizedBox(height: 14),
            ],
            Form(
              key: _formKey,
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.stretch,
                children: [
                  PasswordField(
                    controller: _current,
                    label: forced ? 'Password awal' : 'Password saat ini',
                    autofillHints: const [AutofillHints.password],
                    textInputAction: TextInputAction.next,
                    validator: (v) => Validators.required(v, 'Password'),
                    errorText: _error?.fieldErrors['currentPassword'],
                  ),
                  const SizedBox(height: 14),
                  PasswordField(
                    controller: _next,
                    label: 'Password baru',
                    autofillHints: const [AutofillHints.newPassword],
                    textInputAction: TextInputAction.next,
                    validator: (v) {
                      final base = Validators.newPassword(v);
                      if (base != null) return base;
                      return v == _current.text
                          ? 'Password baru harus berbeda.'
                          : null;
                    },
                    errorText: _error?.fieldErrors['newPassword'],
                  ),
                  const SizedBox(height: 14),
                  PasswordField(
                    controller: _confirm,
                    label: 'Ulangi password baru',
                    textInputAction: TextInputAction.done,
                    onSubmitted: (_) => _submit(forced),
                    validator: (v) =>
                        v != _next.text ? 'Password tidak sama.' : null,
                  ),
                ],
              ),
            ),
            const SizedBox(height: 18),
            SubmitButton(
              label: 'Simpan password',
              busy: _busy,
              onPressed: () => _submit(forced),
            ),
            if (forced) ...[
              const SizedBox(height: 8),
              TextButton(
                onPressed: session.logout,
                child: const Text('Keluar'),
              ),
            ],
          ],
        ),
      ),
    );
  }
}
