import 'package:flutter_secure_storage/flutter_secure_storage.dart';

import '../../features/account/domain/session_controller.dart';

/// Mengingat mode terakhir (warga / pengurus) saat dua sesi aktif.
abstract class ModeStore {
  Future<SessionMode?> load();
  Future<void> save(SessionMode mode);
  Future<void> clear();
}

class SecureModeStore implements ModeStore {
  SecureModeStore([FlutterSecureStorage? storage])
    : _storage = storage ?? const FlutterSecureStorage();

  static const _key = 'session.preferredMode';
  final FlutterSecureStorage _storage;

  @override
  Future<SessionMode?> load() async {
    final raw = await _storage.read(key: _key);
    return switch (raw) {
      'staff' => SessionMode.staff,
      'warga' => SessionMode.warga,
      _ => null,
    };
  }

  @override
  Future<void> save(SessionMode mode) async {
    await _storage.write(
      key: _key,
      value: mode == SessionMode.staff ? 'staff' : 'warga',
    );
  }

  @override
  Future<void> clear() async {
    await _storage.delete(key: _key);
  }
}

class MemoryModeStore implements ModeStore {
  SessionMode? _mode;

  @override
  Future<SessionMode?> load() async => _mode;

  @override
  Future<void> save(SessionMode mode) async => _mode = mode;

  @override
  Future<void> clear() async => _mode = null;
}
