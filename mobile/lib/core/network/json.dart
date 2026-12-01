typedef Json = Map<String, dynamic>;

extension JsonRead on Json {
  String str(String key, [String fallback = '']) =>
      this[key]?.toString() ?? fallback;

  String? strOrNull(String key) => this[key]?.toString();

  int integer(String key, [int fallback = 0]) => switch (this[key]) {
    final int v => v,
    final num v => v.toInt(),
    final String v => int.tryParse(v) ?? fallback,
    _ => fallback,
  };

  bool boolean(String key, [bool fallback = false]) =>
      this[key] is bool ? this[key] as bool : fallback;

  Json? obj(String key) =>
      this[key] is Map ? Json.from(this[key] as Map) : null;

  List<Json> list(String key) => this[key] is List
      ? (this[key] as List).whereType<Map>().map(Json.from).toList()
      : const [];

  List<String> strings(String key) => this[key] is List
      ? (this[key] as List).map((e) => '$e').toList()
      : const [];
}
