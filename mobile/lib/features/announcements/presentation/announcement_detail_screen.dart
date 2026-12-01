import 'package:flutter/material.dart';

import '../../../app/app_services.dart';
import '../../../core/format/formatters.dart';
import '../../../core/widgets/async_view.dart';
import '../../../core/widgets/auth_image.dart';
import '../../../core/theme/app_colors.dart';
import '../../../core/widgets/page_heading.dart';
import '../../notifications/domain/notification_models.dart';
import '../domain/announcement_models.dart';

class AnnouncementDetailScreen extends StatelessWidget {
  const AnnouncementDetailScreen({super.key, required this.announcementId});

  final String announcementId;

  @override
  Widget build(BuildContext context) {
    final services = AppScope.of(context);
    final repo = services.announcements;
    return Scaffold(
      appBar: AppBar(title: const Text('Pengumuman')),
      body: AsyncView<Announcement>(
        load: () async {
          final item = await repo.detail(announcementId);
          services.notifications
              .markReadFor(NotificationType.announcement, announcementId)
              .ignore();
          return item;
        },
        refreshOn: services.dataChanged,
        builder: (context, item, _) => ListView(
          padding: const EdgeInsets.fromLTRB(16, 20, 16, 32),
          children: [
            PageHeading(
              kicker: '${item.categoryLabel.toUpperCase()} · ${item.from}',
              title: item.title,
              subtitle: [
                formatDateTime(item.publishedAt),
                if (item.editedAt != null)
                  'diperbarui ${formatDate(item.editedAt)}',
              ].join(' · '),
            ),
            const SizedBox(height: 16),
            SectionCard(
              children: [
                if (item.hasImage) ...[
                  ClipRRect(
                    borderRadius: BorderRadius.circular(12),
                    child: AuthImage(
                      path: repo.imagePath(item.id),
                      semanticLabel: 'Gambar pengumuman ${item.title}',
                      height: 220,
                    ),
                  ),
                  const SizedBox(height: 16),
                ],
                SelectableText(
                  item.body,
                  style: Theme.of(context).textTheme.bodyLarge?.copyWith(
                    height: 1.5,
                    color: AppColors.ink,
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
