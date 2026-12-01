import 'package:flutter/material.dart';
import 'package:go_router/go_router.dart';

import '../core/widgets/app_states.dart';
import '../core/widgets/secure_screen.dart';
import '../features/account/domain/session_controller.dart';
import 'app_services.dart';
import '../features/account/presentation/screens/change_password_screen.dart';
import '../features/account/presentation/screens/forgot_password_screen.dart';
import '../features/account/presentation/screens/household_form_screen.dart';
import '../features/account/presentation/screens/ktp_screen.dart';
import '../features/account/presentation/screens/login_screen.dart';
import '../features/account/presentation/screens/members_screen.dart';
import '../features/account/presentation/screens/register_pending_screen.dart';
import '../features/account/presentation/screens/register_screen.dart';
import '../features/account/presentation/screens/rt_contact_screen.dart';
import '../features/account/presentation/screens/splash_screen.dart';
import '../features/announcements/presentation/announcement_detail_screen.dart';
import '../features/announcements/presentation/announcements_screen.dart';
import '../features/billing/presentation/iuran_hub_screen.dart';
import '../features/billing/presentation/iuran_pay_screen.dart';
import '../features/billing/presentation/staff_billing_screen.dart';
import '../features/complaints/presentation/complaint_detail_screen.dart';
import '../features/complaints/presentation/complaint_form_screen.dart';
import '../features/complaints/presentation/complaints_screen.dart';
import '../features/emergencies/presentation/emergencies_screen.dart';
import '../features/emergencies/presentation/emergency_detail_screen.dart';
import '../features/emergencies/presentation/emergency_send_screen.dart';
import '../features/letters/presentation/external_letter_form_screen.dart';
import '../features/letters/presentation/letter_detail_screen.dart';
import '../features/letters/presentation/letter_form_screen.dart';
import '../features/notifications/presentation/notifications_screen.dart';
import '../features/profile/presentation/screens/help_screen.dart';
import '../features/residents/presentation/staff_residents_book_screen.dart';
import '../features/security/presentation/on_duty_screen.dart';
import '../features/security/presentation/cctv_stub_screen.dart';
import '../features/staff/presentation/signature_screen.dart';
import '../features/staff/presentation/staff_announcement_create_screen.dart';
import '../features/staff/presentation/staff_announcement_detail_screen.dart';
import '../features/staff/presentation/staff_complaint_detail_screen.dart';
import '../features/staff/presentation/staff_emergency_detail_screen.dart';
import '../features/staff/presentation/staff_external_sign_screen.dart';
import '../features/staff/presentation/staff_letter_detail_screen.dart';
import '../features/staff/presentation/staff_login_screen.dart';
import '../features/staff/presentation/staff_shell.dart';
import 'app_shell.dart';

abstract final class AppRoutes {
  static const splash = '/splash';
  static const login = '/login';
  static const register = '/register';
  static const registerPending = '/register/pending';
  static const forgotPassword = '/forgot-password';
  static const changePassword = '/change-password';
  static const home = '/';
  static const notifications = '/notifications';
  static const household = '/household';
  static const members = '/household/members';
  static const ktp = '/household/ktp';
  static const rtContact = '/rt-contact';
  static const letterCreate = '/letters/new';
  static const letterExternalCreate = '/letters/external/new';
  static const complaints = '/complaints';
  static const complaintCreate = '/complaints/new';
  static const emergencies = '/emergencies';
  static const emergencyCreate = '/emergencies/new';
  static const help = '/help';
  static const announcements = '/announcements';
  static const iuran = '/iuran';
  static const iuranPay = '/iuran/bayar';
  static const cctv = '/cctv';
  static const satpam = '/satpam';

  static const staffLogin = '/staff/login';
  static const staffHome = '/staff';
  static const staffNotifications = '/staff/notifications';
  static const staffEmergencyCreate = '/staff/emergencies/new';
  static const staffSignature = '/staff/signature';
  static const staffLinkWarga = '/staff/link-warga';
  static const staffAnnouncementCreate = '/staff/announcements/new';
  static const staffBilling = '/staff/billing';
  static const staffResidents = '/staff/residents';

  static const _public = {login, register, forgotPassword, staffLogin};

  /// Ditolak server dengan VERIFICATION_PENDING sebelum disetujui RT.
  /// Kontak RT dibuka juga untuk warga menunggu verifikasi.
  static const _approvedOnly = [
    '/letters',
    '/complaints',
    announcements,
    emergencies,
    iuran,
    cctv,
    satpam,
  ];

  static bool isPublic(String location) => _public.contains(location);

  static bool isStaffArea(String location) =>
      location == staffHome ||
      (location.startsWith('$staffHome/') && location != staffLogin);

  static bool isEmergencyArea(String location) =>
      location == emergencies || location.startsWith('$emergencies/');

  static bool needsApproval(String location) =>
      _approvedOnly.any((p) => location == p || location.startsWith('$p/'));

  /// Edit data KK — diblokir saat `householdLocked` (klaim NIK pengurus).
  static bool isHouseholdEdit(String location) =>
      location == household || location == members || location == ktp;
}

/// Tautan yang dibuka sebelum login, disimpan di `?from=` agar bisa dilanjutkan.
String? _returnTo(Uri uri) {
  final from = uri.queryParameters['from'];
  if (from == null || !from.startsWith('/') || from.startsWith('//')) {
    return null;
  }
  return from;
}

String _withFrom(String target, Uri uri) {
  final from = _returnTo(uri) ?? (uri.path == '/' ? null : uri.toString());
  return from == null
      ? target
      : Uri(path: target, queryParameters: {'from': from}).toString();
}

/// Aturan redirect, dipisah supaya bisa diuji tanpa widget. [location] boleh
/// berisi query string.
String? resolveRedirect(SessionController session, String location) {
  final uri = Uri.parse(location);
  final path = uri.path;
  final target = _resolve(session, path, _returnTo(uri));
  if (target == null) return null;
  return switch (session.status) {
    SessionStatus.unknown || SessionStatus.signedOut => _withFrom(target, uri),
    SessionStatus.signedIn => target,
  };
}

String? _resolve(SessionController session, String location, String? from) {
  switch (session.status) {
    case SessionStatus.unknown:
      return location == AppRoutes.splash ? null : AppRoutes.splash;
    case SessionStatus.signedOut:
      if (location == AppRoutes.splash) return AppRoutes.login;
      return AppRoutes.isPublic(location) ? null : AppRoutes.login;
    case SessionStatus.signedIn:
      if (from != null &&
          !session.mustChangePassword &&
          (AppRoutes.isPublic(location) || location == AppRoutes.splash)) {
        return _resolve(session, from, null) ?? from;
      }
      if (session.mustChangePassword) {
        return location == AppRoutes.changePassword
            ? null
            : AppRoutes.changePassword;
      }
      if (session.isStaff) {
        if (AppRoutes.isStaffArea(location) ||
            location == AppRoutes.changePassword ||
            location == AppRoutes.satpam ||
            location == AppRoutes.cctv) {
          return null;
        }
        // Tombol darurat memakai akun warga yang tertaut di HP yang sama.
        if (session.hasWarga &&
            session.isApproved &&
            (AppRoutes.isEmergencyArea(location) ||
                location == AppRoutes.rtContact)) {
          return null;
        }
        return AppRoutes.staffHome;
      }
      if (location == AppRoutes.staffLogin && !session.hasStaff) return null;
      if (location == AppRoutes.registerPending) {
        return session.hasWarga && !session.isApproved
            ? null
            : AppRoutes.home;
      }
      if (session.showRegistrationGuide &&
          session.hasWarga &&
          !session.isApproved &&
          (location == AppRoutes.home ||
              AppRoutes.isPublic(location) ||
              location == AppRoutes.splash)) {
        return AppRoutes.registerPending;
      }
      if (AppRoutes.isPublic(location) ||
          location == AppRoutes.splash ||
          AppRoutes.isStaffArea(location)) {
        return AppRoutes.home;
      }
      if (!session.isApproved && AppRoutes.needsApproval(location)) {
        return AppRoutes.home;
      }
      if (session.householdLocked && AppRoutes.isHouseholdEdit(location)) {
        return AppRoutes.home;
      }
      return null;
  }
}

Widget _wrap(Widget child) => AppViewport(child: child);

GoRoute _route(String path, Widget Function(GoRouterState state) build) =>
    GoRoute(path: path, builder: (context, state) => _wrap(build(state)));

GoRouter buildRouter(SessionController session) {
  return GoRouter(
    initialLocation: AppRoutes.splash,
    refreshListenable: session,
    redirect: (context, state) =>
        resolveRedirect(session, state.uri.toString()),
    errorBuilder: (context, state) => _wrap(const _NotFoundScreen()),
    routes: [
      _route(AppRoutes.splash, (_) => const SplashScreen()),
      _route(AppRoutes.login, (_) => const LoginScreen()),
      _route(AppRoutes.register, (_) => const RegisterScreen()),
      _route(AppRoutes.registerPending, (_) => const RegisterPendingScreen()),
      _route(AppRoutes.forgotPassword, (_) => const ForgotPasswordScreen()),
      _route(AppRoutes.changePassword, (_) => const ChangePasswordScreen()),
      _route(
        AppRoutes.home,
        (state) => AppShell(initialTab: state.uri.queryParameters['tab']),
      ),
      _route(AppRoutes.notifications, (_) => const NotificationsScreen()),
      _route(AppRoutes.household, (_) => const HouseholdFormScreen()),
      _route(AppRoutes.members, (_) => const MembersScreen()),
      _route(AppRoutes.ktp, (_) => const SecureScreen(child: KtpScreen())),
      _route(AppRoutes.rtContact, (_) => const RtContactScreen()),
      _route(AppRoutes.letterCreate, (_) => const LetterFormScreen()),
      _route(
        AppRoutes.letterExternalCreate,
        (_) => const ExternalLetterFormScreen(),
      ),
      _route(
        '/letters/:id/revise',
        (state) => LetterFormScreen(reviseId: state.pathParameters['id']),
      ),
      _route(
        '/letters/:id/external/revise',
        (state) =>
            ExternalLetterFormScreen(reviseId: state.pathParameters['id']),
      ),
      _route(
        '/letters/:id',
        (state) => LetterDetailScreen(
          letterId: state.pathParameters['id']!,
          submitted: state.uri.queryParameters['submitted'] == '1',
        ),
      ),
      _route(AppRoutes.complaints, (_) => const ComplaintsScreen()),
      _route(AppRoutes.complaintCreate, (_) => const ComplaintFormScreen()),
      _route(
        '/complaints/:id',
        (state) =>
            ComplaintDetailScreen(complaintId: state.pathParameters['id']!),
      ),
      _route(AppRoutes.emergencies, (_) => const EmergenciesScreen()),
      _route(AppRoutes.emergencyCreate, (_) => const EmergencySendScreen()),
      _route(
        '/emergencies/:id',
        (state) => EmergencyDetailScreen(
          emergencyId: state.pathParameters['id']!,
          sent: state.uri.queryParameters['sent'] == '1',
        ),
      ),
      _route(AppRoutes.announcements, (_) => const AnnouncementsScreen()),
      _route(
        '/announcements/:id',
        (state) => AnnouncementDetailScreen(
          announcementId: state.pathParameters['id']!,
        ),
      ),
      _route(AppRoutes.iuran, (_) => const IuranHubScreen()),
      _route(AppRoutes.iuranPay, (_) => const IuranPayScreen()),
      _route(AppRoutes.cctv, (_) => const CctvStubScreen()),
      _route(AppRoutes.satpam, (_) => const OnDutyScreen()),
      _route(AppRoutes.staffBilling, (_) => const StaffBillingScreen()),
      _route(AppRoutes.staffResidents, (_) => const StaffResidentsBookScreen()),
      _route(AppRoutes.help, (_) => const HelpScreen()),
      _route(AppRoutes.staffLogin, (_) => const StaffLoginScreen()),
      _route(
        AppRoutes.staffHome,
        (state) => StaffShell(initialTab: state.uri.queryParameters['tab']),
      ),
      _route(
        AppRoutes.staffNotifications,
        (_) => const NotificationsScreen(staff: true),
      ),
      _route(AppRoutes.staffSignature, (_) => const SignatureScreen()),
      _route(AppRoutes.staffLinkWarga, (_) => const LoginScreen(linking: true)),
      _route(
        AppRoutes.staffAnnouncementCreate,
        (_) => const StaffAnnouncementCreateScreen(),
      ),
      _route(
        '/staff/announcements/:id',
        (state) => StaffAnnouncementDetailScreen(
          announcementId: state.pathParameters['id']!,
        ),
      ),
      _route(
        AppRoutes.staffEmergencyCreate,
        (_) => const EmergencySendScreen(staff: true),
      ),
      _route(
        '/staff/emergencies/:id',
        (state) => StaffEmergencyDetailScreen(
          emergencyId: state.pathParameters['id']!,
          sent: state.uri.queryParameters['sent'] == '1',
        ),
      ),
      _route(
        '/staff/letters/:id/sign-place',
        (state) => SecureScreen(
          child: StaffExternalSignScreen(
            letterId: state.pathParameters['id']!,
            version: int.tryParse(
                  state.uri.queryParameters['version'] ?? '',
                ) ??
                0,
          ),
        ),
      ),
      _route(
        '/staff/letters/:id',
        (state) => SecureScreen(
          child: StaffLetterDetailScreen(letterId: state.pathParameters['id']!),
        ),
      ),
      _route(
        '/staff/complaints/:id',
        (state) => StaffComplaintDetailScreen(
          complaintId: state.pathParameters['id']!,
        ),
      ),
    ],
  );
}

class _NotFoundScreen extends StatelessWidget {
  const _NotFoundScreen();

  @override
  Widget build(BuildContext context) {
    final staff = SessionScope.of(context).isStaff;
    return Scaffold(
      appBar: AppBar(title: const Text('Halaman tidak ditemukan')),
      body: Center(
        child: AppEmptyState(
          icon: Icons.explore_off_outlined,
          title: 'Halaman tidak ditemukan',
          message: 'Tautan ini tidak tersedia atau sudah tidak berlaku.',
          actionLabel: staff ? 'Kembali ke beranda pengurus' : 'Kembali ke beranda',
          onAction: () => context.go(staff ? AppRoutes.staffHome : AppRoutes.home),
        ),
      ),
    );
  }
}
