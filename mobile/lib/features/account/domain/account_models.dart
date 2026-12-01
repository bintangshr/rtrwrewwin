import '../../../core/network/json.dart';

enum Approval {
  pending('PENDING'),
  approved('APPROVED'),
  rejected('REJECTED');

  const Approval(this.code);
  final String code;

  static Approval parse(String? code) =>
      values.firstWhere((v) => v.code == code, orElse: () => Approval.pending);
}

enum ResidenceStatus {
  owned('OWNED', 'Milik sendiri'),
  rented('RENTED', 'Kontrak / sewa');

  const ResidenceStatus(this.code, this.label);
  final String code;
  final String label;

  static ResidenceStatus? parse(String? code) =>
      values.where((v) => v.code == code).firstOrNull;
}

enum Relation {
  spouse('SPOUSE', 'Suami/Istri'),
  child('CHILD', 'Anak'),
  parent('PARENT', 'Orang tua'),
  inLaw('IN_LAW', 'Mertua/Menantu'),
  sibling('SIBLING', 'Saudara kandung'),
  grandchild('GRANDCHILD', 'Cucu'),
  nephew('NEPHEW', 'Keponakan'),
  relative('RELATIVE', 'Kerabat'),
  other('OTHER', 'Lainnya');

  const Relation(this.code, this.label);
  final String code;
  final String label;

  static Relation parse(String? code) =>
      values.firstWhere((v) => v.code == code, orElse: () => Relation.other);
}

class MissingItem {
  const MissingItem({required this.key, required this.label});

  final String key;
  final String label;

  factory MissingItem.fromJson(Json json) =>
      MissingItem(key: json.str('key'), label: json.str('label'));
}

class Member {
  const Member({
    this.id,
    required this.name,
    required this.relation,
    this.dob,
    this.childNo,
  });

  final String? id;
  final String name;
  final Relation relation;

  /// `YYYY-MM-DD`.
  final String? dob;
  final int? childNo;

  factory Member.fromJson(Json json) => Member(
    id: json.strOrNull('id'),
    name: json.str('name'),
    relation: Relation.parse(json.strOrNull('relation')),
    dob: json.strOrNull('dob'),
    childNo: json['childNo'] as int?,
  );

  Json toJson() => {
    'name': name,
    'relation': relation.code,
    if (dob != null && dob!.isNotEmpty) 'dob': dob,
  };
}

class Rental {
  const Rental({
    required this.ownerName,
    this.ownerPhone,
    this.startDate,
    required this.endDate,
  });

  final String ownerName;
  final String? ownerPhone;
  final String? startDate;
  final String endDate;

  factory Rental.fromJson(Json json) => Rental(
    ownerName: json.str('ownerName'),
    ownerPhone: json.strOrNull('ownerPhone'),
    startDate: json.strOrNull('startDate'),
    endDate: json.str('endDate'),
  );

  Json toJson() => {
    'ownerName': ownerName,
    if (ownerPhone != null && ownerPhone!.isNotEmpty) 'ownerPhone': ownerPhone,
    if (startDate != null && startDate!.isNotEmpty) 'startDate': startDate,
    'endDate': endDate,
  };
}

class Household {
  const Household({
    required this.id,
    required this.rtCode,
    required this.headName,
    required this.nikMasked,
    required this.phone,
    required this.houseNo,
    required this.street,
    required this.residenceStatus,
    required this.memberCount,
    required this.complete,
    required this.missing,
    required this.kkNumberMasked,
    required this.headDob,
    required this.job,
    required this.hasKtp,
    required this.members,
    required this.rental,
  });

  final String id;
  final String rtCode;
  final String headName;
  final String nikMasked;
  final String? phone;
  final String? houseNo;
  final String? street;
  final ResidenceStatus? residenceStatus;
  final int memberCount;
  final bool complete;
  final List<MissingItem> missing;
  final String? kkNumberMasked;
  final String? headDob;
  final String? job;
  final bool hasKtp;
  final List<Member> members;
  final Rental? rental;

  factory Household.fromJson(Json json) {
    final completeness = json.obj('completeness') ?? const {};
    final rental = json.obj('rental');
    return Household(
      id: json.str('id'),
      rtCode: json.obj('rt')?.str('code') ?? '-',
      headName: json.str('headName'),
      nikMasked: json.str('nikMasked', '-'),
      phone: json.strOrNull('phone'),
      houseNo: json.strOrNull('houseNo'),
      street: json.strOrNull('street'),
      residenceStatus: ResidenceStatus.parse(json.strOrNull('residenceStatus')),
      memberCount: json.integer('memberCount'),
      complete: completeness.boolean('complete'),
      missing: completeness.list('missing').map(MissingItem.fromJson).toList(),
      kkNumberMasked: json.strOrNull('kkNumberMasked'),
      headDob: json.strOrNull('headDob'),
      job: json.strOrNull('job'),
      hasKtp: json.boolean('hasKtp'),
      members: json.list('members').map(Member.fromJson).toList(),
      rental: rental == null ? null : Rental.fromJson(rental),
    );
  }
}

class WargaProfile {
  const WargaProfile({
    required this.mustChangePassword,
    required this.approval,
    required this.householdLocked,
    this.household,
  });

  final bool mustChangePassword;
  final Approval approval;

  /// `true` bila NIK sudah diinput pengurus: data KK dikunci sampai RT menyetujui.
  final bool householdLocked;

  /// `null` selama [householdLocked] (server tidak mengirim detail KK).
  final Household? household;

  bool get isApproved => approval == Approval.approved;

  bool get canEditHousehold => !householdLocked && household != null;

  factory WargaProfile.fromJson(Json json) {
    final locked = json.boolean('householdLocked');
    final raw = json.obj('household');
    return WargaProfile(
      mustChangePassword: json.boolean('mustChangePassword'),
      approval: Approval.parse(json.strOrNull('approval')),
      householdLocked: locked,
      household: raw == null ? null : Household.fromJson(raw),
    );
  }
}

class RtOption {
  const RtOption({required this.id, required this.code, this.name});

  final String id;
  final String code;
  final String? name;

  String get label => name == null || name!.isEmpty ? code : '$code · $name';

  factory RtOption.fromJson(Json json) => RtOption(
    id: json.str('id'),
    code: json.str('code'),
    name: json.strOrNull('name'),
  );
}

class RtChoices {
  const RtChoices({required this.rwName, required this.rts});

  final String rwName;
  final List<RtOption> rts;

  factory RtChoices.fromJson(Json json) => RtChoices(
    rwName: json.obj('rw')?.str('name') ?? 'RW 08',
    rts: json.list('data').map(RtOption.fromJson).toList(),
  );
}

class Officer {
  const Officer({
    required this.label,
    required this.name,
    this.phone,
    this.whatsappUrl,
  });

  final String label;
  final String name;
  final String? phone;
  final String? whatsappUrl;

  factory Officer.fromJson(Json json) => Officer(
    label: json.str('label'),
    name: json.str('name'),
    phone: json.strOrNull('phone'),
    whatsappUrl: _whatsappOnly(json.strOrNull('whatsappUrl')),
  );

  /// Hanya tautan WhatsApp resmi yang boleh dibuka dari aplikasi.
  static String? _whatsappOnly(String? url) {
    final uri = url == null ? null : Uri.tryParse(url);
    if (uri == null || uri.scheme != 'https') return null;
    return const {'wa.me', 'api.whatsapp.com'}.contains(uri.host) ? url : null;
  }
}

class RtInfo {
  const RtInfo({
    required this.rtCode,
    required this.rwName,
    required this.address,
    required this.area,
    required this.officers,
  });

  final String rtCode;
  final String rwName;
  final String? address;
  final String area;
  final List<Officer> officers;

  factory RtInfo.fromJson(Json json) {
    final rw = json.obj('rw') ?? const {};
    final area = [
      rw.strOrNull('kelurahan'),
      rw.strOrNull('kecamatan'),
      rw.strOrNull('kota'),
    ].whereType<String>().where((s) => s.isNotEmpty).join(', ');
    return RtInfo(
      rtCode: json.obj('rt')?.str('code') ?? '-',
      rwName: rw.str('name', 'RW 08'),
      address: rw.strOrNull('address'),
      area: area,
      officers: json.list('officers').map(Officer.fromJson).toList(),
    );
  }
}

/// Hasil login/daftar.
class LoginResult {
  const LoginResult({
    required this.accessToken,
    required this.refreshToken,
    required this.mustChangePassword,
    required this.approval,
  });

  final String accessToken;
  final String refreshToken;
  final bool mustChangePassword;
  final Approval approval;

  factory LoginResult.fromJson(Json json) => LoginResult(
    accessToken: json.str('accessToken'),
    refreshToken: json.str('refreshToken'),
    mustChangePassword: json.boolean('mustChangePassword'),
    approval: Approval.parse(json.strOrNull('approval')),
  );
}
