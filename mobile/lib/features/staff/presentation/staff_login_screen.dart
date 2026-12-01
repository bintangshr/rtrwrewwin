import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:go_router/go_router.dart';

import '../../../app/app_router.dart';
import '../../../app/app_services.dart';
import '../../../core/format/validators.dart';
import '../../../core/network/api_exception.dart';
import '../../../core/theme/app_colors.dart';
import '../../../core/widgets/form_parts.dart';
import '../../account/presentation/widgets/auth_card.dart';

/// Masuk dengan akun pengurus yang sama seperti di dashboard web.
class StaffLoginScreen extends StatefulWidget {
  const StaffLoginScreen({super.key});

  @override
  State<StaffLoginScreen> createState() => _StaffLoginScreenState();
}

class _StaffLoginScreenState extends State<StaffLoginScreen> {
  final _formKey = GlobalKey<FormState>();
  final _identifier = TextEditingController();
  final _password = TextEditingController();
  bool _busy = false;
  bool _satpam = false;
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
      ).loginStaff(_identifier.text, _password.text);
      TextInput.finishAutofillContext();
    } on ApiException catch (e) {
      if (mounted) setState(() => _error = e);
    } finally {
      if (mounted) setState(() => _busy = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    final error = _error;
    return Scaffold(
      backgroundColor: AppColors.blueSurface,
      body: AuthCard(
        title: 'Sistem Digital RW 08 Rewwin',
        subtitle: 'Perumahan Wisma Waru Indah, Waru – Sidoarjo',
        badge: 'Portal Resmi Kependudukan Digital RW 08',
        roleSwitcher: DecoratedBox(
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
                          child: _StaffRoleChip(
                            label: 'Warga',
                            icon: Icons.groups_outlined,
                            selected: false,
                            onTap: () => context.canPop()
                                ? context.pop()
                                : context.go(AppRoutes.login),
                          ),
                        ),
                        Expanded(
                          child: _StaffRoleChip(
                            label: 'Pengurus',
                            icon: Icons.admin_panel_settings_outlined,
                            selected: !_satpam,
                            onTap: _satpam
                                ? () => setState(() => _satpam = false)
                                : null,
                          ),
                        ),
                        Expanded(
                          child: _StaffRoleChip(
                            label: 'Satpam',
                            icon: Icons.security_outlined,
                            selected: _satpam,
                            onTap: _satpam
                                ? null
                                : () => setState(() => _satpam = true),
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
                    const Icon(
                      Icons.info_outline,
                      size: 20,
                      color: AppColors.navy,
                    ),
                    const SizedBox(width: 8),
                    Expanded(
                      child: Text(
                        _satpam
                            ? 'Satpam masuk dengan No. HP dan password dari PIC Keamanan.'
                            : 'Masuk dengan akun dashboard pengurus RT/RW untuk '
                                  'verifikasi surat, pengaduan, dan darurat.',
                        style: Theme.of(context).textTheme.labelSmall?.copyWith(
                          color: AppColors.muted,
                        ),
                      ),
                    ),
                  ],
                ),
              ],
            ),
          ),
        ),
        children: [
          if (error != null) ...[
            FormErrorBanner(message: error.message),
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
                    textInputAction: TextInputAction.next,
                    autofillHints: const [AutofillHints.username],
                    autocorrect: false,
                    validator: (v) => Validators.required(
                      v,
                      _satpam ? 'No. HP' : 'Username/No. HP',
                    ),
                    decoration: InputDecoration(
                      labelText: _satpam ? 'No. HP' : 'Username atau No. HP',
                      prefixIcon: Icon(
                        _satpam ? Icons.phone_outlined : Icons.badge_outlined,
                      ),
                    ),
                  ),
                  const SizedBox(height: 14),
                  PasswordField(
                    controller: _password,
                    label: 'Password',
                    autofillHints: const [AutofillHints.password],
                    textInputAction: TextInputAction.done,
                    onSubmitted: (_) => _submit(),
                    validator: (v) => Validators.required(v, 'Password'),
                  ),
                ],
              ),
            ),
          ),
          const SizedBox(height: 20),
          SubmitButton(
            label: 'Masuk ke Sistem',
            icon: Icons.login,
            busy: _busy,
            onPressed: _submit,
          ),
          const SizedBox(height: 12),
          OutlinedButton(
            onPressed: () =>
                context.canPop() ? context.pop() : context.go(AppRoutes.login),
            child: const Text('Saya warga, kembali'),
          ),
          const SizedBox(height: 8),
          Text(
            'Lupa password? Minta Admin RW mengatur ulang lewat dashboard.',
            textAlign: TextAlign.center,
            style: Theme.of(
              context,
            ).textTheme.bodySmall?.copyWith(color: AppColors.muted),
          ),
        ],
      ),
    );
  }
}

class _StaffRoleChip extends StatelessWidget {
  const _StaffRoleChip({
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
