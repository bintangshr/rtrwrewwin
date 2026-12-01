import '../../../core/network/json.dart';
import '../../account/domain/account_models.dart';

class HomeSummary {
  const HomeSummary({
    required this.approval,
    required this.householdLocked,
    required this.name,
    required this.rt,
    required this.houseNo,
    required this.complete,
    required this.missing,
    required this.lettersInProgress,
    required this.lettersNeedFix,
    required this.lettersDone,
    required this.complaintsOpen,
    required this.announcementsUnread,
    required this.notificationsUnread,
  });

  final Approval approval;

  /// Data KK dari pengurus dikunci sampai RT menyetujui.
  final bool householdLocked;

  final String name;
  final String rt;
  final String? houseNo;
  final bool complete;
  final List<MissingItem> missing;

  /// `null` selama pendaftaran menunggu persetujuan RT.
  final int? lettersInProgress;
  final int? lettersNeedFix;
  final int? lettersDone;
  final int? complaintsOpen;
  final int? announcementsUnread;
  final int notificationsUnread;

  factory HomeSummary.fromJson(Json json) {
    final registration = json.obj('registration') ?? const {};
    final household = json.obj('household') ?? const {};
    final letters = json.obj('letters');
    final locked = registration.boolean('householdLocked');
    return HomeSummary(
      approval: Approval.parse(registration.strOrNull('status')),
      householdLocked: locked,
      // `null` selama householdLocked (data KK pengurus belum dibuka untuk pendaftar).
      name: household.strOrNull('name') ?? (locked ? 'Menunggu persetujuan' : 'Warga'),
      rt: household.str('rt'),
      houseNo: household.strOrNull('houseNo'),
      complete: household.boolean('complete'),
      missing: household.list('missing').map(MissingItem.fromJson).toList(),
      lettersInProgress: letters?.integer('inProgress'),
      lettersNeedFix: letters?.integer('needFix'),
      lettersDone: letters?.integer('done'),
      complaintsOpen: json.obj('complaints')?.integer('open'),
      announcementsUnread: json.obj('announcements')?.integer('unread'),
      notificationsUnread: json.obj('notifications')?.integer('unread') ?? 0,
    );
  }
}
