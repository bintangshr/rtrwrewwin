import '../../../core/format/formatters.dart';
import '../../../core/network/json.dart';

class GuardRef {
  const GuardRef({
    required this.name,
    required this.phone,
    this.id,
    this.active,
  });

  final String? id;
  final String name;
  final String phone;
  final bool? active;

  factory GuardRef.fromJson(Json json) => GuardRef(
    id: json.strOrNull('id'),
    name: json.str('name'),
    phone: json.str('phone'),
    active: json['active'] is bool ? json['active'] as bool : null,
  );
}

class RtRef {
  const RtRef({required this.id, required this.code});

  final String id;
  final String code;

  factory RtRef.fromJson(Json json) =>
      RtRef(id: json.str('id'), code: json.str('code'));
}

class GuardShift {
  const GuardShift({
    required this.id,
    required this.guard,
    required this.startsAt,
    required this.endsAt,
    required this.allRts,
    required this.rts,
    this.note,
  });

  final String id;
  final GuardRef guard;
  final DateTime? startsAt;
  final DateTime? endsAt;
  final bool allRts;
  final List<RtRef> rts;
  final String? note;

  String get areaLabel =>
      allRts ? 'Semua RT' : rts.map((r) => r.code).join(', ');

  String get hoursLabel => formatShiftRange(startsAt, endsAt);

  String get dayLabel => formatShiftDay(startsAt);

  bool get isOnDuty {
    final start = startsAt;
    final end = endsAt;
    if (start == null || end == null) return false;
    final now = DateTime.now().toUtc();
    return !now.isBefore(start.toUtc()) && now.isBefore(end.toUtc());
  }

  factory GuardShift.fromJson(Json json) {
    final guard = json.obj('guard') ?? const {};
    return GuardShift(
      id: json.str('id'),
      guard: GuardRef.fromJson(guard),
      startsAt: parseApiDate(json['startsAt']),
      endsAt: parseApiDate(json['endsAt']),
      allRts: json.boolean('allRts'),
      rts: json.list('rts').map(RtRef.fromJson).toList(),
      note: json.strOrNull('note'),
    );
  }
}

class DutyStatus {
  const DutyStatus({required this.onDuty, this.shift});

  final bool onDuty;
  final GuardShift? shift;

  factory DutyStatus.fromJson(Json json) {
    final raw = json.obj('shift');
    return DutyStatus(
      onDuty: json.boolean('onDuty'),
      shift: raw == null ? null : GuardShift.fromJson(raw),
    );
  }
}

class WargaOnDuty {
  const WargaOnDuty({
    required this.at,
    required this.current,
    required this.next,
  });

  final DateTime? at;
  final List<GuardShift> current;
  final List<GuardShift> next;

  DateTime? get nextChangeAt {
    final times = <DateTime>[
      for (final s in current)
        if (s.endsAt != null) s.endsAt!,
      for (final s in next)
        if (s.startsAt != null) s.startsAt!,
    ];
    if (times.isEmpty) return null;
    times.sort();
    return times.first;
  }

  factory WargaOnDuty.fromJson(Json json) => WargaOnDuty(
    at: parseApiDate(json['at']),
    current: json.list('current').map(GuardShift.fromJson).toList(),
    next: json.list('next').map(GuardShift.fromJson).toList(),
  );
}
