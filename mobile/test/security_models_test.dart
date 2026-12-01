import 'package:flutter_test/flutter_test.dart';
import 'package:rewwin/core/format/formatters.dart';
import 'package:rewwin/features/emergencies/domain/emergency_models.dart';
import 'package:rewwin/features/security/domain/shift_models.dart';
import 'package:rewwin/features/staff/domain/staff_models.dart';

void main() {
  test('GET /security/me: onDuty + shift', () {
    final me = DutyStatus.fromJson({
      'onDuty': true,
      'shift': {
        'id': 'sh1',
        'guard': {
          'id': 'g1',
          'name': 'Joko',
          'phone': '+628111',
          'active': true,
        },
        'startsAt': '2026-10-21T15:00:00.000Z',
        'endsAt': '2026-10-21T23:00:00.000Z',
        'allRts': false,
        'rts': [
          {'id': 'r1', 'code': 'RT 01'},
          {'id': 'r2', 'code': 'RT 02'},
        ],
        'note': 'Pos gerbang',
      },
    });
    expect(me.onDuty, isTrue);
    expect(me.shift?.areaLabel, 'RT 01, RT 02');
    expect(me.shift?.hoursLabel, formatShiftRange(
      DateTime.parse('2026-10-21T15:00:00.000Z'),
      DateTime.parse('2026-10-21T23:00:00.000Z'),
    ));
  });

  test('GET /warga/security/on-duty tanpa catatan internal', () {
    final duty = WargaOnDuty.fromJson({
      'at': '2026-10-21T16:00:00.000Z',
      'current': [
        {
          'id': 'sh1',
          'guard': {'name': 'Joko', 'phone': '+628111'},
          'startsAt': '2026-10-21T15:00:00.000Z',
          'endsAt': '2026-10-21T23:00:00.000Z',
          'allRts': true,
          'rts': <Map<String, dynamic>>[],
        },
      ],
      'next': <Map<String, dynamic>>[],
    });
    expect(duty.current.single.guard.name, 'Joko');
    expect(duty.current.single.areaLabel, 'Semua RT');
    expect(duty.current.single.note, isNull);
    expect(duty.nextChangeAt, DateTime.parse('2026-10-21T23:00:00.000Z'));
  });

  test('StaffEmergency membaca canHandle', () {
    final s = StaffEmergency.fromJson({
      'id': 'e1',
      'category': 'HEALTH',
      'categoryLabel': 'Butuh bantuan kesehatan',
      'status': 'ACTIVE',
      'sender': {'name': 'Budi', 'rt': 'RT 01', 'phone': '+62812'},
      'mine': false,
      'canCancel': false,
      'canHandle': true,
      'canResolve': true,
    });
    expect(s.canHandle, isTrue);
    expect(s.canResolve, isTrue);
    expect(s.emergency.status, EmergencyStatus.active);
  });
}
