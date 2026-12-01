import '../../../core/format/formatters.dart';
import '../../../core/network/json.dart';
import '../../../core/theme/app_colors.dart';
import '../../../core/widgets/event_timeline.dart';
import '../../../core/widgets/status_chip.dart';

enum ComplaintStatus {
  submitted('NEW', 'Terkirim', StatusTone.warning),
  inProgress('IN_PROGRESS', 'Diproses', StatusTone.info),
  done('DONE', 'Selesai', StatusTone.success),
  rejected('REJECTED', 'Ditolak', StatusTone.danger);

  const ComplaintStatus(this.code, this.fallbackLabel, this.tone);
  final String code;
  final String fallbackLabel;
  final StatusTone tone;

  bool get isOpen => this == submitted || this == inProgress;

  static ComplaintStatus parse(String? code) => values.firstWhere(
    (v) => v.code == code,
    orElse: () => ComplaintStatus.submitted,
  );
}

enum ComplaintType {
  critique('CRITIQUE', 'Kritik'),
  suggestion('SUGGESTION', 'Saran'),
  report('REPORT', 'Laporan');

  const ComplaintType(this.code, this.label);
  final String code;
  final String label;

  bool get needsCategory => this == report;

  static ComplaintType parse(String? code) => values.firstWhere(
    (v) => v.code == code,
    orElse: () => ComplaintType.report,
  );
}

class ComplaintCategory {
  const ComplaintCategory({required this.value, required this.label});

  final String value;
  final String label;

  factory ComplaintCategory.fromJson(Json json) =>
      ComplaintCategory(value: json.str('value'), label: json.str('label'));
}

class ComplaintTypeOption {
  const ComplaintTypeOption({required this.value, required this.label});

  final String value;
  final String label;

  ComplaintType get type => ComplaintType.parse(value);

  factory ComplaintTypeOption.fromJson(Json json) =>
      ComplaintTypeOption(value: json.str('value'), label: json.str('label'));
}

/// Hasil `GET /warga/complaints/categories`.
class ComplaintCatalog {
  const ComplaintCatalog({required this.categories, required this.types});

  final List<ComplaintCategory> categories;
  final List<ComplaintTypeOption> types;
}

class ComplaintEvent {
  const ComplaintEvent({
    required this.action,
    this.note,
    this.photos = const [],
    this.at,
  });

  final String action;
  final String? note;
  final List<String> photos;
  final DateTime? at;

  factory ComplaintEvent.fromJson(Json json) => ComplaintEvent(
    action: json.str('action'),
    note: json.strOrNull('note'),
    photos: json.strings('photos'),
    at: parseApiDate(json['at']),
  );

  TimelineEntry toTimeline({bool softResolve = false}) => switch (action) {
    'SUBMIT' => TimelineEntry(
      title: softResolve ? 'Masukan dikirim' : 'Pengaduan dikirim',
      at: at,
      note: note,
    ),
    'PROCESS' => TimelineEntry(title: 'Diproses pengurus', at: at, note: note),
    'RESOLVE' => TimelineEntry(
      title: softResolve ? 'Ditanggapi' : 'Selesai',
      at: at,
      note: note,
      tone: AppColors.success,
    ),
    'REJECT' => TimelineEntry(
      title: 'Ditolak',
      at: at,
      note: note,
      tone: AppColors.error,
    ),
    _ => TimelineEntry(title: action, at: at, note: note),
  };
}

class Complaint {
  const Complaint({
    required this.id,
    required this.code,
    required this.type,
    required this.typeLabel,
    required this.categoryLabel,
    required this.title,
    required this.description,
    required this.location,
    required this.status,
    required this.statusLabel,
    required this.photos,
    required this.events,
    required this.createdAt,
  });

  final String id;
  final String code;
  final ComplaintType type;
  final String typeLabel;
  final String categoryLabel;
  final String title;
  final String description;
  final String? location;
  final ComplaintStatus status;
  final String statusLabel;
  final List<String> photos;
  final List<ComplaintEvent> events;
  final DateTime? createdAt;

  bool get isReport => type == ComplaintType.report;

  factory Complaint.fromJson(Json json) {
    final status = ComplaintStatus.parse(json.strOrNull('status'));
    final type = ComplaintType.parse(json.strOrNull('type'));
    return Complaint(
      id: json.str('id'),
      code: json.str('code'),
      type: type,
      typeLabel: json.str('typeLabel', type.label),
      categoryLabel: json.str('categoryLabel', json.str('category')),
      title: json.str('title'),
      description: json.str('description'),
      location: json.strOrNull('location'),
      status: status,
      statusLabel: json.str('statusLabel', status.fallbackLabel),
      photos: json.strings('photos'),
      events: json.list('events').map(ComplaintEvent.fromJson).toList(),
      createdAt: parseApiDate(json['createdAt']),
    );
  }
}
