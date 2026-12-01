import 'package:flutter/material.dart';

import '../format/formatters.dart';
import '../theme/app_colors.dart';

class TimelineEntry {
  const TimelineEntry({
    required this.title,
    required this.at,
    this.note,
    this.tone = AppColors.navy,
    this.attachment,
  });

  final String title;
  final DateTime? at;
  final String? note;
  final Color tone;

  /// Harus bertinggi tetap; baris timeline diukur dengan IntrinsicHeight.
  final Widget? attachment;

  TimelineEntry withAttachment(Widget? attachment) => TimelineEntry(
    title: title,
    at: at,
    note: note,
    tone: tone,
    attachment: attachment,
  );
}

class EventTimeline extends StatelessWidget {
  const EventTimeline({super.key, required this.entries});

  final List<TimelineEntry> entries;

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    return Column(
      children: [
        for (var i = 0; i < entries.length; i++)
          IntrinsicHeight(
            child: Row(
              crossAxisAlignment: CrossAxisAlignment.stretch,
              children: [
                SizedBox(
                  width: 22,
                  child: Column(
                    children: [
                      Container(
                        margin: const EdgeInsets.only(top: 4),
                        width: 12,
                        height: 12,
                        decoration: BoxDecoration(
                          color: entries[i].tone,
                          shape: BoxShape.circle,
                        ),
                      ),
                      if (i < entries.length - 1)
                        Expanded(
                          child: Container(width: 2, color: AppColors.outline),
                        ),
                    ],
                  ),
                ),
                const SizedBox(width: 10),
                Expanded(
                  child: Padding(
                    padding: const EdgeInsets.only(bottom: 16),
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Text(
                          entries[i].title,
                          style: theme.textTheme.titleMedium,
                        ),
                        const SizedBox(height: 2),
                        Text(
                          formatDateTime(entries[i].at),
                          style: theme.textTheme.labelMedium?.copyWith(
                            color: AppColors.muted,
                          ),
                        ),
                        if (entries[i].note != null &&
                            entries[i].note!.isNotEmpty) ...[
                          const SizedBox(height: 6),
                          Text(
                            entries[i].note!,
                            style: theme.textTheme.bodyMedium,
                          ),
                        ],
                        if (entries[i].attachment != null) ...[
                          const SizedBox(height: 8),
                          entries[i].attachment!,
                        ],
                      ],
                    ),
                  ),
                ),
              ],
            ),
          ),
      ],
    );
  }
}
