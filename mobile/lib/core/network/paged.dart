import 'json.dart';

/// Daftar ber-`meta` (`page`, `pageSize`, `total`, `unread`).
class Paged<T> {
  const Paged({
    required this.items,
    required this.page,
    required this.pageSize,
    required this.total,
    required this.unread,
  });

  final List<T> items;
  final int page;
  final int pageSize;
  final int total;
  final int unread;

  bool get hasMore => page * pageSize < total;

  factory Paged.fromJson(Json json, T Function(Json) parse) {
    final meta = json.obj('meta') ?? const {};
    return Paged(
      items: json.list('data').map(parse).toList(),
      page: meta.integer('page', 1),
      pageSize: meta.integer('pageSize', 20),
      total: meta.integer('total'),
      unread: meta.integer('unread'),
    );
  }
}
