import '../../../core/format/formatters.dart';
import '../../../core/network/json.dart';

enum NotificationType {
  letter,
  complaint,
  announcement,
  account,
  emergency,
  emergencyNew,
  letterWaiting,
  complaintNew,
  depositSubmitted,
  registrationNew,
  passwordResetRequest,
  shiftAssigned,
  emergencyHandling,
  unknown,
}

NotificationType parseNotificationType(String? value) => switch (value) {
  'LETTER' => NotificationType.letter,
  'COMPLAINT' => NotificationType.complaint,
  'ANNOUNCEMENT' => NotificationType.announcement,
  'ACCOUNT' => NotificationType.account,
  'EMERGENCY' => NotificationType.emergency,
  'EMERGENCY_NEW' => NotificationType.emergencyNew,
  'LETTER_WAITING' => NotificationType.letterWaiting,
  'COMPLAINT_NEW' => NotificationType.complaintNew,
  'DEPOSIT_SUBMITTED' => NotificationType.depositSubmitted,
  'REGISTRATION_NEW' => NotificationType.registrationNew,
  'PASSWORD_RESET_REQUEST' => NotificationType.passwordResetRequest,
  'SHIFT_ASSIGNED' => NotificationType.shiftAssigned,
  'EMERGENCY_HANDLING' => NotificationType.emergencyHandling,
  _ => NotificationType.unknown,
};

bool isStaffNotificationType(NotificationType type) => switch (type) {
  NotificationType.emergencyNew ||
  NotificationType.letterWaiting ||
  NotificationType.complaintNew ||
  NotificationType.depositSubmitted ||
  NotificationType.registrationNew ||
  NotificationType.passwordResetRequest ||
  NotificationType.shiftAssigned ||
  NotificationType.emergencyHandling => true,
  _ => false,
};

bool isEmergencyPushType(NotificationType type) =>
    type == NotificationType.emergency || type == NotificationType.emergencyNew;

/// Layar tujuan sesuai `type` + `refId` (kotak notifikasi & push).
String notificationRoute(NotificationType type, String? refId) {
  final id = refId == null || refId.isEmpty ? null : refId;
  return switch (type) {
    NotificationType.letter when id != null => '/letters/$id',
    NotificationType.complaint when id != null => '/complaints/$id',
    NotificationType.announcement when id != null => '/announcements/$id',
    NotificationType.emergency when id != null => '/emergencies/$id',
    NotificationType.emergencyNew when id != null => '/staff/emergencies/$id',
    NotificationType.emergencyHandling when id != null =>
      '/staff/emergencies/$id',
    NotificationType.letterWaiting when id != null => '/staff/letters/$id',
    NotificationType.complaintNew when id != null => '/staff/complaints/$id',
    NotificationType.shiftAssigned => '/staff?tab=shifts',
    NotificationType.depositSubmitted ||
    NotificationType.registrationNew ||
    NotificationType.passwordResetRequest => '/staff/notifications',
    _ => '/',
  };
}

class WargaNotification {
  const WargaNotification({
    required this.id,
    required this.type,
    required this.title,
    required this.body,
    required this.refId,
    required this.read,
    required this.createdAt,
  });

  final String id;
  final NotificationType type;
  final String title;
  final String body;
  final String? refId;
  final bool read;
  final DateTime? createdAt;

  String get route => notificationRoute(type, refId);

  WargaNotification markRead() => WargaNotification(
    id: id,
    type: type,
    title: title,
    body: body,
    refId: refId,
    read: true,
    createdAt: createdAt,
  );

  factory WargaNotification.fromJson(Json json) => WargaNotification(
    id: json.str('id'),
    type: parseNotificationType(json.strOrNull('type')),
    title: json.str('title'),
    body: json.str('body'),
    refId: json.strOrNull('refId'),
    read: json.boolean('read'),
    createdAt: parseApiDate(json['createdAt']),
  );
}
