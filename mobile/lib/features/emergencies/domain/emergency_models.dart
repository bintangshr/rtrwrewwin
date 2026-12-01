import 'package:flutter/material.dart';

import '../../../core/format/formatters.dart';
import '../../../core/network/json.dart';
import '../../../core/network/paged.dart';
import '../../../core/widgets/status_chip.dart';

enum EmergencyCategory {
  health('HEALTH', 'Butuh bantuan kesehatan', Icons.medical_services_outlined),
  fire('FIRE', 'Butuh bantuan kebakaran', Icons.local_fire_department_outlined),
  theft('THEFT', 'Butuh bantuan, ada maling', Icons.directions_run),
  other('OTHER', 'Tulis sendiri', Icons.edit_note);

  const EmergencyCategory(this.code, this.buttonLabel, this.icon);
  final String code;

  /// Teks tombol di aplikasi; label dari server (`categoryLabel`) dipakai untuk tampilan riwayat.
  final String buttonLabel;
  final IconData icon;

  bool get needsMessage => this == other;

  static EmergencyCategory parse(String? code) =>
      values.firstWhere((v) => v.code == code, orElse: () => other);
}

enum EmergencyStatus {
  active('ACTIVE', 'Aktif', StatusTone.danger),
  handling('HANDLING', 'Sedang ditangani', StatusTone.warning),
  cancelled('CANCELLED', 'Dibatalkan', StatusTone.neutral),
  resolved('RESOLVED', 'Sudah ditangani', StatusTone.success);

  const EmergencyStatus(this.code, this.label, this.tone);
  final String code;
  final String label;
  final StatusTone tone;

  static EmergencyStatus parse(String? code) =>
      values.firstWhere((v) => v.code == code, orElse: () => active);
}

/// Yang menekan "Saya tangani". No. HP hanya untuk satpam.
class EmergencyHandler {
  const EmergencyHandler({required this.name, this.title, this.phone});

  final String name;
  final String? title;
  final String? phone;

  String get displayName =>
      title != null && title!.isNotEmpty ? '$name · $title' : name;

  factory EmergencyHandler.fromJson(Json json) => EmergencyHandler(
    name: json.str('name'),
    title: json.strOrNull('title'),
    phone: json.strOrNull('phone'),
  );
}

enum EmergencySenderType {
  warga('WARGA'),
  staff('STAFF');

  const EmergencySenderType(this.code);
  final String code;

  static EmergencySenderType parse(String? value) =>
      value == 'STAFF' ? staff : warga;
}

class EmergencySender {
  const EmergencySender({
    required this.type,
    required this.name,
    required this.rt,
    this.title,
    this.houseNo,
    this.street,
    this.phone,
  });

  final EmergencySenderType type;
  final String name;
  final String rt;
  final String? title;
  final String? houseNo;
  final String? street;
  final String? phone;

  bool get isStaff => type == EmergencySenderType.staff;

  /// "Nama · Jabatan" untuk pengurus; nama saja untuk warga.
  String get displayName =>
      isStaff && title != null && title!.isNotEmpty ? '$name · $title' : name;

  /// "No. 12, Jl. Mawar"; kosong bila alamat belum diisi di data KK.
  String get address => [
    if (houseNo != null && houseNo!.isNotEmpty) 'No. $houseNo',
    if (street != null && street!.isNotEmpty) street!,
  ].join(', ');

  factory EmergencySender.fromJson(Json json) => EmergencySender(
    type: EmergencySenderType.parse(json.strOrNull('type')),
    name: json.str('name'),
    rt: json.str('rt'),
    title: json.strOrNull('title'),
    houseNo: json.strOrNull('houseNo'),
    street: json.strOrNull('street'),
    phone: json.strOrNull('phone'),
  );
}

class Emergency {
  const Emergency({
    required this.id,
    required this.category,
    required this.categoryLabel,
    required this.message,
    required this.location,
    required this.status,
    required this.sender,
    required this.createdAt,
    required this.closedAt,
    required this.closedBy,
    required this.closeNote,
    required this.handledBy,
    required this.handledAt,
    required this.mine,
  });

  final String id;
  final EmergencyCategory category;
  final String categoryLabel;
  final String? message;

  /// Lokasi tulisan pengurus; null bila dari warga (pakai alamat KK).
  final String? location;
  final EmergencyStatus status;
  final EmergencySender sender;
  final DateTime? createdAt;
  final DateTime? closedAt;
  final String? closedBy;
  final String? closeNote;
  final EmergencyHandler? handledBy;
  final DateTime? handledAt;

  /// Dikirim keluarga ini (warga) / akun ini (pengurus).
  final bool mine;

  bool get isOpen =>
      status == EmergencyStatus.active || status == EmergencyStatus.handling;

  bool get isActive => isOpen;

  /// Endpoint warga: batalkan bila milik KK & masih terbuka.
  bool get canCancel => mine && isOpen;

  factory Emergency.fromJson(Json json) {
    final category = EmergencyCategory.parse(json.strOrNull('category'));
    return Emergency(
      id: json.str('id'),
      category: category,
      categoryLabel: json.str('categoryLabel', category.buttonLabel),
      message: json.strOrNull('message'),
      location: json.strOrNull('location'),
      status: EmergencyStatus.parse(json.strOrNull('status')),
      sender: EmergencySender.fromJson(json.obj('sender') ?? const {}),
      createdAt: parseApiDate(json['createdAt']),
      closedAt: parseApiDate(json['closedAt']),
      closedBy: json.strOrNull('closedBy'),
      closeNote: json.strOrNull('closeNote'),
      handledBy: json.obj('handledBy') == null
          ? null
          : EmergencyHandler.fromJson(json.obj('handledBy')!),
      handledAt: parseApiDate(json['handledAt']),
      mine: json.boolean('mine'),
    );
  }
}

/// Daftar peringatan + `meta.active` (jumlah aktif se-RW, untuk banner beranda).
class EmergencyPage {
  const EmergencyPage({required this.paged, required this.active});

  final Paged<Emergency> paged;
  final int active;

  factory EmergencyPage.fromJson(Json json) => EmergencyPage(
    paged: Paged.fromJson(json, Emergency.fromJson),
    active: (json.obj('meta') ?? const {}).integer('active'),
  );
}
