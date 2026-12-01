import 'package:flutter/material.dart';
import 'package:go_router/go_router.dart';
import 'package:url_launcher/url_launcher.dart';

import '../../../app/app_router.dart';
import '../../../app/app_services.dart';
import '../../../core/format/formatters.dart';
import '../../../core/network/api_exception.dart';
import '../../../core/theme/app_colors.dart';
import '../../../core/widgets/app_states.dart';
import '../../../core/widgets/civic_hold_button.dart';
import '../../../core/widgets/civic_select_chip.dart';
import '../../../core/widgets/form_parts.dart';
import '../../account/domain/account_models.dart';
import '../domain/emergency_models.dart';

/// Kirim peringatan darurat. [staff] = mode pengurus (`POST /emergencies` + lokasi wajib).
class EmergencySendScreen extends StatefulWidget {
  const EmergencySendScreen({super.key, this.staff = false});

  final bool staff;

  @override
  State<EmergencySendScreen> createState() => _EmergencySendScreenState();
}

class _EmergencySendScreenState extends State<EmergencySendScreen> {
  final _formKey = GlobalKey<FormState>();
  final _message = TextEditingController();
  final _location = TextEditingController();
  EmergencyCategory? _category;
  bool _busy = false;
  bool _locationSeeded = false;
  bool _contactsSeeded = false;
  ApiException? _error;
  List<Officer> _officers = const [];

  @override
  void didChangeDependencies() {
    super.didChangeDependencies();
    if (!_contactsSeeded && !widget.staff) {
      _contactsSeeded = true;
      AppScope.of(context).account.rtInfo().then((info) {
        if (!mounted) return;
        setState(() {
          _officers = info.officers
              .where((o) => o.phone != null && o.phone!.isNotEmpty)
              .take(3)
              .toList();
        });
      }).catchError((_) {});
    }
    if (!widget.staff || _locationSeeded) return;
    _locationSeeded = true;
    final hh = SessionScope.of(context).staff?.household;
    if (hh == null) return;
    final warga = SessionScope.of(context).profile?.household;
    final parts = [
      if (warga?.houseNo != null) 'No. ${warga!.houseNo}',
      if (warga?.street != null) warga!.street!,
      if (hh.rtCode != null) hh.rtCode!,
    ];
    if (parts.isNotEmpty) _location.text = parts.join(', ');
  }

  @override
  void dispose() {
    _message.dispose();
    _location.dispose();
    super.dispose();
  }

  Future<void> _send() async {
    final category = _category;
    if (_busy || category == null) return;
    final form = _formKey.currentState;
    if (form == null || !form.validate()) {
      if (!mounted) return;
      showSnack(
        context,
        category.needsMessage
            ? 'Isi keterangan bantuan dulu, lalu tekan & tahan SOS lagi.'
            : widget.staff
                ? 'Lengkapi lokasi kejadian dulu, lalu tekan & tahan SOS lagi.'
                : 'Lengkapi isian yang wajib dulu, lalu tekan & tahan SOS lagi.',
      );
      return;
    }
    final summary = category.needsMessage
        ? _message.text.trim()
        : category.buttonLabel;
    final ok = await confirmAction(
      context,
      title: 'Kirim peringatan darurat?',
      message: widget.staff
          ? '"$summary" di ${_location.text.trim()} akan dikirim ke warga dan pengurus RW (kecuali Anda).'
          : '"$summary" beserta nama dan alamat rumah Anda akan langsung dikirim ke semua warga RW.',
      confirmLabel: 'Kirim sekarang',
      destructive: true,
    );
    if (!ok || !mounted) return;
    setState(() {
      _busy = true;
      _error = null;
    });
    try {
      if (widget.staff) {
        final sent = await AppScope.of(context).staff.createEmergency(
          category,
          message: _message.text,
          location: _location.text,
        );
        if (mounted) {
          _openInstead(context, '/staff/emergencies/${sent.id}?sent=1');
        }
      } else {
        final sent = await AppScope.of(
          context,
        ).emergencies.send(category, message: _message.text);
        if (mounted) _openInstead(context, '/emergencies/${sent.id}?sent=1');
      }
    } on ApiException catch (e) {
      if (mounted) setState(() => _error = e);
    } finally {
      if (mounted) setState(() => _busy = false);
    }
  }

  Future<void> _dial(String phone) async {
    final uri = Uri(scheme: 'tel', path: phone);
    final ok = await launchUrl(uri, mode: LaunchMode.externalApplication);
    if (!ok && mounted) {
      showSnack(context, 'Tidak bisa membuka telepon.');
    }
  }

  String get _locationHint {
    final hh = SessionScope.of(context).profile?.household;
    if (hh == null) return 'Lokasi dari data KK Anda';
    return [
      if (hh.houseNo != null) 'No. ${hh.houseNo}',
      if (hh.street != null) hh.street!,
      hh.rtCode,
      'RW 08',
    ].join(', ');
  }

  @override
  Widget build(BuildContext context) {
    final category = _category;
    final error = _error;
    final theme = Theme.of(context);
    return Scaffold(
      backgroundColor: AppColors.blueSurface,
      appBar: AppBar(
        title: Text(widget.staff ? 'Darurat Pengurus' : 'Darurat SOS'),
      ),
      body: Form(
        key: _formKey,
        child: ListView(
          padding: const EdgeInsets.fromLTRB(
            AppColors.gutterMobile,
            12,
            AppColors.gutterMobile,
            32,
          ),
          children: [
            DecoratedBox(
              decoration: BoxDecoration(
                color: Colors.white,
                borderRadius: BorderRadius.circular(AppColors.radiusCard),
                boxShadow: AppColors.cardShadow,
              ),
              child: Padding(
                padding: const EdgeInsets.all(16),
                child: Row(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Container(
                      width: 48,
                      height: 48,
                      decoration: const BoxDecoration(
                        color: AppColors.redSoft,
                        shape: BoxShape.circle,
                      ),
                      child: const Icon(
                        Icons.security,
                        color: AppColors.red,
                        size: 26,
                      ),
                    ),
                    const SizedBox(width: 12),
                    Expanded(
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          Text(
                            'SIAGA PENUH 24 JAM',
                            style: theme.textTheme.labelSmall?.copyWith(
                              color: AppColors.red,
                              fontWeight: FontWeight.w700,
                              letterSpacing: 0.6,
                            ),
                          ),
                          const SizedBox(height: 4),
                          Text(
                            'Tanggap Darurat RW 08 Rewwin',
                            style: theme.textTheme.titleLarge?.copyWith(
                              color: AppColors.navy,
                              fontWeight: FontWeight.w700,
                            ),
                          ),
                          const SizedBox(height: 4),
                          Text(
                            widget.staff
                                ? 'Belum terkirim sampai Anda tahan tombol SOS. Lokasi kejadian wajib diisi.'
                                : 'Belum terkirim sampai Anda tahan tombol SOS 3 detik. Sinyal ke Pos Induk & pengurus RT.',
                            style: theme.textTheme.bodyMedium?.copyWith(
                              color: AppColors.muted,
                            ),
                          ),
                        ],
                      ),
                    ),
                  ],
                ),
              ),
            ),
            if (!widget.staff) ...[
              const SizedBox(height: 12),
              DecoratedBox(
                decoration: BoxDecoration(
                  color: AppColors.surfaceContainer,
                  borderRadius: BorderRadius.circular(16),
                ),
                child: Padding(
                  padding: const EdgeInsets.symmetric(
                    horizontal: 14,
                    vertical: 12,
                  ),
                  child: Row(
                    children: [
                      const Icon(
                        Icons.my_location,
                        color: AppColors.navy,
                        size: 20,
                      ),
                      const SizedBox(width: 10),
                      Expanded(
                        child: Text(
                          _locationHint,
                          style: theme.textTheme.labelLarge?.copyWith(
                            fontWeight: FontWeight.w600,
                          ),
                        ),
                      ),
                    ],
                  ),
                ),
              ),
            ],
            const SizedBox(height: 14),
            if (error != null) ...[
              _ErrorNotice(error: error, staff: widget.staff),
              const SizedBox(height: 14),
            ],
            DecoratedBox(
              decoration: BoxDecoration(
                color: Colors.white,
                borderRadius: BorderRadius.circular(AppColors.radiusCard),
                boxShadow: AppColors.cardShadow,
              ),
              child: Padding(
                padding: const EdgeInsets.all(16),
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.stretch,
                  children: [
                    Text(
                      'Pilih kategori darurat',
                      style: theme.textTheme.labelMedium?.copyWith(
                        color: AppColors.muted,
                      ),
                    ),
                    const SizedBox(height: 10),
                    Wrap(
                      spacing: 8,
                      runSpacing: 8,
                      children: [
                        for (final c in EmergencyCategory.values)
                          IgnorePointer(
                            ignoring: _busy,
                            child: Opacity(
                              opacity: _busy ? 0.55 : 1,
                              child: CivicSelectChip(
                                label: c.buttonLabel,
                                icon: c.icon,
                                selected: c == category,
                                selectedColor: AppColors.red,
                                onSelected: (_) =>
                                    setState(() => _category = c),
                              ),
                            ),
                          ),
                      ],
                    ),
                    if (category != null) ...[
                      const SizedBox(height: 14),
                      TextFormField(
                        controller: _message,
                        maxLength: 200,
                        maxLines: 3,
                        minLines: 2,
                        textCapitalization: TextCapitalization.sentences,
                        validator: (v) {
                          final text = v?.trim() ?? '';
                          if (category.needsMessage && text.length < 3) {
                            return 'Tulis bantuan yang dibutuhkan (minimal 3 karakter).';
                          }
                          return null;
                        },
                        decoration: InputDecoration(
                          labelText: category.needsMessage
                              ? 'Bantuan yang dibutuhkan'
                              : 'Keterangan tambahan (opsional)',
                          hintText: category.needsMessage
                              ? 'Mis. pohon tumbang menimpa pagar'
                              : null,
                          alignLabelWithHint: true,
                          errorText: error?.fieldErrors['message'],
                        ),
                      ),
                      if (widget.staff) ...[
                        const SizedBox(height: 6),
                        TextFormField(
                          controller: _location,
                          maxLength: 200,
                          maxLines: 2,
                          minLines: 1,
                          textCapitalization: TextCapitalization.sentences,
                          validator: (v) {
                            final text = v?.trim() ?? '';
                            if (text.length < 3) {
                              return 'Tulis lokasi kejadian (minimal 3 karakter).';
                            }
                            return null;
                          },
                          decoration: InputDecoration(
                            labelText: 'Lokasi kejadian',
                            hintText: 'Contoh: rumah Pak Andi, Jl. Mawar No. 5',
                            alignLabelWithHint: true,
                            errorText: error?.fieldErrors['location'],
                          ),
                        ),
                      ],
                    ],
                    const SizedBox(height: 20),
                    Center(
                      child: CivicHoldButton(
                        enabled: category != null && !_busy,
                        onCompleted:
                            category == null || _busy ? null : _send,
                        builder: (context, {
                          required enabled,
                          required holding,
                          required progress,
                          required secondsLeft,
                        }) {
                          if (_busy) {
                            return const SizedBox(
                              width: 32,
                              height: 32,
                              child: CircularProgressIndicator(
                                strokeWidth: 2.5,
                                color: Colors.white,
                              ),
                            );
                          }
                          final subtitle = !enabled
                              ? 'Pilih kategori dulu'
                              : holding
                                  ? 'Tahan… $secondsLeft dtk'
                                  : 'Tekan & tahan 3 dtk';
                          return Column(
                            mainAxisAlignment: MainAxisAlignment.center,
                            children: [
                              const Icon(
                                Icons.sos_rounded,
                                color: Colors.white,
                                size: 40,
                              ),
                              const SizedBox(height: 4),
                              Text(
                                'SOS DARURAT',
                                style: theme.textTheme.titleMedium?.copyWith(
                                  color: Colors.white,
                                  fontWeight: FontWeight.w800,
                                  letterSpacing: 0.6,
                                ),
                              ),
                              Text(
                                subtitle,
                                textAlign: TextAlign.center,
                                style: theme.textTheme.labelSmall?.copyWith(
                                  color: Colors.white.withValues(alpha: 0.95),
                                  fontWeight: FontWeight.w700,
                                ),
                              ),
                            ],
                          );
                        },
                      ),
                    ),
                    const SizedBox(height: 12),
                    Text(
                      category == null
                          ? 'Pilih jenis darurat di atas, lalu tekan dan tahan tombol merah sampai lingkaran penuh.'
                          : 'Tekan dan tahan tombol sampai hitungan selesai. Lepas jari = batal, sinyal belum terkirim.',
                      textAlign: TextAlign.center,
                      style: theme.textTheme.bodySmall?.copyWith(
                        color: AppColors.muted,
                        height: 1.35,
                      ),
                    ),
                    const SizedBox(height: 14),
                    DecoratedBox(
                      decoration: BoxDecoration(
                        color: AppColors.surfaceContainerLow,
                        borderRadius: BorderRadius.circular(12),
                      ),
                      child: Padding(
                        padding: const EdgeInsets.symmetric(
                          horizontal: 12,
                          vertical: 10,
                        ),
                        child: Row(
                          children: [
                            const Icon(
                              Icons.info_outline,
                              size: 18,
                              color: AppColors.red,
                            ),
                            const SizedBox(width: 8),
                            Expanded(
                              child: Text(
                                'Sirene Pos Induk berbunyi setelah sinyal terkirim. '
                                'Untuk ancaman nyawa, hubungi juga 112.',
                                style: theme.textTheme.labelMedium?.copyWith(
                                  color: AppColors.muted,
                                ),
                              ),
                            ),
                          ],
                        ),
                      ),
                    ),
                  ],
                ),
              ),
            ),
            if (!widget.staff) ...[
              const SizedBox(height: 18),
              Text(
                'Kontak Cepat Siaga Lingkungan',
                style: theme.textTheme.titleMedium?.copyWith(
                  fontWeight: FontWeight.w700,
                ),
              ),
              const SizedBox(height: 10),
              _QuickCallTile(
                icon: Icons.local_police_outlined,
                title: 'Darurat Nasional 112',
                subtitle: 'Polisi · Ambulans · Pemadam',
                accent: AppColors.red,
                onCall: () => _dial('112'),
              ),
              if (_officers.isEmpty)
                Padding(
                  padding: const EdgeInsets.only(bottom: 8),
                  child: Text(
                    'Kontak pengurus RT belum tersedia di sistem. '
                    'Buka menu Pengurus bila nomor sudah diperbarui.',
                    style: theme.textTheme.bodyMedium?.copyWith(
                      color: AppColors.muted,
                    ),
                  ),
                )
              else
                for (final o in _officers)
                  _QuickCallTile(
                    icon: Icons.support_agent_outlined,
                    title: o.name,
                    subtitle: '${o.label} · ${formatPhone(o.phone)}',
                    accent: AppColors.navy,
                    onCall: () => _dial(o.phone!),
                  ),
              const SizedBox(height: 18),
              DecoratedBox(
                decoration: BoxDecoration(
                  color: Colors.white,
                  borderRadius: BorderRadius.circular(AppColors.radiusCard),
                  boxShadow: AppColors.cardShadow,
                  border: AppColors.cardBorder,
                ),
                child: Padding(
                  padding: const EdgeInsets.all(16),
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.stretch,
                    children: [
                      Text(
                        'Laporan Gangguan Ketertiban',
                        style: theme.textTheme.titleMedium?.copyWith(
                          fontWeight: FontWeight.w700,
                        ),
                      ),
                      const SizedBox(height: 6),
                      Text(
                        'Bukan darurat? Kirim kritik, saran, atau laporan ke pengurus RT '
                        '(tamu tak lapor, kebisingan, fasilitas, dll).',
                        style: theme.textTheme.bodyMedium?.copyWith(
                          color: AppColors.muted,
                          height: 1.4,
                        ),
                      ),
                      const SizedBox(height: 14),
                      FilledButton.icon(
                        onPressed: () => context.push(AppRoutes.complaintCreate),
                        icon: const Icon(Icons.send_outlined, size: 18),
                        label: const Text('Kirim laporan ke Sie Keamanan / RT'),
                      ),
                    ],
                  ),
                ),
              ),
            ],
          ],
        ),
      ),
    );
  }
}

class _QuickCallTile extends StatelessWidget {
  const _QuickCallTile({
    required this.icon,
    required this.title,
    required this.subtitle,
    required this.accent,
    required this.onCall,
  });

  final IconData icon;
  final String title;
  final String subtitle;
  final Color accent;
  final VoidCallback onCall;

  @override
  Widget build(BuildContext context) {
    return Padding(
      padding: const EdgeInsets.only(bottom: 8),
      child: DecoratedBox(
        decoration: BoxDecoration(
          color: Colors.white,
          borderRadius: BorderRadius.circular(16),
          border: AppColors.cardBorder,
        ),
        child: ListTile(
          leading: CircleAvatar(
            backgroundColor: accent.withValues(alpha: 0.12),
            child: Icon(icon, color: accent, size: 22),
          ),
          title: Text(
            title,
            style: const TextStyle(fontWeight: FontWeight.w700),
          ),
          subtitle: Text(subtitle),
          trailing: Material(
            color: accent,
            shape: const CircleBorder(),
            child: InkWell(
              customBorder: const CircleBorder(),
              onTap: onCall,
              child: const SizedBox(
                width: 40,
                height: 40,
                child: Icon(Icons.call, color: Colors.white, size: 20),
              ),
            ),
          ),
        ),
      ),
    );
  }
}

void _openInstead(BuildContext context, String route) {
  final router = GoRouter.of(context);
  router.pop(true);
  router.push(route);
}

class _ErrorNotice extends StatelessWidget {
  const _ErrorNotice({required this.error, required this.staff});

  final ApiException error;
  final bool staff;

  @override
  Widget build(BuildContext context) {
    final activeId = error.refId;
    final detailRoute = staff
        ? '/staff/emergencies/$activeId'
        : '/emergencies/$activeId';
    return switch (error.code) {
      'EMERGENCY_ACTIVE' when activeId != null => NoticeBanner(
        icon: Icons.warning_amber_rounded,
        background: AppColors.warningSoft,
        foreground: AppColors.warning,
        message: error.message,
        action: TextButton(
          onPressed: () => _openInstead(context, detailRoute),
          child: const Text('Lihat peringatan aktif'),
        ),
      ),
      'TOO_MANY_REQUESTS' => NoticeBanner(
        icon: Icons.warning_amber_rounded,
        background: AppColors.warningSoft,
        foreground: AppColors.warning,
        message: error.message,
        action: staff
            ? null
            : TextButton(
                onPressed: () => context.push(AppRoutes.rtContact),
                child: const Text('Hubungi pengurus RT'),
              ),
      ),
      _ => FormErrorBanner(message: error.message),
    };
  }
}
