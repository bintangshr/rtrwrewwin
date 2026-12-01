import 'package:flutter_test/flutter_test.dart';
import 'package:rewwin/features/notifications/domain/notification_models.dart';

void main() {
  test('tipe push pengurus mengarah ke rute staff', () {
    expect(
      notificationRoute(NotificationType.emergencyNew, 'e1'),
      '/staff/emergencies/e1',
    );
    expect(
      notificationRoute(NotificationType.letterWaiting, 'l1'),
      '/staff/letters/l1',
    );
    expect(
      notificationRoute(NotificationType.complaintNew, 'c1'),
      '/staff/complaints/c1',
    );
    expect(
      notificationRoute(NotificationType.registrationNew, 'h1'),
      '/staff/notifications',
    );
    expect(
      notificationRoute(NotificationType.depositSubmitted, 'd1'),
      '/staff/notifications',
    );
    expect(isStaffNotificationType(NotificationType.emergencyNew), isTrue);
    expect(isStaffNotificationType(NotificationType.emergency), isFalse);
    expect(
      notificationRoute(NotificationType.shiftAssigned, 's1'),
      '/staff?tab=shifts',
    );
    expect(
      notificationRoute(NotificationType.emergencyHandling, 'e1'),
      '/staff/emergencies/e1',
    );
    expect(isStaffNotificationType(NotificationType.shiftAssigned), isTrue);
    expect(isStaffNotificationType(NotificationType.emergencyHandling), isTrue);
  });
}
