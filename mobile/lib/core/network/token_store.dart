import 'package:flutter_secure_storage/flutter_secure_storage.dart';

class AuthTokens {
  const AuthTokens({
    required this.accessToken,
    required this.refreshToken,
    this.staff = false,
  });

  final String accessToken;
  final String refreshToken;

  /// Sesi pengurus RT/RW (`/auth/*`, refresh lewat cookie), bukan sesi warga.
  final bool staff;

  factory AuthTokens.fromJson(Map<String, dynamic> json) => AuthTokens(
    accessToken: json['accessToken'] as String,
    refreshToken: json['refreshToken'] as String,
  );
}

abstract class TokenStore {
  AuthTokens? get current;
  Future<AuthTokens?> load();
  Future<void> save(AuthTokens tokens);
  Future<void> clear();
}

/// Keychain (iOS) / Keystore (Android). Di web memakai localStorage terenkripsi WebCrypto.
/// Sesi warga dan pengurus disimpan terpisah ([prefix] `warga` / `staff`) agar bisa aktif bersamaan.
class SecureTokenStore implements TokenStore {
  SecureTokenStore({this.prefix = 'warga', FlutterSecureStorage? storage})
    : _storage = storage ?? const FlutterSecureStorage();

  SecureTokenStore.staff([FlutterSecureStorage? storage])
    : this(prefix: 'staff', storage: storage);

  final String prefix;
  final FlutterSecureStorage _storage;
  AuthTokens? _cache;

  String get _accessKey => '$prefix.accessToken';
  String get _refreshKey => '$prefix.refreshToken';
  bool get _staff => prefix == 'staff';

  /// Build sebelumnya menyimpan sesi pengurus di slot warga dengan penanda ini.
  static const _legacyKindKey = 'auth.kind';

  @override
  AuthTokens? get current => _cache;

  @override
  Future<AuthTokens?> load() async {
    if (!_staff) await _migrateLegacyStaff();
    final access = await _storage.read(key: _accessKey);
    final refresh = await _storage.read(key: _refreshKey);
    _cache = access != null && refresh != null
        ? AuthTokens(accessToken: access, refreshToken: refresh, staff: _staff)
        : null;
    return _cache;
  }

  Future<void> _migrateLegacyStaff() async {
    if (await _storage.read(key: _legacyKindKey) != 'staff') return;
    final access = await _storage.read(key: _accessKey);
    final refresh = await _storage.read(key: _refreshKey);
    if (access != null && refresh != null) {
      await _storage.write(key: 'staff.accessToken', value: access);
      await _storage.write(key: 'staff.refreshToken', value: refresh);
    }
    await _storage.delete(key: _accessKey);
    await _storage.delete(key: _refreshKey);
    await _storage.delete(key: _legacyKindKey);
  }

  @override
  Future<void> save(AuthTokens tokens) async {
    _cache = tokens;
    await _storage.write(key: _accessKey, value: tokens.accessToken);
    await _storage.write(key: _refreshKey, value: tokens.refreshToken);
  }

  @override
  Future<void> clear() async {
    _cache = null;
    await _storage.delete(key: _accessKey);
    await _storage.delete(key: _refreshKey);
  }
}

class MemoryTokenStore implements TokenStore {
  MemoryTokenStore([this._cache]);

  AuthTokens? _cache;

  @override
  AuthTokens? get current => _cache;

  @override
  Future<AuthTokens?> load() async => _cache;

  @override
  Future<void> save(AuthTokens tokens) async => _cache = tokens;

  @override
  Future<void> clear() async => _cache = null;
}
