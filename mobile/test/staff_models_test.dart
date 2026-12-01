import 'package:flutter_test/flutter_test.dart';
import 'package:rewwin/core/widgets/status_tracker.dart';
import 'package:rewwin/features/complaints/domain/complaint_models.dart';
import 'package:rewwin/features/letters/domain/letter_models.dart';
import 'package:rewwin/features/letters/domain/letter_progress.dart';
import 'package:rewwin/features/staff/domain/staff_models.dart';
import 'package:rewwin/features/staff/presentation/widgets/staff_tracker.dart';

/// Bentuk `GET /letters/:id` (lihat letter.service.ts getLetter).
Map<String, dynamic> _letterJson({
  String status = 'WAIT_RT',
  String flow = 'RT_RW',
  bool canSign = true,
  List<Map<String, dynamic>> events = const [],
}) => {
  'id': 'l1',
  'code': 'SRT-000012',
  'template': {'id': 't1', 'name': 'Surat Domisili', 'flow': flow},
  'applicant': {
    'householdId': 'h1',
    'name': 'Siti',
    'nikMasked': '3201******0001',
  },
  'rt': {'id': 'r1', 'code': '03'},
  'status': status,
  'number': null,
  'needsAction': canSign,
  'hasDocument': false,
  'createdAt': '2026-10-10T01:00:00Z',
  'updatedAt': '2026-10-10T01:00:00Z',
  'version': 4,
  'fields': [
    {'key': 'keperluan', 'label': 'Keperluan', 'type': 'text', 'value': 'Bank'},
  ],
  'attachments': [
    {
      'key': 'ktp',
      'name': 'KTP kepala keluarga',
      'type': 'image/jpeg',
      'size': null,
    },
    {'key': 'a1', 'name': 'kk.pdf', 'type': 'application/pdf', 'size': 2048},
  ],
  'events': events,
  'canSign': canSign,
  'canRevise': canSign,
  'canReject': canSign,
  'canCheck': false,
  'hasSignature': true,
};

void main() {
  test('StaffLetter membaca detail pengurus', () {
    final l = StaffLetter.fromJson(
      _letterJson(
        events: [
          {
            'action': 'SUBMIT',
            'note': null,
            'at': '2026-10-10T01:00:00Z',
            'actor': 'Warga (pemohon)',
          },
        ],
      ),
    );
    expect(l.letter.templateName, 'Surat Domisili');
    expect(l.flow, LetterFlow.rtRw);
    expect(l.applicantName, 'Siti');
    expect(l.rtCode, '03');
    expect(l.version, 4);
    expect(l.canSign, isTrue);
    expect(l.attachments.first.isImage, isTrue);
    expect(l.attachments.first.size, isNull);
    expect(l.attachments.last.size, 2048);
    expect(l.events.single.actor, 'Warga (pemohon)');
    expect(l.letter.fields.single.value, 'Bank');
  });

  test('giliran RT: "Perlu Anda cek", langkah RT menunggu Anda', () {
    final l = StaffLetter.fromJson(_letterJson());
    expect(staffLetterHeadline(l, StaffRole.rt), 'Perlu Anda cek');
    final rt = staffLetterSteps(l)[1];
    expect(rt.state, TrackState.current);
    expect(rt.pendingCaption, 'Menunggu Anda');
  });

  test('giliran RW: "Menunggu tanda tangan Anda"', () {
    final l = StaffLetter.fromJson(_letterJson(status: 'WAIT_RW'));
    expect(staffLetterHeadline(l, StaffRole.rw), 'Menunggu tanda tangan Anda');
  });

  test('dikembalikan ke warga: langkah warga "Menunggu warga"', () {
    final l = StaffLetter.fromJson(
      _letterJson(
        status: 'REVISION_CITIZEN',
        canSign: false,
        events: [
          {'action': 'SUBMIT', 'at': '2026-10-10T01:00:00Z'},
          {
            'action': 'REVISE',
            'note': 'Lampiran KK buram',
            'at': '2026-10-11T01:00:00Z',
          },
        ],
      ),
    );
    expect(l.letter.status, LetterStatus.revision);
    expect(staffLetterHeadline(l, StaffRole.rt), 'Dikembalikan ke warga');
    expect(staffLetterBody(l, StaffRole.rt), contains('Lampiran KK buram'));
    expect(staffLetterSteps(l).first.pendingCaption, 'Menunggu warga');
  });

  test('StaffComplaint: RT bisa memproses, RW hanya melihat', () {
    Map<String, dynamic> json({required bool handler}) => {
      'id': 'c1',
      'code': 'PGD-0007',
      'title': 'Lampu jalan mati',
      'category': 'FACILITY',
      'categoryLabel': 'Fasilitas umum',
      'status': 'NEW',
      'rt': {'id': 'r1', 'code': '03'},
      'reporter': {
        'householdId': 'h1',
        'name': 'Andi',
        'phone': '628123',
        'address': 'Jl. Melati No. 4',
      },
      'description': 'Sudah 3 hari',
      'location': 'Gang 2',
      'photos': ['p1'],
      'events': [
        {
          'action': 'SUBMIT',
          'at': '2026-10-10T01:00:00Z',
          'actor': 'Warga (pelapor)',
        },
      ],
      'createdAt': '2026-10-10T01:00:00Z',
      'closedAt': null,
      'version': 2,
      'needsAction': handler,
      'canProcess': handler,
      'canResolve': handler,
      'canReject': handler,
    };

    final rt = StaffComplaint.fromJson(json(handler: true));
    expect(rt.complaint.status, ComplaintStatus.submitted);
    expect(rt.reporterAddress, 'Jl. Melati No. 4');
    expect(rt.actors.single, 'Warga (pelapor)');
    expect(rt.canAct, isTrue);
    expect(staffComplaintHeadline(rt), 'Pengaduan baru, perlu ditanggapi');

    final rw = StaffComplaint.fromJson(json(handler: false));
    expect(rw.canAct, isFalse);
    expect(staffComplaintHeadline(rw), 'Menunggu ditanggapi RT');
    expect(staffComplaintBody(rw), contains('Admin RW hanya dapat melihat'));
  });

  test('StaffProfile: label jabatan dan modul', () {
    final p = StaffProfile.fromJson({
      'name': 'Budi',
      'role': 'RT_ADMIN',
      'position': 'KETUA',
      'rt': {'code': '03'},
      'hasActiveSignature': false,
      'modules': ['dashboard', 'letters'],
    });
    expect(p.roleLabel, 'Ketua RT 03');
    expect(p.canLetters, isTrue);
    expect(p.canComplaints, isFalse);
    expect(p.household, isNull);
  });

  test('StaffProfile: household tertaut dari /me', () {
    final p = StaffProfile.fromJson({
      'name': 'Budi',
      'role': 'RT_ADMIN',
      'position': 'KETUA',
      'rt': {'code': '01'},
      'hasActiveSignature': false,
      'modules': const <String>[],
      'household': {
        'id': 'hh-1',
        'headName': 'Budi Santoso',
        'rt': {'id': 'rt-1', 'code': 'RT 01'},
      },
    });
    expect(p.household?.id, 'hh-1');
    expect(p.household?.headName, 'Budi Santoso');
    expect(p.household?.rtCode, 'RT 01');
  });

  test('StaffProfile SECURITY: Satpam, bukan RT', () {
    final p = StaffProfile.fromJson({
      'name': 'Joko',
      'role': 'SECURITY',
      'position': null,
      'modules': ['emergencies'],
    });
    expect(p.role, StaffRole.security);
    expect(p.isSecurity, isTrue);
    expect(p.roleLabel, 'Satpam');
    expect(p.badgeLabel, 'SATPAM');
    expect(p.canEmergencies, isTrue);
    expect(p.canShifts, isTrue);
    expect(p.canLetters, isFalse);
  });

  test('StaffProfile PIC Keamanan RW', () {
    final p = StaffProfile.fromJson({
      'name': 'Sari',
      'role': 'RW_ADMIN',
      'position': 'KEAMANAN',
      'title': 'PIC Keamanan RW',
      'modules': ['security', 'settings', 'emergencies'],
    });
    expect(p.role, StaffRole.rw);
    expect(p.roleLabel, 'PIC Keamanan RW');
    expect(p.canShifts, isTrue);
    expect(p.isSecurity, isFalse);
    expect(p.canSendAnnouncement, isFalse);
  });

  test('matriks tab mobile mengikuti modul GET /me', () {
    Map<String, dynamic> me({
      required String role,
      String? position,
      required List<String> modules,
      List<String> permissions = const [],
    }) => {
      'name': 'X',
      'role': role,
      'position': position,
      'modules': modules,
      'permissions': permissions,
    };

    final satpam = StaffProfile.fromJson(
      me(role: 'SECURITY', modules: ['emergencies']),
    );
    expect(satpam.canLetters, isFalse);
    expect(satpam.canAnnouncements, isFalse);
    expect(satpam.canComplaints, isFalse);
    expect(satpam.canEmergencies, isTrue);
    expect(satpam.canShifts, isTrue);

    final pic = StaffProfile.fromJson(
      me(
        role: 'RW_ADMIN',
        position: 'KEAMANAN',
        modules: ['security', 'settings', 'emergencies'],
      ),
    );
    expect(pic.canLetters, isFalse);
    expect(pic.canShifts, isTrue);
    expect(pic.canEmergencies, isTrue);

    final bendaharaRw = StaffProfile.fromJson(
      me(
        role: 'RW_ADMIN',
        position: 'BENDAHARA',
        modules: ['dashboard', 'finance', 'settings', 'emergencies'],
      ),
    );
    expect(bendaharaRw.canLetters, isFalse);
    expect(bendaharaRw.canAnnouncements, isFalse);
    expect(bendaharaRw.canShifts, isFalse);
    expect(bendaharaRw.canEmergencies, isTrue);

    final sekretarisRw = StaffProfile.fromJson(
      me(
        role: 'RW_ADMIN',
        position: 'SEKRETARIS',
        modules: [
          'dashboard',
          'letters',
          'households',
          'announcements',
          'settings',
          'emergencies',
        ],
      ),
    );
    expect(sekretarisRw.canLetters, isTrue);
    expect(sekretarisRw.canSendAnnouncement, isTrue);
    expect(sekretarisRw.canShifts, isFalse);

    final ketuaRt = StaffProfile.fromJson(
      me(
        role: 'RT_ADMIN',
        position: 'KETUA',
        modules: [
          'dashboard',
          'letters',
          'complaints',
          'announcements',
          'emergencies',
        ],
        permissions: ['letter.sign_rt', 'complaint.handle', 'announcement.send_rt'],
      ),
    );
    expect(ketuaRt.canLetters, isTrue);
    expect(ketuaRt.canComplaints, isTrue);
    expect(ketuaRt.canSendAnnouncement, isTrue);
    expect(ketuaRt.canShifts, isFalse);

    final bendaharaRt = StaffProfile.fromJson(
      me(
        role: 'RT_ADMIN',
        position: 'BENDAHARA',
        modules: ['dashboard', 'announcements', 'emergencies'],
      ),
    );
    expect(bendaharaRt.canLetters, isFalse);
    expect(bendaharaRt.canComplaints, isFalse);
    expect(bendaharaRt.canSendAnnouncement, isFalse);
    expect(bendaharaRt.canEmergencies, isTrue);
  });
}
