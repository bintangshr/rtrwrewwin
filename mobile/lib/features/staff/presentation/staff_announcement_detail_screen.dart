import 'package:flutter/material.dart';

import '../../../app/app_services.dart';
import '../../../core/format/formatters.dart';
import '../../../core/theme/app_colors.dart';
import '../../../core/widgets/async_view.dart';
import '../../../core/widgets/auth_image.dart';
import '../../../core/widgets/page_heading.dart';
import '../domain/staff_models.dart';

class StaffAnnouncementDetailScreen extends StatelessWidget {
  const StaffAnnouncementDetailScreen({
    super.key,
    required this.announcementId,
  });

  final String announcementId;

  @override
  Widget build(BuildContext context) {
    final repo = AppScope.of(context).staff;
    return Scaffold(
      appBar: AppBar(title: const Text('Pengumuman')),
      body: AsyncView<StaffAnnouncement>(
        load: () => repo.announcement(announcementId),
        refreshOn: AppScope.of(context).dataChanged,
        builder: (context, item, _) => ListView(
          padding: const EdgeInsets.fromLTRB(16, 20, 16, 32),
          children: [
            PageHeading(
              kicker: '${item.categoryLabel} · ${item.fromLabel}',
              title: item.title,
              subtitle: formatDateTime(item.publishedAt),
            ),
            const SizedBox(height: 16),
            if (item.hasImage) ...[
              ClipRRect(
                borderRadius: BorderRadius.circular(16),
                child: AuthImage(
                  path: repo.announcementImagePath(item.id),
                  semanticLabel: 'Gambar pengumuman',
                  fit: BoxFit.cover,
                ),
              ),
              const SizedBox(height: 16),
            ],
            Text(
              item.body,
              style: Theme.of(context).textTheme.bodyLarge?.copyWith(
                color: AppColors.ink,
                height: 1.5,
              ),
            ),
          ],
        ),
      ),
    );
  }
}
