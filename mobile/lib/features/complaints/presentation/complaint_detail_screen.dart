import 'package:flutter/material.dart';
import 'package:go_router/go_router.dart';

import '../../../app/app_router.dart';
import '../../../app/app_services.dart';
import '../../../core/format/formatters.dart';
import '../../../core/widgets/async_view.dart';
import '../../../core/widgets/auth_image.dart';
import '../../../core/widgets/event_timeline.dart';
import '../../../core/widgets/page_heading.dart';
import '../../../core/widgets/section_header.dart';
import '../../notifications/domain/notification_models.dart';
import '../domain/complaint_models.dart';
import 'widgets/complaint_tracker.dart';

class ComplaintDetailScreen extends StatelessWidget {
  const ComplaintDetailScreen({super.key, required this.complaintId});

  final String complaintId;

  @override
  Widget build(BuildContext context) {
    final services = AppScope.of(context);
    final repo = services.complaints;
    return Scaffold(
      appBar: AppBar(title: const Text('Detail laporan')),
      body: AsyncView<Complaint>(
        load: () async {
          final complaint = await repo.detail(complaintId);
          services.notifications
              .markReadFor(NotificationType.complaint, complaintId)
              .ignore();
          return complaint;
        },
        refreshOn: services.dataChanged,
        builder: (context, c, reload) => RefreshIndicator(
          onRefresh: reload,
          child: ListView(
            padding: const EdgeInsets.fromLTRB(16, 20, 16, 32),
            children: [
              PageHeading(
                kicker:
                    '${c.code} · ${c.typeLabel.toUpperCase()}'
                    '${c.isReport ? ' · ${c.categoryLabel.toUpperCase()}' : ''}',
                title: c.title,
                subtitle: 'Dikirim ${formatDateTime(c.createdAt)}',
              ),
              const SizedBox(height: 16),
              ComplaintStatusCard(
                complaint: c,
                action: c.status == ComplaintStatus.rejected
                    ? OutlinedButton.icon(
                        onPressed: () =>
                            context.push(AppRoutes.complaintCreate),
                        icon: const Icon(Icons.add_comment_outlined, size: 18),
                        label: const Text('Kirim lagi ke pengurus'),
                      )
                    : null,
              ),
              const SizedBox(height: 14),
              SectionCard(
                children: [
                  if (c.location != null)
                    InfoRow(label: 'Lokasi', value: c.location!),
                  Text(
                    c.description,
                    style: Theme.of(context).textTheme.bodyLarge,
                  ),
                  if (c.photos.isNotEmpty) ...[
                    const SizedBox(height: 14),
                    _Photos(complaintId: c.id, photoIds: c.photos),
                  ],
                ],
              ),
              const SizedBox(height: 14),
              SectionCard(
                children: [
                  const SectionHeader(
                    title: 'Riwayat lengkap',
                    kicker: 'PERJALANAN',
                  ),
                  const SizedBox(height: 14),
                  EventTimeline(
                    entries: c.events.reversed
                        .map(
                          (e) => e
                              .toTimeline(softResolve: !c.isReport)
                              .withAttachment(
                            e.photos.isEmpty
                                ? null
                                : _Photos(
                                    complaintId: c.id,
                                    photoIds: e.photos,
                                  ),
                          ),
                        )
                        .toList(),
                  ),
                ],
              ),
            ],
          ),
        ),
      ),
    );
  }
}

class _Photos extends StatelessWidget {
  const _Photos({required this.complaintId, required this.photoIds});

  final String complaintId;
  final List<String> photoIds;

  @override
  Widget build(BuildContext context) {
    final repo = AppScope.of(context).complaints;
    return Wrap(
      spacing: 8,
      runSpacing: 8,
      children: [
        for (var i = 0; i < photoIds.length; i++)
          SizedBox(
            width: 104,
            child: ClipRRect(
              borderRadius: BorderRadius.circular(10),
              child: AuthImage(
                path: repo.photoPath(complaintId, photoIds[i]),
                semanticLabel: 'Foto pengaduan ${i + 1}',
                height: 104,
              ),
            ),
          ),
      ],
    );
  }
}
