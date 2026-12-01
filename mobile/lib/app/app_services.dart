import 'package:flutter/widgets.dart';

import '../core/config/app_config.dart';
import '../core/network/api_client.dart';
import '../core/network/mode_store.dart';
import '../core/network/token_store.dart';
import '../core/widgets/auth_image.dart';
import '../features/account/data/account_repository.dart';
import '../features/account/domain/session_controller.dart';
import '../features/announcements/data/announcement_repository.dart';
import '../features/complaints/data/complaint_repository.dart';
import '../features/emergencies/data/emergency_repository.dart';
import '../features/home/data/home_repository.dart';
import '../features/letters/data/letter_repository.dart';
import '../features/notifications/data/notification_repository.dart';
import '../features/notifications/data/push_service.dart';
import '../features/security/data/security_repository.dart';
import '../features/staff/data/staff_repository.dart';

/// Data di server mungkin berubah oleh pihak lain (pengurus, warga lain).
class RefreshSignal extends ChangeNotifier {
  void ping() => notifyListeners();
}

class AppServices {
  AppServices({required this.api, ApiClient? staffApi, this.enablePush = false})
    : staffApi =
          staffApi ??
          ApiClient(
            baseUrl: api.dio.options.baseUrl,
            tokens: MemoryTokenStore(),
          ),
      account = AccountRepository(api),
      home = HomeRepository(api),
      letters = LetterRepository(api),
      complaints = ComplaintRepository(api),
      announcements = AnnouncementRepository(api),
      emergencies = EmergencyRepository(api),
      notifications = NotificationRepository(api) {
    security = SecurityRepository(warga: api, staff: this.staffApi);
    notifications.bindStaff(this.staffApi);
  }

  factory AppServices.create() {
    final services = AppServices(
      api: ApiClient(baseUrl: AppConfig.apiBaseUrl, tokens: SecureTokenStore()),
      staffApi: ApiClient(
        baseUrl: AppConfig.apiBaseUrl,
        tokens: SecureTokenStore.staff(),
      ),
      enablePush: PushService.supported,
    );
    services.session.beforeStaffLogout = () async {
      await services.push?.unregisterStaffDevice();
    };
    services.session.beforeWargaLogout = () async {
      await services.push?.unregisterWargaDevice();
    };
    return services;
  }

  /// API warga (`/warga/*`).
  final ApiClient api;

  /// API pengurus (`/letters`, `/complaints`, `/emergencies`, `/me`).
  final ApiClient staffApi;

  /// Klien untuk unduhan berdasarkan path; semua endpoint warga berawalan `/warga/`.
  ApiClient clientFor(String path) =>
      path.startsWith('/warga/') ? api : staffApi;

  final bool enablePush;
  final AccountRepository account;
  final HomeRepository home;
  final LetterRepository letters;
  final ComplaintRepository complaints;
  final AnnouncementRepository announcements;
  final EmergencyRepository emergencies;
  final NotificationRepository notifications;
  late final SecurityRepository security;

  /// Layar daftar & detail memuat ulang diam-diam saat sinyal ini berbunyi.
  final RefreshSignal dataChanged = RefreshSignal();

  late final StaffRepository staff = StaffRepository(staffApi);

  late final SessionController session = SessionController(
    api: api,
    account: account,
    staffApi: staffApi,
    staffRepository: staff,
    modeStore: SecureModeStore(),
  )..addListener(_onSessionChanged);

  bool _hadWarga = false;
  bool _hadStaff = false;

  /// Bersihkan data milik sesi yang baru saja berakhir.
  void _onSessionChanged() {
    if (_hadWarga && !session.hasWarga) {
      AuthImage.clearCache();
      notifications.reset();
    }
    if (_hadStaff && !session.hasStaff) {
      AuthImage.clearCache();
      staff.reset();
      notifications.resetStaff();
    }
    _hadWarga = session.hasWarga;
    _hadStaff = session.hasStaff;
  }

  late final PushService? push = enablePush
      ? PushService(
          session: session,
          notifications: notifications,
          onDataChanged: dataChanged.ping,
        )
      : null;

  void dispose() {
    push?.dispose();
    session.dispose();
    notifications.unread.dispose();
    notifications.staffUnread.dispose();
    staff.dispose();
    dataChanged.dispose();
  }
}

class AppScope extends InheritedWidget {
  const AppScope({super.key, required this.services, required super.child});

  final AppServices services;

  static AppServices of(BuildContext context) {
    final scope = context.getInheritedWidgetOfExactType<AppScope>();
    assert(scope != null, 'AppScope not found');
    return scope!.services;
  }

  @override
  bool updateShouldNotify(AppScope oldWidget) => services != oldWidget.services;
}

class SessionScope extends InheritedNotifier<SessionController> {
  const SessionScope({
    super.key,
    required SessionController session,
    required super.child,
  }) : super(notifier: session);

  static SessionController of(BuildContext context) {
    final scope = context.dependOnInheritedWidgetOfExactType<SessionScope>();
    assert(scope != null, 'SessionScope not found');
    return scope!.notifier!;
  }
}
