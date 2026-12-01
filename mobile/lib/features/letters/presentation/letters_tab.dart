import 'package:flutter/material.dart';
import 'package:go_router/go_router.dart';

import '../../../app/app_router.dart';
import '../../../app/app_services.dart';
import '../../../core/theme/app_colors.dart';
import '../../../core/widgets/app_states.dart';
import '../../../core/widgets/async_view.dart';
import '../../../core/widgets/civic_bottom_nav.dart';
import '../../../core/widgets/letter_requirements.dart';
import '../../../core/widgets/page_heading.dart';
import '../../../core/widgets/status_tracker.dart';
import '../domain/letter_models.dart';
import 'widgets/letter_tracker.dart';

enum _Filter {
  all('Semua', 'Semua'),
  inProgress('Diproses', 'Proses'),
  revision('Perlu diperbaiki', 'Revisi'),
  /// Stitch "Arsip": surat selesai + ditolak.
  archive('Arsip', 'Arsip');

  const _Filter(this.label, this.short);
  final String label;
  /// Label padat untuk chip di layar sempit.
  final String short;

  bool matches(Letter l) => switch (this) {
    all => true,
    inProgress => l.status.inProgress,
    revision => l.status == LetterStatus.revision,
    archive =>
      l.status == LetterStatus.signed || l.status == LetterStatus.rejected,
  };
}

class LettersTab extends StatefulWidget {
  const LettersTab({super.key});

  @override
  State<LettersTab> createState() => _LettersTabState();
}

class _LettersTabState extends State<LettersTab> {
  final _view = GlobalKey<AsyncViewState<List<Letter>>>();
  _Filter _filter = _Filter.all;

  Future<void> _openCreate() async {
    final household = SessionScope.of(context).profile?.household;
    if (household != null && !household.complete) {
      final missing = household.missing;
      final ktpOnly = missing.length == 1 && missing.first.key == 'ktp';
      await context.push(ktpOnly ? AppRoutes.ktp : AppRoutes.household);
      return;
    }
    await context.push(AppRoutes.letterCreate);
    if (mounted) await _view.currentState?.reload();
  }

  @override
  Widget build(BuildContext context) {
    final services = AppScope.of(context);
    final letters = services.letters;
    return AsyncView<List<Letter>>(
      key: _view,
      load: letters.list,
      refreshOn: services.dataChanged,
      builder: (context, items, reload) {
        final visible = items.where(_filter.matches).toList();
        final bottomClearance = CivicBottomNav.contentClearance(
          context,
          withSosFab: true,
        );
        return Scaffold(
          backgroundColor: Colors.transparent,
          // Tanpa FAB: bentrok dengan SOS nav (extendBody) dan sering ter-crop.
          body: RefreshIndicator(
            onRefresh: reload,
            child: ListView(
              padding: EdgeInsets.fromLTRB(
                AppColors.gutterMobile,
                12,
                AppColors.gutterMobile,
                bottomClearance,
              ),
              children: [
                NavyBannerCard(
                  kicker: 'Layanan Mandiri',
                  title: 'Pelayanan Surat Mandiri',
                  subtitle:
                      'Pengurusan cepat, legal & tertanda tangan digital resmi RW 08 Rewwin.',
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.stretch,
                    children: [
                      Row(
                        children: [
                          Expanded(
                            child: _LetterMetric(
                              icon: Icons.verified,
                              value:
                                  '${items.where((l) => l.status == LetterStatus.signed).length}',
                              label: 'Selesai terbit',
                              color: AppColors.tertiaryFixed,
                            ),
                          ),
                          const SizedBox(width: 8),
                          Expanded(
                            child: _LetterMetric(
                              icon: Icons.sync,
                              value:
                                  '${items.where((l) => l.status.inProgress).length}',
                              label: 'Sedang diproses',
                              color: AppColors.redSoft,
                            ),
                          ),
                        ],
                      ),
                      const SizedBox(height: 14),
                      SizedBox(
                        height: 48,
                        child: FilledButton.icon(
                          onPressed: _openCreate,
                          style: FilledButton.styleFrom(
                            backgroundColor: Colors.white,
                            foregroundColor: AppColors.navy,
                            disabledForegroundColor:
                                AppColors.navy.withValues(alpha: 0.5),
                            padding: const EdgeInsets.symmetric(horizontal: 16),
                            shape: RoundedRectangleBorder(
                              borderRadius: BorderRadius.circular(
                                AppColors.radiusCta,
                              ),
                            ),
                          ),
                          icon: const Icon(Icons.note_add_outlined, size: 20),
                          label: const Text('Ajukan surat'),
                        ),
                      ),
                    ],
                  ),
                ),
                const SizedBox(height: 14),
                DecoratedBox(
                  decoration: BoxDecoration(
                    color: Colors.white,
                    borderRadius: BorderRadius.circular(AppColors.radiusCard),
                    boxShadow: AppColors.cardShadow,
                  ),
                  child: Material(
                    color: Colors.transparent,
                    child: ListTile(
                      contentPadding: const EdgeInsets.symmetric(
                        horizontal: 14,
                        vertical: 8,
                      ),
                      leading: Container(
                        width: 44,
                        height: 44,
                        decoration: BoxDecoration(
                          color: AppColors.navy.withValues(alpha: 0.1),
                          shape: BoxShape.circle,
                        ),
                        child: const Icon(
                          Icons.picture_as_pdf_outlined,
                          color: AppColors.navy,
                        ),
                      ),
                      title: Text(
                        'TTD dokumen PDF',
                        style: Theme.of(context).textTheme.titleMedium?.copyWith(
                          color: AppColors.navyDeep,
                          fontWeight: FontWeight.w600,
                        ),
                      ),
                      subtitle: Text(
                        'Form Disdukcapil / PDF eksternal',
                        style: Theme.of(context).textTheme.labelMedium?.copyWith(
                          color: AppColors.muted,
                        ),
                      ),
                      trailing: const Icon(
                        Icons.chevron_right_rounded,
                        color: AppColors.outlineStrong,
                        size: 20,
                      ),
                      onTap: () async {
                        final household = SessionScope.of(
                          context,
                        ).profile?.household;
                        if (household != null && !household.complete) {
                          final missing = household.missing;
                          final ktpOnly =
                              missing.length == 1 && missing.first.key == 'ktp';
                          await context.push(
                            ktpOnly ? AppRoutes.ktp : AppRoutes.household,
                          );
                          return;
                        }
                        await context.push(AppRoutes.letterExternalCreate);
                        if (context.mounted) await _view.currentState?.reload();
                      },
                    ),
                  ),
                ),
                const SizedBox(height: 14),
                Row(
                  children: [
                    Expanded(
                      child: OutlinedButton.icon(
                        onPressed: () => context.push(AppRoutes.rtContact),
                        icon: const Icon(Icons.chat_outlined, size: 18),
                        label: const Text('Hubungi RT'),
                      ),
                    ),
                    const SizedBox(width: 8),
                    Expanded(
                      child: OutlinedButton.icon(
                        onPressed: _openCreate,
                        icon: const Icon(Icons.add, size: 18),
                        label: const Text('Buat baru'),
                      ),
                    ),
                  ],
                ),
                const SizedBox(height: 14),
                if (items.isNotEmpty) ...[
                  DecoratedBox(
                    decoration: BoxDecoration(
                      color: AppColors.surfaceContainerHigh,
                      borderRadius: BorderRadius.circular(AppColors.radiusCta),
                    ),
                    child: Padding(
                      padding: const EdgeInsets.all(4),
                      child: SingleChildScrollView(
                        scrollDirection: Axis.horizontal,
                        child: Row(
                          children: [
                            for (final f in _Filter.values)
                              Padding(
                                padding: const EdgeInsets.only(right: 4),
                                child: _LetterFilterPill(
                                  label: f == _Filter.inProgress
                                      ? 'Proses ${items.where((l) => l.status.inProgress).length}'
                                      : f == _Filter.archive
                                          ? 'Arsip ${items.where(_Filter.archive.matches).length}'
                                          : f.short,
                                  selected: _filter == f,
                                  onTap: () => setState(() => _filter = f),
                                ),
                              ),
                          ],
                        ),
                      ),
                    ),
                  ),
                  const SizedBox(height: 12),
                ],
                if (visible.isEmpty)
                  AppEmptyState(
                    icon: Icons.description_outlined,
                    scene: BrandSceneKind.letters,
                    title: items.isEmpty
                        ? 'Belum ada pengajuan'
                        : 'Tidak ada surat',
                    message: items.isEmpty
                        ? 'Ajukan surat pertama Anda. Pastikan data keluarga sudah lengkap.'
                        : 'Tidak ada surat dengan status ${_filter.label.toLowerCase()}.',
                    actionLabel: items.isEmpty ? 'Ajukan surat' : 'Lihat semua',
                    onAction: items.isEmpty
                        ? _openCreate
                        : () => setState(() => _filter = _Filter.all),
                  )
                else
                  for (final letter in visible)
                    _LetterCard(
                      letter: letter,
                      onTap: () async {
                        await context.push('/letters/${letter.id}');
                        await reload();
                      },
                    ),
                const SizedBox(height: 16),
                const LetterRequirementsPanel(),
              ],
            ),
          ),
        );
      },
    );
  }
}

class _LetterCard extends StatelessWidget {
  const _LetterCard({required this.letter, required this.onTap});

  final Letter letter;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) {
    final terminal =
        letter.status == LetterStatus.signed ||
        letter.status == LetterStatus.rejected;
    return StatusListCard(
      tone: letterTone(letter.status),
      title: letter.templateName,
      meta: [
        letter.code,
        if (letter.externalPdf) 'PDF eksternal',
        if (letter.number != null) 'No. ${letter.number}',
      ].join(' · '),
      states: letterTrackStates(letter),
      headline: letterHeadline(letter),
      updatedAt: letterUpdatedAt(letter),
      onTap: onTap,
      compact: terminal && letter.status != LetterStatus.revision,
      note: letter.status == LetterStatus.revision && letter.note != null
          ? 'Catatan: ${letter.note}'
          : null,
      hint: switch (letter.status) {
        LetterStatus.revision => 'Ketuk untuk memperbaiki',
        LetterStatus.signed when letter.hasDocument => 'Siap dilihat',
        _ => null,
      },
    );
  }
}

class _LetterMetric extends StatelessWidget {
  const _LetterMetric({
    required this.icon,
    required this.value,
    required this.label,
    required this.color,
  });

  final IconData icon;
  final String value;
  final String label;
  final Color color;

  @override
  Widget build(BuildContext context) {
    return DecoratedBox(
      decoration: BoxDecoration(
        color: Colors.white.withValues(alpha: 0.12),
        borderRadius: BorderRadius.circular(16),
      ),
      child: Padding(
        padding: const EdgeInsets.all(10),
        child: Row(
          children: [
            Container(
              width: 36,
              height: 36,
              decoration: BoxDecoration(
                color: color.withValues(alpha: 0.25),
                shape: BoxShape.circle,
              ),
              child: Icon(icon, size: 18, color: color),
            ),
            const SizedBox(width: 8),
            Expanded(
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Text(
                    '$value Surat',
                    style: Theme.of(context).textTheme.titleMedium?.copyWith(
                      color: Colors.white,
                      fontWeight: FontWeight.w700,
                      height: 1.1,
                    ),
                  ),
                  Text(
                    label,
                    style: Theme.of(context).textTheme.labelSmall?.copyWith(
                      color: AppColors.primaryFixedDim,
                    ),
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

class _LetterFilterPill extends StatelessWidget {
  const _LetterFilterPill({
    required this.label,
    required this.selected,
    required this.onTap,
  });

  final String label;
  final bool selected;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) {
    return Material(
      color: selected ? AppColors.navy : Colors.transparent,
      borderRadius: BorderRadius.circular(AppColors.radiusCta),
      child: InkWell(
        onTap: onTap,
        borderRadius: BorderRadius.circular(AppColors.radiusCta),
        child: Padding(
          padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 8),
          child: Text(
            label,
            style: Theme.of(context).textTheme.labelMedium?.copyWith(
              color: selected ? Colors.white : AppColors.muted,
              fontWeight: selected ? FontWeight.w700 : FontWeight.w600,
            ),
          ),
        ),
      ),
    );
  }
}
