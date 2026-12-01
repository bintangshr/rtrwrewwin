import 'package:flutter_test/flutter_test.dart';
import 'package:rewwin/app/app_router.dart';
import 'package:rewwin/core/network/api_exception.dart';
import 'package:rewwin/features/emergencies/domain/emergency_models.dart';
import 'package:rewwin/features/notifications/domain/notification_models.dart';

void main() {
  test('daftar peringatan terbaca beserta meta.active', () {
    final page = EmergencyPage.fromJson({
      'data': [
        {
          'id': '59d96ac1',
          'category': 'HEALTH',
          'categoryLabel': 'Butuh bantuan kesehatan',
          'message': null,
          'status': 'ACTIVE',
          'sender': {
            'name': 'Budi Santoso',
            'rt': 'RT 01',
            'rtId': '3c4929f7',
            'houseNo': '12',
            'street': 'Jl. Mawar',
          },
          'createdAt': '2026-10-10T09:47:57.788Z',
          'closedAt': null,
          'closedBy': null,
          'closeNote': null,
          'mine': true,
        },
      ],
      'meta': {'page': 1, 'pageSize': 20, 'total': 1, 'active': 1},
    });

    expect(page.active, 1);
    final e = page.paged.items.single;
    expect(e.category, EmergencyCategory.health);
    expect(e.status, EmergencyStatus.active);
    expect(e.sender.address, 'No. 12, Jl. Mawar');
    expect(e.canCancel, isTrue);
  });

  test('HANDLING tidak jatuh ke ACTIVE', () {
    final e = Emergency.fromJson({
      'id': 'h1',
      'category': 'THEFT',
      'categoryLabel': 'Butuh bantuan, ada maling',
      'status': 'HANDLING',
      'sender': {'name': 'Budi', 'rt': 'RT 01'},
      'handledBy': {
        'name': 'Joko',
        'title': 'Satpam',
        'phone': '+628111',
      },
      'handledAt': '2026-10-21T15:00:00.000Z',
      'mine': true,
    });
    expect(e.status, EmergencyStatus.handling);
    expect(e.isOpen, isTrue);
    expect(e.canCancel, isTrue);
    expect(e.handledBy?.displayName, 'Joko · Satpam');
  });

  test('peringatan yang sudah ditangani tidak bisa dibatalkan', () {
    final e = Emergency.fromJson({
      'id': '091ba632',
      'category': 'OTHER',
      'categoryLabel': 'Butuh bantuan',
      'message': 'Pohon tumbang',
      'status': 'RESOLVED',
      'sender': {'name': 'Siti Aminah', 'rt': 'RT 02'},
      'closedBy': 'Ketua RW 08',
      'closeNote': 'Sudah dibantu',
      'mine': true,
    });
    expect(e.canCancel, isFalse);
    expect(e.sender.address, isEmpty);
    expect(e.closedBy, 'Ketua RW 08');
  });

  test('EMERGENCY_ACTIVE membawa id peringatan yang masih aktif', () {
    final e = ApiException.fromResponse(409, {
      'code': 'EMERGENCY_ACTIVE',
      'message': 'Masih ada peringatan darurat aktif.',
      'details': {'id': '59d96ac1'},
    });
    expect(e.code, 'EMERGENCY_ACTIVE');
    expect(e.refId, '59d96ac1');
  });

  test('notifikasi EMERGENCY membuka detail peringatan', () {
    final n = WargaNotification.fromJson({
      'id': 'n1',
      'type': 'EMERGENCY',
      'title': 'DARURAT: Butuh bantuan kesehatan',
      'body': 'Budi Santoso · RT 01',
      'refId': '59d96ac1',
      'read': false,
    });
    expect(n.type, NotificationType.emergency);
    expect(n.route, '/emergencies/59d96ac1');
  });

  test('tombol darurat hanya untuk akun yang sudah disetujui', () {
    expect(AppRoutes.needsApproval(AppRoutes.emergencyCreate), isTrue);
    expect(AppRoutes.needsApproval('/emergencies/abc'), isTrue);
  });
}
