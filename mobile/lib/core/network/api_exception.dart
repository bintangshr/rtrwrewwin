import 'dart:convert';

import 'package:dio/dio.dart';

/// Error dari API warga: `{ code, message, details }`. [message] dari server siap ditampilkan.
class ApiException implements Exception {
  const ApiException({
    required this.code,
    required this.message,
    this.statusCode,
    this.fieldErrors = const {},
    this.reason,
    this.refId,
  });

  final String code;
  final String message;
  final int? statusCode;

  /// `details[].path` → pesan, untuk `VALIDATION_ERROR`.
  final Map<String, String> fieldErrors;

  /// `details.reason` pada `REGISTRATION_REJECTED`.
  final String? reason;

  /// `details.id`, mis. peringatan aktif pada `EMERGENCY_ACTIVE`.
  final String? refId;

  static const network = 'NETWORK_ERROR';
  static const timeout = 'TIMEOUT';
  static const unknown = 'UNKNOWN';

  bool get isUnauthorized => statusCode == 401;

  factory ApiException.fromDio(DioException error) {
    final inner = error.error;
    if (inner is ApiException) return inner;

    switch (error.type) {
      case DioExceptionType.connectionTimeout:
      case DioExceptionType.sendTimeout:
      case DioExceptionType.receiveTimeout:
        return const ApiException(
          code: timeout,
          message: 'Server terlalu lama merespons. Coba lagi sebentar lagi.',
        );
      case DioExceptionType.connectionError:
        return const ApiException(
          code: network,
          message:
              'Tidak bisa terhubung ke server. Periksa koneksi internet Anda.',
        );
      default:
        break;
    }

    final response = error.response;
    if (response == null) {
      return const ApiException(
        code: network,
        message:
            'Tidak bisa terhubung ke server. Periksa koneksi internet Anda.',
      );
    }
    return ApiException.fromResponse(response.statusCode, response.data);
  }

  factory ApiException.fromResponse(int? status, Object? data) {
    data = _decodeBody(data);
    if (data is Map) {
      final code = data['code'] as String? ?? _codeForStatus(status);
      final details = data['details'];
      final fields = <String, String>{};
      String? reason;
      String? refId;
      if (details is List) {
        for (final item in details) {
          if (item is Map && item['path'] != null && item['message'] != null) {
            fields['${item['path']}'] = '${item['message']}';
          }
        }
      } else if (details is Map) {
        reason = details['reason'] as String?;
        refId = details['id'] as String?;
      }
      return ApiException(
        code: code,
        message: data['message'] as String? ?? _messageForStatus(status),
        statusCode: status,
        fieldErrors: fields,
        reason: reason,
        refId: refId,
      );
    }
    return ApiException(
      code: _codeForStatus(status),
      message: _messageForStatus(status),
      statusCode: status,
    );
  }

  /// Respons unduhan (bytes/stream) tetap bisa berisi error JSON.
  static Object? _decodeBody(Object? data) {
    try {
      if (data is List<int>) return jsonDecode(utf8.decode(data));
      if (data is String && data.trimLeft().startsWith('{')) {
        return jsonDecode(data);
      }
    } on FormatException {
      return null;
    }
    return data;
  }

  static String _codeForStatus(int? status) => switch (status) {
    400 => 'BAD_REQUEST',
    401 => 'UNAUTHORIZED',
    403 => 'FORBIDDEN',
    404 => 'NOT_FOUND',
    409 => 'CONFLICT',
    413 => 'FILE_TOO_LARGE',
    422 => 'VALIDATION_ERROR',
    429 => 'TOO_MANY_REQUESTS',
    _ => unknown,
  };

  static String _messageForStatus(int? status) => switch (status) {
    401 => 'Sesi berakhir, silakan masuk kembali.',
    403 => 'Anda tidak memiliki akses ke fitur ini.',
    404 => 'Data tidak ditemukan.',
    409 => 'Data sudah berubah. Muat ulang lalu coba lagi.',
    413 => 'Berkas terlalu besar. Maksimal 5 MB.',
    429 => 'Terlalu banyak percobaan. Tunggu sebentar lalu coba lagi.',
    final s? when s >= 500 =>
      'Terjadi gangguan di server. Coba lagi beberapa saat lagi.',
    _ => 'Terjadi kesalahan. Coba lagi.',
  };

  @override
  String toString() => 'ApiException($code, $statusCode): $message';
}

String errorMessage(Object error) => switch (error) {
  ApiException e => e.message,
  DioException e => ApiException.fromDio(e).message,
  _ => 'Terjadi kesalahan. Coba lagi.',
};
