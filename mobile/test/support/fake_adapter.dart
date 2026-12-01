import 'dart:convert';
import 'dart:typed_data';

import 'package:dio/dio.dart';

typedef FakeHandler = FakeResponse Function(RequestOptions options);

class FakeResponse {
  const FakeResponse(
    this.status, [
    this.body = const {},
    this.headers = const {},
  ]);

  final int status;
  final Object body;
  final Map<String, List<String>> headers;
}

/// HttpClientAdapter palsu: [handler] menjawab tiap request, [requests] mencatatnya.
class FakeAdapter implements HttpClientAdapter {
  FakeAdapter(this.handler);

  final FakeHandler handler;
  final List<RequestOptions> requests = [];

  int count(String path) => requests.where((r) => r.path == path).length;

  @override
  Future<ResponseBody> fetch(
    RequestOptions options,
    Stream<Uint8List>? requestStream,
    Future<void>? cancelFuture,
  ) async {
    requests.add(options);
    await Future<void>.delayed(Duration.zero);
    final res = handler(options);
    return ResponseBody.fromString(
      jsonEncode(res.body),
      res.status,
      headers: {
        Headers.contentTypeHeader: [Headers.jsonContentType],
        ...res.headers,
      },
    );
  }

  @override
  void close({bool force = false}) {}
}
