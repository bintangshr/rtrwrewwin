import 'package:flutter/foundation.dart';
import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:go_router/go_router.dart';

import '../../../../app/app_router.dart';
import '../../../../app/app_services.dart';
import '../../../../core/format/validators.dart';
import '../../../../core/network/api_exception.dart';
import '../../../../core/theme/app_colors.dart';
import '../../../../core/widgets/form_parts.dart';
import '../widgets/auth_card.dart';

class LoginScreen extends StatefulWidget {
  const LoginScreen({super.key, this.linking = false});

  /// Dari mode pengurus: tautkan akun warga tanpa pindah tampilan.
  final bool linking;

  @override
  State<LoginScreen> createState() => _LoginScreenState();
}

class _LoginScreenState extends State<LoginScreen> {
  final _formKey = GlobalKey<FormState>();
  final _identifier = TextEditingController();
  final _password = TextEditingController();
  bool _busy = false;
  ApiException? _error;

  @override
  void dispose() {
    _identifier.dispose();
    _password.dispose();
    super.dispose();
  }

  Future<void> _submit() async {
    if (_busy || !_formKey.currentState!.validate()) return;
    setState(() {
      _busy = true;
      _error = null;
    });
    try {
      await SessionScope.of(
        context,
      ).login(_identifier.text, _password.text, switchTo: !widget.linking);
      TextInput.finishAutofillContext();
      if (widget.linking && mounted) {
        showSnack(
          context,
          'Akun warga terhubung. Tombol & notifikasi darurat aktif.',
        );
        if (context.canPop()) context.pop();
      }
    } on ApiException catch (e) {
      if (mounted) setState(() => _error = e);
    } finally {
      if (mounted) setState(() => _busy = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    final linking = widget.linking;
    final notice = linking ? null : SessionScope.of(context).notice;
    final error = _error;
    final theme = Theme.of(context);

    if (linking) {
      return Scaffold(
        backgroundColor: AppColors.blueSurface,
        appBar: AppBar(title: const Text('Hubungkan akun warga')),
        body: AuthCard(
          showLogo: false,
          title: 'Hubungkan akun warga',
          subtitle:
              'Masuk dengan akun warga keluarga Anda (No. HP/NIK). Dipakai '
              'untuk tombol darurat dan notifikasi darurat; tampilan '
              'tetap mode pengurus.',
          children: _formChildren(
            theme,
            linking: true,
            notice: notice,
            error: error,
          ),
        ),
      );
    }

    return Scaffold(
      backgroundColor: AppColors.blueSurface,
      body: AuthCard(
        title: 'Sistem Digital RW 08 Rewwin',
        subtitle: 'Perumahan Wisma Waru Indah, Waru – Sidoarjo',
        badge: 'Portal Resmi Kependudukan Digital RW 08',
        roleSwitcher: _RoleTabs(
          selected: 0,
          onWarga: () {},
          onPengurus: kIsWeb ? null : () => context.push(AppRoutes.staffLogin),
        ),
        children: _formChildren(
          theme,
          linking: false,
          notice: notice,
          error: error,
        ),
      ),
    );
  }

  List<Widget> _formChildren(
    ThemeData theme, {
    required bool linking,
    required String? notice,
    required ApiException? error,
  }) {
    return [
      if (notice != null && error == null) ...[
        NoticeBanner(message: notice),
        const SizedBox(height: 14),
      ],
      if (error != null) ...[
        FormErrorBanner(message: error.message),
        if (error.code == 'REGISTRATION_REJECTED' && !linking)
          Align(
            alignment: Alignment.centerRight,
            child: TextButton(
              onPressed: () => context.go(AppRoutes.register),
              child: const Text('Daftar ulang'),
            ),
          ),
        const SizedBox(height: 14),
      ],
      AutofillGroup(
        child: Form(
          key: _formKey,
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              TextFormField(
                controller: _identifier,
                keyboardType: TextInputType.number,
                textInputAction: TextInputAction.next,
                autofillHints: const [AutofillHints.username],
                validator: Validators.identifier,
                decoration: const InputDecoration(
                  labelText: 'No. WhatsApp terdaftar',
                  hintText: '0812xxxxxxxx (lebih andal daripada NIK)',
                  prefixIcon: Icon(Icons.badge_outlined),
                ),
              ),
              const SizedBox(height: 14),
              PasswordField(
                controller: _password,
                label: 'Password',
                autofillHints: const [AutofillHints.password],
                textInputAction: TextInputAction.done,
                onSubmitted: (_) => _submit(),
                validator: (v) => Validators.required(v, 'Kata sandi'),
              ),
            ],
          ),
        ),
      ),
      if (!linking) ...[
        const SizedBox(height: 4),
        Align(
          alignment: Alignment.centerRight,
          child: TextButton(
            onPressed: () => context.push(AppRoutes.forgotPassword),
            child: const Text('Lupa password?'),
          ),
        ),
      ],
      const SizedBox(height: 8),
      SubmitButton(
        label: linking ? 'Hubungkan' : 'Masuk ke Sistem',
        icon: linking ? Icons.link : Icons.login,
        busy: _busy,
        onPressed: _submit,
      ),
      if (linking) ...[
        const SizedBox(height: 12),
        Text(
          'Lupa password akun warga? Atur ulang dari halaman masuk warga.',
          style: theme.textTheme.bodySmall,
          textAlign: TextAlign.center,
        ),
      ] else ...[
        const SizedBox(height: 16),
        DecoratedBox(
          decoration: BoxDecoration(
            color: AppColors.surfaceContainerLow,
            borderRadius: BorderRadius.circular(AppColors.radiusCard),
            border: AppColors.cardBorder,
          ),
          child: Padding(
            padding: const EdgeInsets.all(14),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.stretch,
              children: [
                Row(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Container(
                      width: 40,
                      height: 40,
                      decoration: const BoxDecoration(
                        color: AppColors.redSoft,
                        shape: BoxShape.circle,
                      ),
                      child: const Icon(
                        Icons.person_add_alt_1,
                        color: AppColors.red,
                        size: 22,
                      ),
                    ),
                    const SizedBox(width: 12),
                    Expanded(
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          Text(
                            'Belum terdaftar sebagai warga RW 08?',
                            style: theme.textTheme.titleSmall?.copyWith(
                              fontWeight: FontWeight.w700,
                            ),
                          ),
                          const SizedBox(height: 4),
                          Text(
                            'Warga baru atau pengontrak: daftar akun dulu, '
                            'lalu lengkapi data KK & foto KTP setelah masuk.',
                            style: theme.textTheme.bodySmall?.copyWith(
                              color: AppColors.muted,
                              height: 1.35,
                            ),
                          ),
                        ],
                      ),
                    ),
                  ],
                ),
                const SizedBox(height: 12),
                SizedBox(
                  height: 48,
                  child: OutlinedButton.icon(
                    onPressed: () => context.push(AppRoutes.register),
                    icon: const Icon(Icons.app_registration_outlined, size: 20),
                    label: const Text('Registrasi mandiri'),
                    style: OutlinedButton.styleFrom(
                      foregroundColor: AppColors.navy,
                      side: const BorderSide(color: AppColors.navy, width: 1.5),
                      shape: RoundedRectangleBorder(
                        borderRadius: BorderRadius.circular(
                          AppColors.radiusCta,
                        ),
                      ),
                    ),
                  ),
                ),
              ],
            ),
          ),
        ),
      ],
    ];
  }
}

class _RoleTabs extends StatelessWidget {
  const _RoleTabs({
    required this.selected,
    required this.onWarga,
    required this.onPengurus,
  });

  final int selected;
  final VoidCallback onWarga;
  final VoidCallback? onPengurus;

  @override
  Widget build(BuildContext context) {
    return DecoratedBox(
      decoration: BoxDecoration(
        color: AppColors.surfaceContainerLow,
        borderRadius: BorderRadius.circular(AppColors.radiusCard),
        boxShadow: AppColors.cardShadow,
      ),
      child: Padding(
        padding: const EdgeInsets.all(8),
        child: Column(
          children: [
            DecoratedBox(
              decoration: BoxDecoration(
                color: AppColors.surfaceContainer,
                borderRadius: BorderRadius.circular(AppColors.radiusCta),
              ),
              child: Padding(
                padding: const EdgeInsets.all(4),
                child: Row(
                  children: [
                    Expanded(
                      child: _RoleChip(
                        label: 'Warga',
                        icon: Icons.groups_outlined,
                        selected: selected == 0,
                        onTap: onWarga,
                      ),
                    ),
                    Expanded(
                      child: _RoleChip(
                        label: 'Pengurus',
                        icon: Icons.admin_panel_settings_outlined,
                        selected: selected == 1,
                        onTap: onPengurus,
                      ),
                    ),
                    Expanded(
                      child: _RoleChip(
                        label: 'Satpam',
                        icon: Icons.security_outlined,
                        selected: false,
                        onTap: () => context.push(AppRoutes.staffLogin),
                      ),
                    ),
                  ],
                ),
              ),
            ),
            const SizedBox(height: 10),
            Row(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                const Icon(Icons.info_outline, size: 20, color: AppColors.navy),
                const SizedBox(width: 8),
                Expanded(
                  child: Text(
                    selected == 0
                        ? 'Masuk dengan NIK KTP (16 Digit) atau Nomor WhatsApp '
                              'yang telah terverifikasi di buku kependudukan RT Anda.'
                        : 'Masuk dengan akun dashboard pengurus RT/RW.',
                    style: Theme.of(
                      context,
                    ).textTheme.labelSmall?.copyWith(color: AppColors.muted),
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

class _RoleChip extends StatelessWidget {
  const _RoleChip({
    required this.label,
    required this.icon,
    required this.selected,
    required this.onTap,
  });

  final String label;
  final IconData icon;
  final bool selected;
  final VoidCallback? onTap;

  @override
  Widget build(BuildContext context) {
    final fg = selected ? Colors.white : AppColors.muted;
    return Material(
      color: selected ? AppColors.navy : Colors.transparent,
      borderRadius: BorderRadius.circular(AppColors.radiusCta),
      child: InkWell(
        onTap: onTap,
        borderRadius: BorderRadius.circular(AppColors.radiusCta),
        child: Padding(
          padding: const EdgeInsets.symmetric(vertical: 10, horizontal: 6),
          child: Row(
            mainAxisAlignment: MainAxisAlignment.center,
            children: [
              Icon(icon, size: 16, color: fg),
              const SizedBox(width: 4),
              Flexible(
                child: Text(
                  label,
                  overflow: TextOverflow.ellipsis,
                  style: Theme.of(context).textTheme.labelMedium?.copyWith(
                    color: fg,
                    fontWeight: FontWeight.w600,
                    fontSize: 12,
                  ),
                ),
              ),
            ],
          ),
        ),
      ),
    );
  }
}
