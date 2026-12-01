import 'dart:async';

import 'package:firebase_core/firebase_core.dart';
import 'package:firebase_messaging/firebase_messaging.dart';
import 'package:flutter/foundation.dart';
import 'package:flutter/widgets.dart';
import 'package:flutter_local_notifications/flutter_local_notifications.dart';
import 'package:go_router/go_router.dart';

import '../../account/domain/session_controller.dart';
import '../domain/notification_models.dart';
import 'notification_repository.dart';

/// Push FCM (proyek Firebase `firebase-project-sendiri`). Hanya Android: Web/PWA dan iOS
/// belum punya konfigurasi Firebase.
class PushService {
  PushService({
    required this.session,
    required this.notifications,
    required this.onDataChanged,
  });

  final SessionController session;
  final NotificationRepository notifications;

  /// Push menandakan ada perubahan di server (status surat, darurat baru, dll).
  final VoidCallback onDataChanged;

  static bool get supported =>
      !kIsWeb && defaultTargetPlatform == TargetPlatform.android;

  /// Server mengirim push darurat dengan `channel_id: darurat`.
  static const _emergencyChannel = AndroidNotificationChannel(
    'darurat',
    'Peringatan darurat',
    description: 'Tombol darurat dari warga RW',
    importance: Importance.max,
  );

  /// Sama dengan `default_notification_channel_id` di AndroidManifest.
  static const _generalChannel = AndroidNotificationChannel(
    'umum',
    'Notifikasi umum',
    description: 'Surat, pengaduan, pengumuman, dan akun',
    importance: Importance.high,
  );

  final _local = FlutterLocalNotificationsPlugin();
  final _subscriptions = <StreamSubscription<Object?>>[];
  GoRouter? _router;
  SessionStatus? _lastStatus;
  bool _hadWarga = false;
  bool _hadStaff = false;
  String? _registeredWargaToken;
  String? _registeredStaffToken;

  /// Dedup darurat ganda (EMERGENCY warga + EMERGENCY_NEW pengurus, refId sama).
  final _recentEmergency = <String, DateTime>{};

  /// Notifikasi yang diketuk sebelum sesi siap (mis. aplikasi dibuka dari push).
  String? _pendingRoute;

  Future<void> start(GoRouter router) async {
    if (!supported || _router != null) return;
    _router = router;
    try {
      await Firebase.initializeApp();
      await _local.initialize(
        settings: const InitializationSettings(
          android: AndroidInitializationSettings('@drawable/ic_stat_notify'),
        ),
        onDidReceiveNotificationResponse: (r) => _open(r.payload),
      );
      final android = _local
          .resolvePlatformSpecificImplementation<
            AndroidFlutterLocalNotificationsPlugin
          >();
      await android?.createNotificationChannel(_emergencyChannel);
      await android?.createNotificationChannel(_generalChannel);

      final messaging = FirebaseMessaging.instance;
      _subscriptions
        ..add(FirebaseMessaging.onMessage.listen(_showForeground))
        ..add(
          FirebaseMessaging.onMessageOpenedApp.listen((m) => _open(_route(m))),
        )
        ..add(messaging.onTokenRefresh.listen(_onTokenRefresh));

      final initial = await messaging.getInitialMessage();
      if (initial != null) _open(_route(initial));
      final launch = await _local.getNotificationAppLaunchDetails();
      if (launch?.didNotificationLaunchApp ?? false) {
        _open(launch!.notificationResponse?.payload);
      }

      session.addListener(_onSession);
      _onSession();
    } catch (e) {
      // Tanpa push, notifikasi tetap tersedia di kotak notifikasi.
      debugPrint('Push tidak aktif: $e');
    }
  }

  void dispose() {
    for (final s in _subscriptions) {
      s.cancel();
    }
    session.removeListener(_onSession);
  }

  /// Hapus token dari `/me/devices` sebelum logout pengurus (access token masih valid).
  Future<void> unregisterStaffDevice() async {
    final token = _registeredStaffToken;
    if (token == null) return;
    try {
      await notifications.removeStaffDevice(token);
    } catch (e) {
      debugPrint('Gagal menghapus perangkat push pengurus: $e');
    } finally {
      _registeredStaffToken = null;
    }
  }

  /// Hapus token dari `/warga/devices` sebelum logout warga.
  Future<void> unregisterWargaDevice() async {
    final token = _registeredWargaToken;
    if (token == null) return;
    try {
      await notifications.removeDevice(token);
    } catch (e) {
      debugPrint('Gagal menghapus perangkat push warga: $e');
    } finally {
      _registeredWargaToken = null;
    }
  }

  void _onSession() {
    final hasWarga = session.hasWarga;
    final hasStaff = session.hasStaff;
    if (hasWarga != _hadWarga || hasStaff != _hadStaff) {
      _hadWarga = hasWarga;
      _hadStaff = hasStaff;
      if (hasWarga || hasStaff) {
        _registerCurrentToken();
      } else {
        _registeredWargaToken = null;
        _registeredStaffToken = null;
      }
    }
    final status = session.status;
    if (status == _lastStatus) return;
    _lastStatus = status;
    if (status == SessionStatus.signedIn) {
      final pending = _pendingRoute;
      _pendingRoute = null;
      if (pending != null) {
        // Tunggu redirect splash → beranda selesai agar layar tujuan ada di atasnya.
        WidgetsBinding.instance.addPostFrameCallback((_) => _open(pending));
      }
    }
  }

  Future<void> _registerCurrentToken() async {
    try {
      final messaging = FirebaseMessaging.instance;
      await messaging.requestPermission();
      final token = await messaging.getToken();
      if (token != null) await _register(token);
    } catch (e) {
      debugPrint('Gagal mengambil token push: $e');
    }
  }

  Future<void> _onTokenRefresh(String token) => _register(token);

  Future<void> _register(String token) async {
    if (session.hasWarga && token != _registeredWargaToken) {
      try {
        await notifications.registerDevice(token, 'ANDROID');
        _registeredWargaToken = token;
      } catch (e) {
        debugPrint('Gagal mendaftarkan perangkat push warga: $e');
      }
    }
    if (session.hasStaff && token != _registeredStaffToken) {
      try {
        await notifications.registerStaffDevice(token, 'ANDROID');
        _registeredStaffToken = token;
      } catch (e) {
        debugPrint('Gagal mendaftarkan perangkat push pengurus: $e');
      }
    }
  }

  /// Saat aplikasi terbuka, FCM tidak menampilkan notifikasi sendiri.
  Future<void> _showForeground(RemoteMessage message) async {
    onDataChanged();
    final n = message.notification;
    if (n == null) return;
    if (!session.hasWarga && !session.hasStaff) return;

    final type = parseNotificationType(message.data['type'] as String?);
    final refId = message.data['refId'] as String?;
    final staffType = isStaffNotificationType(type);

    if (staffType && !session.hasStaff) return;
    if (!staffType && !session.hasWarga) return;
    // Mode pengurus: tampilkan tipe pengurus; tipe warga (kecuali dedup darurat) dilewati.
    if (session.isStaff && !staffType && type != NotificationType.emergency) {
      return;
    }
    if (_isDuplicateEmergency(type, refId)) return;

    if (staffType) {
      notifications.setStaffUnread(notifications.staffUnread.value + 1);
      notifications.refreshStaffUnread().ignore();
    } else {
      notifications.setUnread(notifications.unread.value + 1);
      notifications.refreshUnread().ignore();
    }

    final emergency = isEmergencyPushType(type);
    final channel = emergency ? _emergencyChannel : _generalChannel;
    await _local.show(
      id: DateTime.now().millisecondsSinceEpoch.remainder(1 << 31),
      title: n.title,
      body: n.body,
      notificationDetails: NotificationDetails(
        android: AndroidNotificationDetails(
          channel.id,
          channel.name,
          channelDescription: channel.description,
          importance: channel.importance,
          priority: channel == _emergencyChannel ? Priority.max : Priority.high,
          styleInformation: BigTextStyleInformation(n.body ?? ''),
        ),
      ),
      payload: notificationRoute(type, refId),
    );
  }

  bool _isDuplicateEmergency(NotificationType type, String? refId) {
    if (!isEmergencyPushType(type) || refId == null || refId.isEmpty) {
      return false;
    }
    final now = DateTime.now();
    _recentEmergency.removeWhere(
      (_, at) => now.difference(at) > const Duration(minutes: 2),
    );
    if (_recentEmergency.containsKey(refId)) return true;
    _recentEmergency[refId] = now;
    return false;
  }

  String _route(RemoteMessage message) => notificationRoute(
    parseNotificationType(message.data['type'] as String?),
    message.data['refId'] as String?,
  );

  void _open(String? route) {
    final router = _router;
    if (route == null || router == null) return;
    if (session.status != SessionStatus.signedIn) {
      _pendingRoute = route;
      return;
    }
    onDataChanged();
    final staffRoute = route.startsWith('/staff/');
    if (staffRoute) {
      if (session.hasStaff) {
        if (!session.isStaff) session.switchMode(SessionMode.staff);
        notifications.refreshStaffUnread().ignore();
        WidgetsBinding.instance.addPostFrameCallback((_) {
          if (route == '/staff/notifications') {
            router.push(route);
          } else {
            router.push(route);
          }
        });
        return;
      }
      return;
    }
    if (session.isStaff) {
      final emergencyId = route.startsWith('/emergencies/')
          ? route.substring('/emergencies/'.length)
          : null;
      if (emergencyId != null && emergencyId.isNotEmpty && session.hasStaff) {
        router.push('/staff/emergencies/$emergencyId');
        return;
      }
      if (!session.hasWarga) return;
      session.switchMode(SessionMode.warga);
      WidgetsBinding.instance.addPostFrameCallback((_) => _open(route));
      return;
    }
    if (session.hasWarga) notifications.refreshUnread().ignore();
    if (route == '/') {
      session.refreshProfile().ignore();
      router.go(route);
    } else {
      router.push(route);
    }
  }
}
