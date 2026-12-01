import 'package:flutter/material.dart';
import 'package:url_launcher/url_launcher.dart';

import '../../../../app/app_services.dart';
import '../../../../core/format/formatters.dart';
import '../../../../core/theme/app_colors.dart';
import '../../../../core/widgets/app_states.dart';
import '../../../../core/widgets/async_view.dart';
import '../../../../core/widgets/form_parts.dart';
import '../../../../core/widgets/list_entry_card.dart';
import '../../../../core/widgets/page_heading.dart';
import '../../domain/account_models.dart';

class RtContactScreen extends StatelessWidget {
  const RtContactScreen({super.key});

  Future<void> _open(BuildContext context, Uri uri) async {
    final ok = await launchUrl(uri, mode: LaunchMode.externalApplication);
    if (!ok && context.mounted) {
      showSnack(
        context,
        'Tidak bisa membuka aplikasi. Coba hubungi lewat telepon.',
      );
    }
  }

  @override
  Widget build(BuildContext context) {
    final account = AppScope.of(context).account;
    return Scaffold(
      appBar: AppBar(title: const Text('Kontak pengurus')),
      body: AsyncView<RtInfo>(
        load: account.rtInfo,
        builder: (context, info, reload) => RefreshIndicator(
          onRefresh: reload,
          child: ListView(
            padding: const EdgeInsets.fromLTRB(16, 20, 16, 32),
            children: [
              PageHeading(
                kicker: '${info.rtCode} · ${info.rwName}'.toUpperCase(),
                title: 'Hubungi pengurus RT',
                subtitle: [
                  if (info.address != null) info.address!,
                  if (info.area.isNotEmpty) info.area,
                ].join(' · '),
              ),
              const SizedBox(height: 16),
              if (info.officers.isEmpty)
                const AppEmptyState(
                  icon: Icons.support_agent,
                  scene: BrandSceneKind.account,
                  title: 'Belum ada kontak',
                  message: 'Pengurus RT belum mencantumkan nomor kontak.',
                )
              else
                for (final officer in info.officers)
                  ListEntryCard(
                    icon: Icons.person_outline,
                    title: officer.name,
                    subtitle: Text(
                      '${officer.label} · ${formatPhone(officer.phone)}',
                    ),
                    trailing: Row(
                      mainAxisSize: MainAxisSize.min,
                      children: [
                        if (officer.phone != null)
                          IconButton(
                            tooltip: 'Telepon ${officer.name}',
                            onPressed: () => _open(
                              context,
                              Uri(scheme: 'tel', path: officer.phone),
                            ),
                            icon: const Icon(Icons.call_outlined),
                          ),
                        if (officer.whatsappUrl != null)
                          IconButton(
                            tooltip: 'WhatsApp ${officer.name}',
                            onPressed: () => _open(
                              context,
                              Uri.parse(officer.whatsappUrl!),
                            ),
                            icon: const Icon(
                              Icons.chat_outlined,
                              color: AppColors.success,
                            ),
                          ),
                      ],
                    ),
                  ),
            ],
          ),
        ),
      ),
    );
  }
}
