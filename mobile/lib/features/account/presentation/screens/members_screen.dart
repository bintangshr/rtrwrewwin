import 'package:flutter/material.dart';

import '../../../../app/app_services.dart';
import '../../../../app/leave_page.dart';
import '../../../../core/format/formatters.dart';
import '../../../../core/format/validators.dart';
import '../../../../core/network/api_exception.dart';
import '../../../../core/widgets/app_states.dart';
import '../../../../core/widgets/civic_bottom_nav.dart';
import '../../../../core/widgets/form_parts.dart';
import '../../../../core/theme/app_colors.dart';
import '../../../../core/widgets/page_heading.dart';
import '../../domain/account_models.dart';
import '../widgets/date_field.dart';

const _maxMembers = 30;

/// Anggota keluarga selain kepala keluarga. Disimpan sekaligus (menggantikan daftar lama).
class MembersScreen extends StatefulWidget {
  const MembersScreen({super.key});

  @override
  State<MembersScreen> createState() => _MembersScreenState();
}

class _MembersScreenState extends State<MembersScreen> {
  late List<Member> _members;
  bool _ready = false;
  bool _dirty = false;
  bool _leaving = false;
  bool _busy = false;
  String? _error;

  @override
  void didChangeDependencies() {
    super.didChangeDependencies();
    if (_ready) return;
    final household = SessionScope.of(context).profile?.household;
    if (household == null) return;
    _members = [...household.members];
    _ready = true;
  }

  bool get _canAdd => _members.length < _maxMembers;

  Future<void> _edit([int? index]) async {
    final result = await showModalBottomSheet<Member>(
      context: context,
      isScrollControlled: true,
      useSafeArea: true,
      builder: (_) =>
          _MemberSheet(initial: index == null ? null : _members[index]),
    );
    if (result == null) return;
    setState(() {
      index == null ? _members.add(result) : _members[index] = result;
      _dirty = true;
    });
  }

  Future<void> _remove(int index) async {
    final ok = await confirmAction(
      context,
      title: 'Hapus ${_members[index].name}?',
      message: 'Anggota dihapus dari daftar setelah Anda menekan Simpan.',
      confirmLabel: 'Hapus',
      destructive: true,
    );
    if (!ok) return;
    setState(() {
      _members.removeAt(index);
      _dirty = true;
    });
  }

  void _move(int oldIndex, int newIndex) {
    setState(() {
      final item = _members.removeAt(oldIndex);
      _members.insert(newIndex, item);
      _dirty = true;
    });
  }

  Future<void> _leave({Object? result}) async {
    _leaving = true;
    _dirty = false;
    _busy = false;
    if (mounted) setState(() {});
    await leavePage(context, result: result);
  }

  Future<void> _save() async {
    if (_busy || _leaving) return;
    setState(() {
      _busy = true;
      _error = null;
    });
    try {
      final services = AppScope.of(context);
      final session = SessionScope.of(context);
      final updated = await services.account.replaceMembers(_members);
      session.updateHousehold(updated);
      if (!mounted) return;
      AppScope.of(context).dataChanged.ping();
      await _leave(result: true);
    } on ApiException catch (e) {
      if (mounted) setState(() => _error = e.message);
    } finally {
      if (mounted && !_leaving) setState(() => _busy = false);
    }
  }

  Future<bool> _confirmDiscard() async {
    if (!_dirty) return true;
    return confirmAction(
      context,
      title: 'Buang perubahan?',
      message: 'Perubahan daftar anggota belum disimpan.',
      confirmLabel: 'Buang',
      destructive: true,
    );
  }

  @override
  Widget build(BuildContext context) {
    final household = SessionScope.of(context).profile?.household;
    if (household == null || !_ready) return const SizedBox.shrink();
    final isFirst = ModalRoute.of(context)?.isFirst ?? true;
    return PopScope(
      canPop: (!_dirty || _leaving) && !isFirst,
      onPopInvokedWithResult: (didPop, _) async {
        if (didPop || _leaving) return;
        if (_dirty && !await _confirmDiscard()) return;
        if (!context.mounted) return;
        await _leave();
      },
      child: Scaffold(
        appBar: AppBar(title: const Text('Anggota keluarga')),
        floatingActionButton: _canAdd
            ? FloatingActionButton.extended(
                onPressed: () => _edit(),
                backgroundColor: AppColors.navy,
                foregroundColor: Colors.white,
                elevation: 2,
                shape: const StadiumBorder(),
                icon: const Icon(Icons.person_add_alt_1_outlined),
                label: const Text('Tambah'),
              )
            : null,
        bottomNavigationBar: _dirty
            ? SafeArea(
                child: Padding(
                  padding: const EdgeInsets.fromLTRB(16, 8, 16, 12),
                  child: SubmitButton(
                    label: 'Simpan perubahan',
                    busy: _busy,
                    onPressed: _save,
                  ),
                ),
              )
            : null,
        body: ListView(
          padding: EdgeInsets.fromLTRB(
            16,
            20,
            16,
            _dirty ? 16 : CivicBottomNav.pageClearance(context, extra: 72),
          ),
          children: [
            PageHeading(
              kicker: 'KARTU KELUARGA',
              title: 'Anggota keluarga',
              subtitle:
                  'Kepala keluarga: ${household.headName}. Tambahkan anggota lain sesuai KK '
                  '(tanpa NIK). Urutan anak menentukan anak ke-1, ke-2, dst.',
            ),
            const SizedBox(height: 16),
            if (_error != null) ...[
              FormErrorBanner(message: _error!),
              const SizedBox(height: 12),
            ],
            if (_members.isEmpty)
              const AppEmptyState(
                icon: Icons.groups_outlined,
                scene: BrandSceneKind.community,
                title: 'Belum ada anggota',
                message:
                    'Pakai tombol Tambah untuk pasangan, anak, atau anggota lain di KK.',
              )
            else
              SectionCard(
                padding: EdgeInsets.zero,
                children: [
                  ReorderableListView.builder(
                    shrinkWrap: true,
                    physics: const NeverScrollableScrollPhysics(),
                    buildDefaultDragHandles: false,
                    itemCount: _members.length,
                    onReorderItem: _move,
                    itemBuilder: (context, i) {
                      final m = _members[i];
                      final dob = m.dob == null
                          ? ''
                          : ' · ${formatPlainDate(m.dob)}';
                      return Material(
                        key: ValueKey(
                          m.id ?? 'm-$i-${m.name}-${m.relation.code}',
                        ),
                        color: Colors.transparent,
                        child: ListTile(
                          contentPadding: const EdgeInsets.symmetric(
                            horizontal: 16,
                            vertical: 4,
                          ),
                          leading: ReorderableDragStartListener(
                            index: i,
                            child: Icon(
                              Icons.drag_indicator,
                              color: AppColors.navy.withValues(alpha: 0.45),
                              semanticLabel: 'Geser untuk mengubah urutan',
                            ),
                          ),
                          title: Text(
                            m.name,
                            style: const TextStyle(fontWeight: FontWeight.w600),
                          ),
                          subtitle: Text('${m.relation.label}$dob'),
                          onTap: () => _edit(i),
                          trailing: IconButton(
                            tooltip: 'Hapus ${m.name}',
                            onPressed: () => _remove(i),
                            icon: const Icon(Icons.delete_outline),
                          ),
                        ),
                      );
                    },
                  ),
                ],
              ),
            if (!_canAdd) ...[
              const SizedBox(height: 12),
              const NoticeBanner(message: 'Maksimal 30 anggota keluarga.'),
            ],
          ],
        ),
      ),
    );
  }
}

class _MemberSheet extends StatefulWidget {
  const _MemberSheet({this.initial});

  final Member? initial;

  @override
  State<_MemberSheet> createState() => _MemberSheetState();
}

class _MemberSheetState extends State<_MemberSheet> {
  final _formKey = GlobalKey<FormState>();
  late final _name = TextEditingController(text: widget.initial?.name);
  late Relation? _relation = widget.initial?.relation;
  late String? _dob = widget.initial?.dob;

  @override
  void dispose() {
    _name.dispose();
    super.dispose();
  }

  void _done() {
    if (!_formKey.currentState!.validate()) return;
    final relation = _relation;
    if (relation == null) return;
    Navigator.pop(
      context,
      Member(
        id: widget.initial?.id,
        name: _name.text.trim(),
        relation: relation,
        dob: _dob,
      ),
    );
  }

  @override
  Widget build(BuildContext context) {
    final bottomInset = MediaQuery.viewInsetsOf(context).bottom;
    return Padding(
      padding: EdgeInsets.fromLTRB(16, 12, 16, 16 + bottomInset),
      child: SingleChildScrollView(
        child: Form(
          key: _formKey,
          child: Column(
            mainAxisSize: MainAxisSize.min,
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              Text(
                widget.initial == null ? 'Tambah anggota' : 'Ubah anggota',
                style: Theme.of(context).textTheme.titleLarge,
              ),
              const SizedBox(height: 16),
              TextFormField(
                controller: _name,
                autofocus: widget.initial == null,
                textCapitalization: TextCapitalization.words,
                textInputAction: TextInputAction.next,
                validator: (v) =>
                    Validators.length(v, 'Nama', min: 2, max: 100),
                decoration: const InputDecoration(labelText: 'Nama lengkap'),
              ),
              const SizedBox(height: 14),
              DropdownButtonFormField<Relation>(
                initialValue: _relation,
                decoration: const InputDecoration(labelText: 'Hubungan'),
                items: [
                  for (final r in Relation.values)
                    DropdownMenuItem(value: r, child: Text(r.label)),
                ],
                validator: (v) => v == null ? 'Pilih hubungan keluarga.' : null,
                onChanged: (v) => setState(() => _relation = v),
              ),
              const SizedBox(height: 14),
              DateField(
                label: 'Tanggal lahir (opsional)',
                value: _dob,
                lastDate: DateTime.now(),
                onChanged: (v) => setState(() => _dob = v),
              ),
              const SizedBox(height: 18),
              FilledButton(onPressed: _done, child: const Text('Selesai')),
            ],
          ),
        ),
      ),
    );
  }
}
