import '../../../core/format/formatters.dart';
import '../../../core/network/json.dart';
import '../../../core/theme/app_colors.dart';
import '../../../core/widgets/event_timeline.dart';
import '../../../core/widgets/status_chip.dart';
import 'letter_progress.dart';

enum LetterStatus {
  waitRt('WAIT_RT', 'Menunggu TTD RT', StatusTone.warning),
  waitRw('WAIT_RW', 'Menunggu TTD RW', StatusTone.info),
  revision('REVISION_CITIZEN', 'Perlu diperbaiki', StatusTone.danger),
  signed('SIGNED', 'Selesai', StatusTone.success),
  rejected('REJECTED', 'Ditolak', StatusTone.danger);

  const LetterStatus(this.code, this.fallbackLabel, this.tone);
  final String code;
  final String fallbackLabel;
  final StatusTone tone;

  bool get inProgress => this == waitRt || this == waitRw;

  static LetterStatus parse(String? code) => values.firstWhere(
    (v) => v.code == code,
    orElse: () => LetterStatus.waitRt,
  );
}

enum FieldType {
  text,
  textarea,
  date,
  number;

  static FieldType parse(String? value) =>
      values.firstWhere((v) => v.name == value, orElse: () => FieldType.text);
}

class TemplateField {
  const TemplateField({
    required this.key,
    required this.type,
    required this.label,
    required this.required,
    this.maxLength,
  });

  final String key;
  final FieldType type;
  final String label;
  final bool required;
  final int? maxLength;

  factory TemplateField.fromJson(Json json) => TemplateField(
    key: json.str('key'),
    type: FieldType.parse(json.strOrNull('type')),
    label: json.str('label'),
    required: json.boolean('required'),
    maxLength: json['maxLength'] as int?,
  );
}

class LetterTemplate {
  const LetterTemplate({
    required this.id,
    required this.name,
    required this.description,
    required this.fields,
  });

  final String id;
  final String name;
  final String? description;
  final List<TemplateField> fields;

  factory LetterTemplate.fromJson(Json json) => LetterTemplate(
    id: json.str('id'),
    name: json.str('name'),
    description: json.strOrNull('description'),
    fields: json.list('fields').map(TemplateField.fromJson).toList(),
  );
}

class FilledField {
  const FilledField({required this.field, required this.value});

  final TemplateField field;
  final String? value;
}

class LetterAttachment {
  const LetterAttachment({required this.name, required this.size});

  final String name;
  final int size;

  factory LetterAttachment.fromJson(Json json) =>
      LetterAttachment(name: json.str('name'), size: json.integer('size'));
}

class LetterEvent {
  const LetterEvent({required this.action, this.note, this.at});

  final String action;
  final String? note;
  final DateTime? at;

  factory LetterEvent.fromJson(Json json) => LetterEvent(
    action: json.str('action'),
    note: json.strOrNull('note'),
    at: parseApiDate(json['at']),
  );

  TimelineEntry toTimeline() => switch (action) {
    'SUBMIT' => TimelineEntry(title: 'Diajukan', at: at, note: note),
    'RESUBMIT' => TimelineEntry(title: 'Diajukan ulang', at: at, note: note),
    'SIGN_RT' => TimelineEntry(
      title: 'Disetujui RT',
      at: at,
      note: note,
      tone: AppColors.success,
    ),
    'SIGN_RW' => TimelineEntry(
      title: 'Ditandatangani RW',
      at: at,
      note: note,
      tone: AppColors.success,
    ),
    'REVISE' => TimelineEntry(
      title: 'Dikembalikan untuk diperbaiki',
      at: at,
      note: note,
      tone: AppColors.warning,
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

class Letter {
  const Letter({
    required this.id,
    required this.code,
    required this.templateId,
    required this.templateName,
    required this.status,
    required this.statusLabel,
    required this.number,
    required this.note,
    required this.fields,
    required this.attachments,
    required this.canEdit,
    required this.hasDocument,
    required this.events,
    required this.createdAt,
    required this.finalizedAt,
    this.flow,
    this.externalPdf = false,
    this.hasSourcePdf = false,
    this.sourceFileName,
  });

  final String id;
  final String code;
  final String templateId;
  final String templateName;

  /// Null bila API belum mengirim `template.flow`; [LetterProgress] menebaknya.
  final LetterFlow? flow;

  /// Form PDF eksternal (Disdukcapil): bukan surat dari template isi form.
  final bool externalPdf;
  final bool hasSourcePdf;
  final String? sourceFileName;
  final LetterStatus status;
  final String statusLabel;
  final String? number;
  final String? note;
  final List<FilledField> fields;
  final List<LetterAttachment> attachments;
  final bool canEdit;
  final bool hasDocument;
  final List<LetterEvent> events;
  final DateTime? createdAt;
  final DateTime? finalizedAt;

  Map<String, String> get values => {
    for (final f in fields)
      if (f.value != null) f.field.key: f.value!,
  };

  factory Letter.fromJson(Json json) {
    final template = json.obj('template') ?? const {};
    final status = LetterStatus.parse(json.strOrNull('status'));
    final external =
        json.str('kind') == 'EXTERNAL_PDF' ||
        template.strOrNull('source') == 'EXTERNAL_PDF';
    return Letter(
      id: json.str('id'),
      code: json.str('code'),
      templateId: template.str('id'),
      templateName: template.str('name'),
      flow: LetterFlow.parse(template.strOrNull('flow')),
      externalPdf: external,
      hasSourcePdf: json.boolean('hasSourcePdf', external),
      sourceFileName: json.strOrNull('sourceFileName'),
      status: status,
      statusLabel: json.str('statusLabel', status.fallbackLabel),
      number: json.strOrNull('number'),
      note: json.strOrNull('note'),
      fields: json
          .list('fields')
          .map(
            (f) => FilledField(
              field: TemplateField.fromJson(f),
              value: f.strOrNull('value'),
            ),
          )
          .toList(),
      attachments: json
          .list('attachments')
          .map(LetterAttachment.fromJson)
          .toList(),
      canEdit: json.boolean('canEdit'),
      hasDocument: json.boolean('hasDocument'),
      events: json.list('events').map(LetterEvent.fromJson).toList(),
      createdAt: parseApiDate(json['createdAt']),
      finalizedAt: parseApiDate(json['finalizedAt']),
    );
  }
}
