import '../../../core/format/formatters.dart';
import '../../../core/network/json.dart';

enum AnnouncementCategory {
  general('GENERAL', 'Umum'),
  event('EVENT', 'Kegiatan'),
  environment('ENVIRONMENT', 'Lingkungan'),
  administration('ADMINISTRATION', 'Administrasi'),
  security('SECURITY', 'Keamanan');

  const AnnouncementCategory(this.code, this.label);
  final String code;
  final String label;

  static AnnouncementCategory parse(String? value) => values.firstWhere(
    (v) => v.code == value,
    orElse: () => AnnouncementCategory.general,
  );
}

class Announcement {
  const Announcement({
    required this.id,
    required this.title,
    required this.body,
    required this.category,
    required this.categoryLabel,
    required this.from,
    required this.hasImage,
    required this.publishedAt,
    required this.editedAt,
    required this.read,
  });

  final String id;
  final String title;
  final String body;
  final AnnouncementCategory category;
  final String categoryLabel;
  final String from;
  final bool hasImage;
  final DateTime? publishedAt;
  final DateTime? editedAt;
  final bool read;

  factory Announcement.fromJson(Json json) {
    final category = AnnouncementCategory.parse(json.strOrNull('category'));
    return Announcement(
      id: json.str('id'),
      title: json.str('title'),
      body: json.str('body'),
      category: category,
      categoryLabel: json.str('categoryLabel', category.label),
      from: json.str('from'),
      hasImage: json.boolean('hasImage'),
      publishedAt: parseApiDate(json['publishedAt']),
      editedAt: parseApiDate(json['editedAt']),
      read: json.boolean('read'),
    );
  }

  Announcement markRead() => Announcement(
    id: id,
    title: title,
    body: body,
    category: category,
    categoryLabel: categoryLabel,
    from: from,
    hasImage: hasImage,
    publishedAt: publishedAt,
    editedAt: editedAt,
    read: true,
  );
}
