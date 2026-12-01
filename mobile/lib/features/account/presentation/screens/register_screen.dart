import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:go_router/go_router.dart';

import '../../../../app/app_router.dart';
import '../../../../app/app_services.dart';
import '../../../../core/format/validators.dart';
import '../../../../core/network/api_exception.dart';
import '../../../../core/theme/app_colors.dart';
import '../../../../core/widgets/async_view.dart';
import '../../../../core/widgets/form_parts.dart';
import '../../domain/account_models.dart';
import '../widgets/auth_card.dart';

class RegisterScreen extends StatefulWidget {
  const RegisterScreen({super.key});

  @override
  State<RegisterScreen> createState() => _RegisterScreenState();
}

class _RegisterScreenState extends State<RegisterScreen> {
  final _formKey = GlobalKey<FormState>();
  final _name = TextEditingController();
  final _nik = TextEditingController();
  final _phone = TextEditingController();
  final _password = TextEditingController();
  final _confirm = TextEditingController();
  String? _rtId;
  bool _agreed = false;
  bool _busy = false;
  ApiException? _error;

  @override
  void dispose() {
    for (final c in [_name, _nik, _phone, _password, _confirm]) {
      c.dispose();
    }
    super.dispose();
  }

  String? _fieldError(String path) => _error?.fieldErrors[path];

  Future<void> _submit() async {
    if (_busy || !_formKey.currentState!.validate()) return;
    if (!_agreed) {
      setState(
        () => _error = const ApiException(
          code: 'CONSENT',
          message: 'Centang pernyataan data benar sebelum mendaftar.',
        ),
      );
      return;
    }
    setState(() {
      _busy = true;
      _error = null;
    });
    try {
      await SessionScope.of(context).register(
        headName: _name.text.trim(),
        nik: Validators.digitsOnly(_nik.text),
        phone: _phone.text,
        rtId: _rtId!,
        password: _password.text,
      );
    } on ApiException catch (e) {
      if (mounted) setState(() => _error = e);
    } finally {
      if (mounted) setState(() => _busy = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    final account = AppScope.of(context).account;
    final blocked = _error?.code == 'REGISTRATION_NOT_ALLOWED';
    return Scaffold(
      backgroundColor: AppColors.blueSurface,
      appBar: AppBar(title: const Text('Registrasi Mandiri')),
      body: AsyncView<RtChoices>(
        load: account.rtChoices,
        builder: (context, choices, _) => AuthCard(
          showLogo: false,
          badge: 'Pendaftaran Warga Baru / Pengontrak',
          title: 'Registrasi Warga Baru RW 08',
          subtitle:
              'Satu akun untuk satu Kartu Keluarga di ${choices.rwName}. '
              'Siapkan No. KK 16 digit dan foto KTP. '
              'Pengurus RT memeriksa data sebelum surat & SOS aktif.',
          children: [
            if (_error != null) ...[
              FormErrorBanner(message: _error!.message),
              if (blocked) ...[
                const SizedBox(height: 12),
                SubmitButton(
                  label: 'Masuk ke akun',
                  icon: Icons.login_rounded,
                  busy: false,
                  onPressed: () => context.go(AppRoutes.login),
                ),
                const SizedBox(height: 10),
                OutlinedButton(
                  onPressed: () => context.go(AppRoutes.forgotPassword),
                  style: OutlinedButton.styleFrom(
                    minimumSize: const Size(48, 52),
                    foregroundColor: AppColors.navy,
                    side: const BorderSide(color: AppColors.outline),
                    shape: RoundedRectangleBorder(
                      borderRadius: BorderRadius.circular(AppColors.radiusCta),
                    ),
                  ),
                  child: const Text('Lupa password'),
                ),
              ],
              const SizedBox(height: 14),
            ],
            if (!blocked)
              Form(
                key: _formKey,
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.stretch,
                  children: [
                    TextFormField(
                      controller: _name,
                      textCapitalization: TextCapitalization.words,
                      textInputAction: TextInputAction.next,
                      autofillHints: const [AutofillHints.name],
                      validator: (v) =>
                          Validators.length(v, 'Nama', min: 2, max: 100),
                      decoration: InputDecoration(
                        labelText: 'Nama kepala keluarga',
                        helperText: 'Sesuai KTP',
                        errorText: _fieldError('headName'),
                      ),
                    ),
                    const SizedBox(height: 14),
                    TextFormField(
                      controller: _nik,
                      keyboardType: TextInputType.number,
                      textInputAction: TextInputAction.next,
                      maxLength: 16,
                      inputFormatters: [
                        FilteringTextInputFormatter.digitsOnly,
                      ],
                      validator: Validators.nik,
                      decoration: InputDecoration(
                        labelText: 'NIK kepala keluarga',
                        helperText: '16 digit sesuai KTP',
                        counterText: '',
                        errorText: _fieldError('nik'),
                      ),
                    ),
                    const SizedBox(height: 14),
                    TextFormField(
                      controller: _phone,
                      keyboardType: TextInputType.phone,
                      textInputAction: TextInputAction.next,
                      autofillHints: const [AutofillHints.telephoneNumber],
                      validator: Validators.phone,
                      decoration: InputDecoration(
                        labelText: 'No. HP (WhatsApp)',
                        hintText: '0812xxxxxxxx',
                        errorText: _fieldError('phone'),
                      ),
                    ),
                    const SizedBox(height: 14),
                    DropdownButtonFormField<String>(
                      initialValue: _rtId,
                      isExpanded: true,
                      decoration: InputDecoration(
                        labelText: 'RT tempat tinggal',
                        errorText: _fieldError('rtId'),
                      ),
                      items: [
                        for (final rt in choices.rts)
                          DropdownMenuItem(value: rt.id, child: Text(rt.label)),
                      ],
                      validator: (v) => v == null ? 'Pilih RT Anda.' : null,
                      onChanged: (v) => setState(() => _rtId = v),
                    ),
                    const SizedBox(height: 14),
                    PasswordField(
                      controller: _password,
                      label: 'Password',
                      autofillHints: const [AutofillHints.newPassword],
                      textInputAction: TextInputAction.next,
                      validator: Validators.newPassword,
                      errorText: _fieldError('password'),
                    ),
                    const SizedBox(height: 4),
                    Text(
                      'Minimal 8 karakter, berisi huruf dan angka.',
                      style: Theme.of(context).textTheme.labelMedium,
                    ),
                    const SizedBox(height: 14),
                    PasswordField(
                      controller: _confirm,
                      label: 'Ulangi password',
                      textInputAction: TextInputAction.done,
                      validator: (v) =>
                          v != _password.text ? 'Password tidak sama.' : null,
                    ),
                    const SizedBox(height: 10),
                    CheckboxListTile(
                      value: _agreed,
                      contentPadding: EdgeInsets.zero,
                      controlAffinity: ListTileControlAffinity.leading,
                      onChanged: (v) => setState(() => _agreed = v ?? false),
                      title: const Text(
                        'Data yang saya isi benar, dan saya setuju data dipakai '
                        'pengurus RT/RW untuk layanan warga.',
                      ),
                    ),
                    const SizedBox(height: 12),
                    SubmitButton(
                      label: 'Daftar akun warga',
                      icon: Icons.person_add_alt_1,
                      busy: _busy,
                      onPressed: _submit,
                    ),
                    const SizedBox(height: 8),
                    TextButton(
                      onPressed: () => context.go(AppRoutes.login),
                      child: const Text('Sudah punya akun? Masuk ke Sistem'),
                    ),
                  ],
                ),
              ),
          ],
        ),
      ),
    );
  }
}
