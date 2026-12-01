import '../../../core/format/formatters.dart';
import '../../../core/network/json.dart';
import '../../complaints/domain/complaint_models.dart';
import '../../emergencies/domain/emergency_models.dart';
import '../../letters/domain/letter_models.dart';
import '../../letters/domain/letter_progress.dart';

enum StaffRole {
  rt,
  rw,
  security;

  static StaffRole parse(String? value) => switch (value) {
    'RW_ADMIN' => rw,
    'SECURITY' => security,
    _ => rt,
  };
}

/// KK yang ditautkan ke akun pengurus (`GET /me`.household).
class StaffHousehold {
  const StaffHousehold({
    required this.id,
    required this.headName,
    required this.rtCode,
  });

  final String id;
  final String headName;
  final String? rtCode;

  factory StaffHousehold.fromJson(Json json) => StaffHousehold(
    id: json.str('id'),
    headName: json.str('headName'),
    rtCode: json.obj('rt')?.strOrNull('code'),
  );
}

/// Profil pengurus dari `GET /me`.
class StaffProfile {
  const StaffProfile({
    required this.name,
    required this.role,
    required this.position,
    required this.title,
    required this.rtCode,
    required this.mustChangePassword,
    required this.hasActiveSignature,
    required this.modules,
    required this.permissions,
    this.household,
  });

  final String name;
  final StaffRole role;
  final String? position;
  final String? title;
  final String? rtCode;
  final bool mustChangePassword;
  final bool hasActiveSignature;
  final Set<String> modules;
  final Set<String> permissions;

  /// Null bila Ketua RW belum menautkan KK ke akun ini.
  final StaffHousehold? household;

  bool get isSecurity => role == StaffRole.security;
  bool get isRw => role == StaffRole.rw;
  bool get isRt => role == StaffRole.rt;

  bool get canLetters => modules.contains('letters');
  bool get canComplaints => modules.contains('complaints');
  bool get canEmergencies => modules.contains('emergencies');
  bool get canAnnouncements => modules.contains('announcements');

  /// Satpam lihat jadwalnya; PIC Keamanan / Ketua RW lihat semua (modul `security`).
  bool get canShifts => isSecurity || modules.contains('security');
  bool get canSendAnnouncement =>
      canAnnouncements &&
      (role == StaffRole.rw || permissions.contains('announcement.send_rt'));

  String get badgeLabel => switch (role) {
    StaffRole.security => 'SATPAM',
    StaffRole.rw => 'RW',
    StaffRole.rt => 'RT',
  };

  /// Mis. "Ketua RT 03", "Satpam", atau "PIC Keamanan RW".
  String get roleLabel {
    if (role == StaffRole.security) {
      return title?.isNotEmpty == true ? title! : 'Satpam';
    }
    if (role == StaffRole.rw && position == 'KEAMANAN') {
      return title?.isNotEmpty == true ? title! : 'PIC Keamanan RW';
    }
    final area = role == StaffRole.rw ? 'RW' : 'RT ${rtCode ?? ''}'.trim();
    final pos = switch (position) {
      'KETUA' => 'Ketua',
      'SEKRETARIS' => 'Sekretaris',
      'BENDAHARA' => 'Bendahara',
      'STAF' => 'Staf',
      _ => 'Pengurus',
    };
    return title?.isNotEmpty == true ? '$title · $area' : '$pos $area';
  }

  factory StaffProfile.fromJson(Json json) {
    final hh = json.obj('household');
    return StaffProfile(
      name: json.str('name'),
      role: StaffRole.parse(json.strOrNull('role')),
      position: json.strOrNull('position'),
      title: json.strOrNull('title'),
      rtCode: json.obj('rt')?.strOrNull('code'),
      mustChangePassword: json.boolean('mustChangePassword'),
      hasActiveSignature: json.boolean('hasActiveSignature'),
      modules: json.strings('modules').toSet(),
      permissions: json.strings('permissions').toSet(),
      household: hh == null ? null : StaffHousehold.fromJson(hh),
    );
  }
}

/// Pengumuman sisi pengurus (`GET /announcements`).
class StaffAnnouncement {
  const StaffAnnouncement({
    required this.id,
    required this.title,
    required this.body,
    required this.categoryLabel,
    required this.fromLabel,
    required this.hasImage,
    required this.publishedAt,
    required this.canEdit,
  });

  final String id;
  final String title;
  final String body;
  final String categoryLabel;
  final String fromLabel;
  final bool hasImage;
  final DateTime? publishedAt;
  final bool canEdit;

  factory StaffAnnouncement.fromJson(Json json) {
    final from = json['from'];
    String fromLabel = 'RW';
    if (from is Map) {
      final type = from['type']?.toString();
      if (type == 'RT') {
        final rt = from['rt'];
        final code = rt is Map ? rt['code']?.toString() : null;
        fromLabel = code == null || code.isEmpty ? 'RT' : 'RT $code';
      } else {
        fromLabel = 'RW';
      }
    }
    return StaffAnnouncement(
      id: json.str('id'),
      title: json.str('title'),
      body: json.str('body'),
      categoryLabel: json.str('categoryLabel', 'Umum'),
      fromLabel: fromLabel,
      hasImage: json.boolean('hasImage'),
      publishedAt: parseApiDate(json['publishedAt']),
      canEdit: json.boolean('canEdit'),
    );
  }
}

class StaffEvent {
  const StaffEvent({required this.action, this.note, this.at, this.actor});

  final String action;
  final String? note;
  final DateTime? at;
  final String? actor;
}

/// Hasil `POST /letters/sign` (TTD massal Admin RW).
class BulkSignResult {
  const BulkSignResult({
    required this.signed,
    required this.failed,
    required this.firstError,
  });

  final int signed;
  final int failed;
  final String? firstError;

  factory BulkSignResult.fromJson(Json json) {
    String? firstError;
    for (final r in json.list('results')) {
      if (!r.boolean('ok')) {
        firstError = r.strOrNull('message');
        break;
      }
    }
    return BulkSignResult(
      signed: json.integer('signed'),
      failed: json.integer('failed'),
      firstError: firstError,
    );
  }
}

/// Lampiran surat yang bisa dibuka pengurus (`key` = "ktp" atau id berkas).
class StaffAttachment {
  const StaffAttachment({
    required this.key,
    required this.name,
    required this.type,
    this.size,
  });

  final String key;
  final String name;
  final String type;
  final int? size;

  bool get isImage => type.startsWith('image/');
}

/// Surat di sisi pengurus: data surat warga + pemohon, hak aksi, dan versi.
class StaffLetter {
  const StaffLetter({
    required this.letter,
    required this.applicantName,
    required this.applicantNik,
    required this.rtCode,
    required this.version,
    required this.needsAction,
    required this.canSign,
    required this.canRevise,
    required this.canReject,
    required this.canCheck,
    required this.hasSignature,
    required this.rwChecked,
    required this.attachments,
    required this.events,
    required this.updatedAt,
  });

  final Letter letter;
  final String applicantName;
  final String? applicantNik;
  final String? rtCode;
  final int version;
  final bool needsAction;
  final bool canSign;
  final bool canRevise;
  final bool canReject;
  final bool canCheck;
  final bool hasSignature;
  final bool rwChecked;
  final List<StaffAttachment> attachments;
  final List<StaffEvent> events;
  final DateTime? updatedAt;

  String get id => letter.id;
  LetterFlow get flow => LetterProgress.of(letter).flow;

  factory StaffLetter.fromJson(Json json) {
    final applicant = json.obj('applicant') ?? const {};
    return StaffLetter(
      // Lampiran pengurus punya `key` & ukuran opsional; dibaca terpisah.
      letter: Letter.fromJson({...json, 'attachments': const []}),
      applicantName: applicant.str('name'),
      applicantNik: applicant.strOrNull('nikMasked'),
      rtCode: json.obj('rt')?.strOrNull('code'),
      version: json.integer('version'),
      needsAction: json.boolean('needsAction'),
      canSign: json.boolean('canSign'),
      canRevise: json.boolean('canRevise'),
      canReject: json.boolean('canReject'),
      canCheck: json.boolean('canCheck'),
      hasSignature: json.boolean('hasSignature'),
      rwChecked: json['rwChecked'] != null,
      attachments: [
        for (final a in json.list('attachments'))
          StaffAttachment(
            key: a.str('key'),
            name: a.str('name'),
            type: a.str('type'),
            size: a['size'] is num ? (a['size'] as num).toInt() : null,
          ),
      ],
      events: [
        for (final e in json.list('events'))
          StaffEvent(
            action: e.str('action'),
            note: e.strOrNull('note'),
            at: parseApiDate(e['at']),
            actor: e.strOrNull('actor'),
          ),
      ],
      updatedAt: parseApiDate(json['updatedAt']),
    );
  }
}

/// Pengaduan di sisi pengurus: data pengaduan + pelapor, hak aksi, dan versi.
class StaffComplaint {
  const StaffComplaint({
    required this.complaint,
    required this.reporterName,
    required this.reporterPhone,
    required this.reporterAddress,
    required this.rtCode,
    required this.version,
    required this.needsAction,
    required this.canProcess,
    required this.canResolve,
    required this.canReject,
    required this.actors,
    required this.closedAt,
  });

  final Complaint complaint;
  final String reporterName;
  final String? reporterPhone;
  final String? reporterAddress;
  final String? rtCode;
  final int version;
  final bool needsAction;
  final bool canProcess;
  final bool canResolve;
  final bool canReject;

  /// Nama pelaku per kejadian, sejajar dengan `complaint.events`.
  final List<String?> actors;
  final DateTime? closedAt;

  DateTime? get updatedAt =>
      complaint.events.lastOrNull?.at ?? closedAt ?? complaint.createdAt;

  String get id => complaint.id;
  bool get canAct => canProcess || canResolve || canReject;

  factory StaffComplaint.fromJson(Json json) {
    final reporter = json.obj('reporter') ?? const {};
    return StaffComplaint(
      complaint: Complaint.fromJson(json),
      reporterName: reporter.str('name'),
      reporterPhone: reporter.strOrNull('phone'),
      reporterAddress: reporter.strOrNull('address'),
      rtCode: json.obj('rt')?.strOrNull('code'),
      version: json.integer('version'),
      needsAction: json.boolean('needsAction'),
      canProcess: json.boolean('canProcess'),
      canResolve: json.boolean('canResolve'),
      canReject: json.boolean('canReject'),
      actors: [for (final e in json.list('events')) e.strOrNull('actor')],
      closedAt: parseApiDate(json['closedAt']),
    );
  }
}

/// Peringatan darurat di sisi pengurus: hak batalkan / tangani / tandai selesai.
class StaffEmergency {
  const StaffEmergency({
    required this.emergency,
    required this.canCancel,
    required this.canHandle,
    required this.canResolve,
  });

  final Emergency emergency;

  /// Pengirim & masih terbuka (dari server).
  final bool canCancel;

  /// Masih ACTIVE dan akun ini boleh menekan "Saya tangani".
  final bool canHandle;

  /// Pengurus RW, RT tempat kejadian, atau satpam yang bertugas — bukan pengirim.
  final bool canResolve;

  String get id => emergency.id;
  String? get phone => emergency.sender.phone;
  bool get mine => emergency.mine;

  factory StaffEmergency.fromJson(Json json) => StaffEmergency(
    emergency: Emergency.fromJson(json),
    canCancel: json.boolean('canCancel'),
    canHandle: json.boolean('canHandle'),
    canResolve: json.boolean('canResolve'),
  );
}
