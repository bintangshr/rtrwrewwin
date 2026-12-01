import 'dart:async';
import 'dart:typed_data';

import 'package:dio/dio.dart';

import 'api_exception.dart';
import 'token_store.dart';

/// Berkas yang dikirim lewat multipart.
class UploadFile {
  const UploadFile({required this.name, required this.bytes});

  final String name;
  final Uint8List bytes;

  int get size => bytes.length;

  MultipartFile toMultipart() => MultipartFile.fromBytes(
    bytes,
    filename: name,
    contentType: DioMediaType.parse(_mimeFor(name)),
  );

  static String _mimeFor(String name) {
    final lower = name.toLowerCase();
    if (lower.endsWith('.png')) return 'image/png';
    if (lower.endsWith('.jpg') || lower.endsWith('.jpeg')) return 'image/jpeg';
    if (lower.endsWith('.pdf')) return 'application/pdf';
    return 'application/octet-stream';
  }
}

class DownloadedFile {
  const DownloadedFile({
    required this.bytes,
    required this.contentType,
    required this.fileName,
  });

  final Uint8List bytes;
  final String contentType;
  final String fileName;
}

/// Kode 403 yang berarti status akun berubah di server; sesi perlu memuat ulang `/warga/me`.
const accessStateCodes = {
  'PASSWORD_CHANGE_REQUIRED',
  'VERIFICATION_PENDING',
  'ACCOUNT_DISABLED',
};

/// HTTP client API: Bearer token, refresh token sekali jalan (rotasi), dan pemetaan error.
/// Warga: `/warga/auth/*`. Pengurus: `/auth/mobile/*` (token di body, tanpa cookie).
class ApiClient {
  ApiClient({
    required String baseUrl,
    required this.tokens,
    HttpClientAdapter? adapter,
  }) : dio = Dio(_options(baseUrl)),
       _refreshDio = Dio(_options(baseUrl)) {
    if (adapter != null) {
      dio.httpClientAdapter = adapter;
      _refreshDio.httpClientAdapter = adapter;
    }
    dio.interceptors.add(
      InterceptorsWrapper(onRequest: _attachToken, onError: _onError),
    );
  }

  final Dio dio;
  final Dio _refreshDio;
  final TokenStore tokens;

  /// Refresh token ditolak: pengguna harus masuk ulang.
  void Function()? onSessionExpired;

  /// Server menolak dengan salah satu [accessStateCodes].
  void Function(String code)? onAccessStateChanged;

  Future<bool>? _refreshing;

  static BaseOptions _options(String baseUrl) => BaseOptions(
    baseUrl: baseUrl,
    connectTimeout: const Duration(seconds: 15),
    receiveTimeout: const Duration(seconds: 30),
    sendTimeout: const Duration(seconds: 60),
    headers: {'Accept': 'application/json'},
  );

  static const _publicKey = 'public';
  static const _retriedKey = 'retried';

  Future<Map<String, dynamic>> getJson(
    String path, {
    Map<String, dynamic>? query,
  }) => _json(() => dio.get<Object>(path, queryParameters: query));

  Future<Map<String, dynamic>> postJson(
    String path, {
    Object? body,
    bool public = false,
  }) => _json(
    () => dio.post<Object>(
      path,
      data: body,
      options: Options(extra: {_publicKey: public}),
    ),
  );

  Future<Map<String, dynamic>> putJson(String path, {Object? body}) =>
      _json(() => dio.put<Object>(path, data: body));

  Future<Map<String, dynamic>> patchJson(String path, {Object? body}) =>
      _json(() => dio.patch<Object>(path, data: body));

  Future<void> send(
    String method,
    String path, {
    Object? body,
    bool public = false,
  }) => _guard(
    () => dio.request<Object>(
      path,
      data: body,
      options: Options(method: method, extra: {_publicKey: public}),
    ),
  );

  Future<Map<String, dynamic>> multipart(
    String method,
    String path, {
    required Map<String, String> fields,
    String fileField = 'files',
    List<UploadFile> files = const [],
  }) {
    final form = FormData();
    fields.forEach((k, v) => form.fields.add(MapEntry(k, v)));
    for (final f in files) {
      form.files.add(MapEntry(fileField, f.toMultipart()));
    }
    return _json(
      () => dio.request<Object>(
        path,
        data: form,
        options: Options(method: method),
      ),
    );
  }

  Future<DownloadedFile> download(String path) async {
    final response = await _guard(
      () => dio.get<List<int>>(
        path,
        options: Options(responseType: ResponseType.bytes),
      ),
    );
    final headers = response.headers;
    return DownloadedFile(
      bytes: Uint8List.fromList(response.data ?? const []),
      contentType:
          headers.value(Headers.contentTypeHeader) ??
          'application/octet-stream',
      fileName: () {
        final fromHeader = fileNameFromDisposition(
          headers.value('content-disposition'),
        );
        if (fromHeader != null && fromHeader.contains('.')) return fromHeader;
        final type =
            headers.value(Headers.contentTypeHeader) ??
            'application/octet-stream';
        final ext = type.contains('pdf')
            ? '.pdf'
            : type.contains('wordprocessingml')
            ? '.docx'
            : type.startsWith('image/')
            ? '.jpg'
            : '';
        return (fromHeader ?? path.split('/').last) +
            (fromHeader != null && fromHeader.contains('.') ? '' : ext);
      }(),
    );
  }

  /// Login pengurus khusus aplikasi (token di body; jalan di Android dan PWA).
  Future<({AuthTokens tokens, Map<String, dynamic> user})> staffLogin(
    String identifier,
    String password, {
    String? deviceName,
  }) async {
    final body = await postJson(
      '/auth/mobile/login',
      body: {
        'identifier': identifier.trim(),
        'password': password,
        if (deviceName != null && deviceName.trim().isNotEmpty)
          'deviceName': deviceName.trim().length > 80
              ? deviceName.trim().substring(0, 80)
              : deviceName.trim(),
      },
      public: true,
    );
    final access = body['accessToken'];
    final refresh = body['refreshToken'];
    if (access is! String || refresh is! String) {
      throw const ApiException(
        code: ApiException.unknown,
        message: 'Server tidak mengirim sesi login. Coba lagi.',
      );
    }
    return (
      tokens: AuthTokens(
        accessToken: access,
        refreshToken: refresh,
        staff: true,
      ),
      user: body['user'] is Map<String, dynamic>
          ? body['user'] as Map<String, dynamic>
          : const <String, dynamic>{},
    );
  }

  Future<void> staffLogout(String refreshToken) => send(
    'POST',
    '/auth/mobile/logout',
    body: {'refreshToken': refreshToken},
    public: true,
  );

  Future<Map<String, dynamic>> _json(
    Future<Response<Object>> Function() call,
  ) async {
    final response = await _guard(call);
    final data = response.data;
    if (data is Map<String, dynamic>) return data;
    return const {};
  }

  Future<Response<T>> _guard<T>(Future<Response<T>> Function() call) async {
    try {
      return await call();
    } on DioException catch (e) {
      throw ApiException.fromDio(e);
    }
  }

  void _attachToken(RequestOptions options, RequestInterceptorHandler handler) {
    final token = tokens.current?.accessToken;
    if (token != null && options.extra[_publicKey] != true) {
      options.headers['Authorization'] = 'Bearer $token';
    }
    handler.next(options);
  }

  Future<void> _onError(
    DioException error,
    ErrorInterceptorHandler handler,
  ) async {
    final response = error.response;
    final options = error.requestOptions;
    final status = response?.statusCode;

    if (status == 401 &&
        options.extra[_publicKey] != true &&
        options.extra[_retriedKey] != true &&
        tokens.current != null) {
      final sentToken = '${options.headers['Authorization'] ?? ''}';
      final currentToken = tokens.current?.accessToken;
      final alreadyRotated =
          currentToken != null && sentToken != 'Bearer $currentToken';

      final bool ok;
      try {
        ok = alreadyRotated || await _refreshOnce();
      } on DioException catch (e) {
        handler.next(e);
        return;
      }
      if (ok) {
        try {
          handler.resolve(await _retry(options));
        } on DioException catch (e) {
          handler.next(e);
        }
        return;
      }
      if (tokens.current == null) onSessionExpired?.call();
      handler.next(error);
      return;
    }

    if (status == 401 && options.extra[_retriedKey] == true) {
      await tokens.clear();
      onSessionExpired?.call();
    }

    if (status == 403 && response != null) {
      final code = ApiException.fromResponse(status, response.data).code;
      if (accessStateCodes.contains(code)) onAccessStateChanged?.call(code);
    }
    handler.next(error);
  }

  Future<Response<dynamic>> _retry(RequestOptions options) {
    final data = options.data;
    options
      ..extra[_retriedKey] = true
      ..headers['Authorization'] = 'Bearer ${tokens.current!.accessToken}'
      ..data = data is FormData ? data.clone() : data;
    return dio.fetch<dynamic>(options);
  }

  /// Refresh token berotasi: permintaan yang gagal bersamaan menunggu satu refresh yang sama.
  Future<bool> _refreshOnce() {
    return _refreshing ??= _refresh().whenComplete(() => _refreshing = null);
  }

  Future<bool> _refresh() async {
    final current = tokens.current;
    if (current == null) return false;
    if (current.staff) return _refreshStaff(current.refreshToken);
    final refreshToken = current.refreshToken;
    try {
      final response = await _refreshDio.post<Map<String, dynamic>>(
        '/warga/auth/refresh',
        data: {'refreshToken': refreshToken},
      );
      await tokens.save(AuthTokens.fromJson(response.data!));
      return true;
    } on DioException catch (e) {
      final status = e.response?.statusCode;
      // Tanpa respons (jaringan putus), sesi belum tentu habis.
      if (status == null) rethrow;
      if (status == 401 || status == 403) await tokens.clear();
      return false;
    }
  }

  Future<bool> _refreshStaff(String refreshToken) async {
    try {
      final response = await _refreshDio.post<Map<String, dynamic>>(
        '/auth/mobile/refresh',
        data: {'refreshToken': refreshToken},
      );
      final access = response.data?['accessToken'];
      final rotated = response.data?['refreshToken'];
      // Token lama sudah dirotasi server; memakainya lagi mencabut sesi.
      if (access is! String || rotated is! String) {
        await tokens.clear();
        return false;
      }
      await tokens.save(
        AuthTokens(accessToken: access, refreshToken: rotated, staff: true),
      );
      return true;
    } on DioException catch (e) {
      final status = e.response?.statusCode;
      if (status == null) rethrow;
      if (status == 401 || status == 403) await tokens.clear();
      return false;
    }
  }
}

String? fileNameFromDisposition(String? header) {
  if (header == null) return null;
  final star = RegExp(
    r"filename\*=(?:UTF-8'')?([^;]+)",
    caseSensitive: false,
  ).firstMatch(header);
  if (star != null) {
    return Uri.decodeComponent(star.group(1)!.trim().replaceAll('"', ''));
  }
  final plain = RegExp(
    r'filename="?([^";]+)"?',
    caseSensitive: false,
  ).firstMatch(header);
  return plain?.group(1)?.trim();
}
