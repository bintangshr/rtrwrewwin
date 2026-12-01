import 'package:flutter_test/flutter_test.dart';
import 'package:rewwin/features/home/domain/home_summary.dart';
import 'package:rewwin/features/letters/domain/letter_models.dart';
import 'package:rewwin/features/notifications/domain/notification_models.dart';

void main() {
  test('surat perlu revisi bisa diedit dan isiannya terbaca', () {
    final letter = Letter.fromJson({
      'id': 'l1',
      'code': 'SR-0007',
      'template': {'id': 't1', 'name': 'Surat Keterangan Domisili'},
      'status': 'REVISION_CITIZEN',
      'statusLabel': 'Perlu diperbaiki',
      'note': 'Lengkapi keperluan.',
      'fields': [
        {
          'key': 'purpose',
          'label': 'Keperluan',
          'type': 'textarea',
          'required': true,
          'value': 'Membuka rekening',
        },
      ],
      'attachments': [
        {'name': 'ktp.jpg', 'type': 'image/jpeg', 'size': 2048},
      ],
      'canEdit': true,
      'hasDocument': false,
      'events': [
        {'action': 'SUBMIT', 'at': '2026-10-01T02:00:00Z'},
        {
          'action': 'REVISE',
          'note': 'Lengkapi keperluan.',
          'at': '2026-10-02T02:00:00Z',
        },
      ],
      'createdAt': '2026-10-01T02:00:00Z',
    });
    expect(letter.status, LetterStatus.revision);
    expect(letter.canEdit, isTrue);
    expect(letter.values, {'purpose': 'Membuka rekening'});
    expect(letter.fields.single.field.type, FieldType.textarea);
    expect(
      letter.events.last.toTimeline().title,
      'Dikembalikan untuk diperbaiki',
    );
  });

  test('status surat tidak dikenal tidak membuat aplikasi crash', () {
    expect(LetterStatus.parse('BARU'), LetterStatus.waitRt);
  });

  test('beranda akun pending: kartu surat/pengaduan/pengumuman null', () {
    final home = HomeSummary.fromJson({
      'registration': {'status': 'PENDING'},
      'household': {
        'name': 'Budi',
        'rt': 'RT 02',
        'houseNo': null,
        'complete': false,
        'missing': [
          {'key': 'ktp', 'label': 'Foto KTP'},
        ],
      },
      'letters': null,
      'complaints': null,
      'announcements': null,
      'notifications': {'unread': 3},
    });
    expect(home.lettersInProgress, isNull);
    expect(home.complaintsOpen, isNull);
    expect(home.announcementsUnread, isNull);
    expect(home.missing.single.key, 'ktp');
    expect(home.notificationsUnread, 3);
  });

  test('notifikasi diarahkan ke layar sesuai tipe', () {
    WargaNotification n(String type, [String? ref]) =>
        WargaNotification.fromJson({
          'id': 'n',
          'type': type,
          'title': 't',
          'body': 'b',
          'refId': ref,
          'read': false,
        });
    expect(n('LETTER', 'l1').route, '/letters/l1');
    expect(n('COMPLAINT', 'c1').route, '/complaints/c1');
    expect(n('ANNOUNCEMENT', 'a1').route, '/announcements/a1');
    expect(n('IPL', 'p1').route, '/');
    expect(n('ACCOUNT').route, '/');
    expect(n('LETTER').route, '/');
  });
}
