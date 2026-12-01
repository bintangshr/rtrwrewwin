import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:go_router/go_router.dart';

import '../../../../app/app_router.dart';
import '../../../../app/app_services.dart';
import '../../../../app/leave_page.dart';
import '../../../../core/format/validators.dart';
import '../../../../core/network/api_exception.dart';
import '../../../../core/widgets/app_states.dart';
import '../../../../core/widgets/form_parts.dart';
import '../../../../core/widgets/page_heading.dart';
import '../../domain/account_models.dart';
import '../widgets/date_field.dart';

/// Lengkapi data KK. NIK, nama, dan No. HP hanya bisa diubah pengurus.
class HouseholdFormScreen extends StatefulWidget {
  const HouseholdFormScreen({super.key});

  @override
  State<HouseholdFormScreen> createState() => _HouseholdFormScreenState();
}

class _HouseholdFormScreenState extends State<HouseholdFormScreen> {
  final _formKey = GlobalKey<FormState>();
  final _kk = TextEditingController();
  final _job = TextEditingController();
  final _houseNo = TextEditingController();
  final _street = TextEditingController();
  final _ownerName = TextEditingController();
  final _ownerPhone = TextEditingController();
  String? _dob;
  String? _rentStart;
  String? _rentEnd;
  ResidenceStatus? _residence;
  bool _busy = false;
  bool _dirty = false;
  bool _leaving = false;
  bool _submitted = false;
  ApiException? _error;
  late Household _initial;
  bool _ready = false;

  @override
  void didChangeDependencies() {
    super.didChangeDependencies();
    if (_ready) return;
    final household = SessionScope.of(context).profile?.household;
    if (household == null) return;
    _initial = household;
    _job.text = household.job ?? '';
    _houseNo.text = household.houseNo ?? '';
    _street.text = household.street ?? '';
    _dob = household.headDob;
    _residence = household.residenceStatus;
    final rental = household.rental;
    if (rental != null) {
      _ownerName.text = rental.ownerName;
      _ownerPhone.text = rental.ownerPhone ?? '';
      _rentStart = rental.startDate;
      _rentEnd = rental.endDate;
    }
    _ready = true;
  }

  @override
  void dispose() {
    for (final c in [_kk, _job, _houseNo, _street, _ownerName, _ownerPhone]) {
      c.dispose();
    }
    super.dispose();
  }

  Map<String, dynamic> _changes() {
    String? trimmed(TextEditingController c) =>
        c.text.trim().isEmpty ? null : c.text.trim();
    final changes = <String, dynamic>{};
    final kk = Validators.digitsOnly(_kk.text);
    if (kk.isNotEmpty) changes['kkNumber'] = kk;
    if (_dob != _initial.headDob) changes['headDob'] = _dob;
    if (trimmed(_job) != _initial.job) changes['job'] = trimmed(_job);
    final house = trimmed(_houseNo);
    if (house != null && house != _initial.houseNo) changes['houseNo'] = house;
    if (trimmed(_street) != _initial.street) {
      changes['street'] = trimmed(_street);
    }
    if (_residence != null &&
        (_residence != _initial.residenceStatus ||
            _residence == ResidenceStatus.rented)) {
      changes['residenceStatus'] = _residence!.code;
      changes['rental'] = _residence == ResidenceStatus.rented
          ? Rental(
              ownerName: _ownerName.text.trim(),
              ownerPhone: trimmed(_ownerPhone),
              startDate: _rentStart,
              endDate: _rentEnd!,
            ).toJson()
          : null;
    }
    return changes;
  }

  bool _needsKtp(Household household) =>
      !household.complete && household.missing.any((m) => m.key == 'ktp');

  Future<void> _leave({Object? result}) async {
    _leaving = true;
    _dirty = false;
    _busy = false;
    if (mounted) setState(() {});
    await leavePage(context, result: result);
  }

  Future<void> _finish(Household household, {required bool saved}) async {
    AppScope.of(context).dataChanged.ping();
    var done = saved;
    if (_needsKtp(household)) {
      _leaving = true;
      _dirty = false;
      _busy = false;
      if (mounted) setState(() {});
      final ktpSaved = await context.push<bool>(AppRoutes.ktp);
      if (!mounted) return;
      done = done || ktpSaved == true;
    }
    await _leave(result: done);
  }

  Future<void> _submit() async {
    if (_busy || _leaving) return;
    setState(() => _submitted = true);
    final valid = _formKey.currentState!.validate();
    if (!valid || _residence == null) return;
    final changes = _changes();
    if (changes.isEmpty) {
      final current = SessionScope.of(context).profile?.household ?? _initial;
      await _finish(current, saved: false);
      return;
    }
    setState(() {
      _busy = true;
      _error = null;
    });
    try {
      final services = AppScope.of(context);
      final session = SessionScope.of(context);
      final updated = await services.account.updateHousehold(changes);
      session.updateHousehold(updated);
      if (!mounted) return;
      await _finish(updated, saved: true);
    } on ApiException catch (e) {
      if (mounted) setState(() => _error = e);
    } finally {
      if (mounted && !_leaving) setState(() => _busy = false);
    }
  }

  String? _fieldError(String path) => _error?.fieldErrors[path];

  void _edit(VoidCallback change) => setState(() {
    change();
    _dirty = true;
  });

  @override
  Widget build(BuildContext context) {
    final household = SessionScope.of(context).profile?.household;
    if (household == null || !_ready) return const SizedBox.shrink();
    final isFirst = ModalRoute.of(context)?.isFirst ?? true;
    return PopScope(
      canPop: (!_dirty || _leaving) && !isFirst,
      onPopInvokedWithResult: (didPop, _) async {
        if (didPop || _leaving) return;
        if (_dirty) {
          final ok = await confirmAction(
            context,
            title: 'Buang perubahan?',
            message: 'Perubahan data keluarga belum disimpan.',
            confirmLabel: 'Buang',
            destructive: true,
          );
          if (!ok || !context.mounted) return;
        }
        await _leave();
      },
      child: _buildScaffold(context, household),
    );
  }

  Widget _buildScaffold(BuildContext context, Household household) {
    final theme = Theme.of(context);
    return Scaffold(
      appBar: AppBar(title: const Text('Data keluarga')),
      body: Form(
        key: _formKey,
        onChanged: () {
          if (_leaving || _dirty) return;
          setState(() => _dirty = true);
        },
        child: DockedForm(
          action: SubmitButton(
            label: 'Simpan',
            busy: _busy,
            onPressed: _submit,
          ),
          children: [
            PageHeading(
              kicker: 'KARTU KELUARGA',
              title: household.headName,
              subtitle:
                  'NIK ${household.nikMasked} · ${household.rtCode}. '
                  'Nama, NIK, dan No. HP hanya bisa diubah pengurus RT.',
            ),
            const SizedBox(height: 16),
            if (_error != null) ...[
              FormErrorBanner(message: _error!.message),
              const SizedBox(height: 14),
            ],
            SectionCard(
              children: [
                TextFormField(
                  controller: _kk,
                  keyboardType: TextInputType.number,
                  maxLength: 16,
                  inputFormatters: [FilteringTextInputFormatter.digitsOnly],
                  validator: (v) => Validators.kkNumber(
                    v,
                    allowEmpty: household.kkNumberMasked != null,
                  ),
                  decoration: InputDecoration(
                    labelText: 'No. KK',
                    counterText: '',
                    helperText: household.kkNumberMasked == null
                        ? 'Wajib · 16 digit sesuai Kartu Keluarga'
                        : 'Tersimpan: ${household.kkNumberMasked}. Kosongkan bila tidak diubah.',
                    errorText: _fieldError('kkNumber'),
                  ),
                ),
                const SizedBox(height: 14),
                DateField(
                  label: 'Tanggal lahir kepala keluarga',
                  value: _dob,
                  lastDate: DateTime.now(),
                  onChanged: (v) => _edit(() => _dob = v),
                  errorText: _fieldError('headDob'),
                ),
                const SizedBox(height: 14),
                TextFormField(
                  controller: _job,
                  textCapitalization: TextCapitalization.sentences,
                  maxLength: 100,
                  decoration: InputDecoration(
                    labelText: 'Pekerjaan',
                    counterText: '',
                    errorText: _fieldError('job'),
                  ),
                ),
              ],
            ),
            const SizedBox(height: 14),
            SectionCard(
              children: [
                TextFormField(
                  controller: _houseNo,
                  maxLength: 20,
                  validator: (v) => Validators.required(v, 'No. rumah'),
                  decoration: InputDecoration(
                    labelText: 'No. rumah',
                    hintText: 'mis. C-8',
                    counterText: '',
                    errorText: _fieldError('houseNo'),
                  ),
                ),
                const SizedBox(height: 14),
                TextFormField(
                  controller: _street,
                  maxLength: 150,
                  decoration: InputDecoration(
                    labelText: 'Jalan / blok',
                    counterText: '',
                    errorText: _fieldError('street'),
                  ),
                ),
                const SizedBox(height: 8),
                Text(
                  'Status tinggal',
                  style: Theme.of(context).textTheme.titleMedium,
                ),
                RadioGroup<ResidenceStatus>(
                  groupValue: _residence,
                  onChanged: (v) => _edit(() => _residence = v),
                  child: Column(
                    children: [
                      for (final status in ResidenceStatus.values)
                        RadioListTile<ResidenceStatus>(
                          value: status,
                          contentPadding: EdgeInsets.zero,
                          title: Text(status.label),
                        ),
                    ],
                  ),
                ),
                if (_residence == null)
                  Text(
                    'Pilih status tinggal.',
                    style: _submitted
                        ? theme.textTheme.labelMedium?.copyWith(
                            color: theme.colorScheme.error,
                          )
                        : theme.textTheme.labelMedium,
                  ),
              ],
            ),
            if (_residence == ResidenceStatus.rented) ...[
              const SizedBox(height: 14),
              SectionCard(
                children: [
                  Text(
                    'Data kontrak',
                    style: Theme.of(context).textTheme.titleMedium,
                  ),
                  const SizedBox(height: 12),
                  TextFormField(
                    controller: _ownerName,
                    textCapitalization: TextCapitalization.words,
                    validator: (v) => Validators.required(v, 'Nama pemilik'),
                    decoration: InputDecoration(
                      labelText: 'Nama pemilik rumah',
                      errorText: _fieldError('rental.ownerName'),
                    ),
                  ),
                  const SizedBox(height: 14),
                  TextFormField(
                    controller: _ownerPhone,
                    keyboardType: TextInputType.phone,
                    validator: (v) => v == null || v.trim().isEmpty
                        ? null
                        : Validators.phone(v),
                    decoration: const InputDecoration(
                      labelText: 'No. HP pemilik (opsional)',
                    ),
                  ),
                  const SizedBox(height: 14),
                  DateField(
                    label: 'Mulai kontrak (opsional)',
                    value: _rentStart,
                    onChanged: (v) => _edit(() => _rentStart = v),
                  ),
                  const SizedBox(height: 14),
                  DateField(
                    label: 'Berakhir kontrak',
                    value: _rentEnd,
                    firstDate: DateTime(2000),
                    lastDate: DateTime(DateTime.now().year + 10),
                    onChanged: (v) => _edit(() => _rentEnd = v),
                    validator: (_) => _rentEnd == null
                        ? 'Tanggal berakhir kontrak wajib diisi.'
                        : _rentStart != null &&
                              _rentStart!.compareTo(_rentEnd!) > 0
                        ? 'Harus setelah tanggal mulai.'
                        : null,
                    errorText: _fieldError('rental.endDate'),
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
