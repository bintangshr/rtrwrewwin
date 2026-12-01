import 'package:intl/intl.dart';

/// Semua waktu dari API dalam UTC; warga RW 08 di WIB (UTC+7, tanpa DST).
const _wib = Duration(hours: 7);

DateTime? parseApiDate(Object? value) =>
    value is String ? DateTime.tryParse(value) : null;

DateTime toWib(DateTime value) => value.toUtc().add(_wib);

String formatDate(DateTime? value) => value == null
    ? '-'
    : DateFormat('d MMM yyyy', 'id_ID').format(toWib(value));

String formatDateTime(DateTime? value) => value == null
    ? '-'
    : '${DateFormat('d MMM yyyy, HH.mm', 'id_ID').format(toWib(value))} WIB';

/// Ringkas untuk ruang sempit, mis. label langkah: `13 Okt, 10.20`.
String formatShortDateTime(DateTime? value) => value == null
    ? '-'
    : DateFormat('d MMM, HH.mm', 'id_ID').format(toWib(value));

/// `YYYY-MM-DD` dari API (tanpa jam) ditampilkan apa adanya.
String formatPlainDate(String? value) {
  if (value == null || value.isEmpty) return '-';
  final parsed = DateTime.tryParse(value);
  return parsed == null
      ? value
      : DateFormat('d MMM yyyy', 'id_ID').format(parsed);
}

String formatRelative(DateTime? value, {DateTime? now}) {
  if (value == null) return '-';
  final diff = (now ?? DateTime.now()).toUtc().difference(value.toUtc());
  if (diff.inMinutes < 1) return 'Baru saja';
  if (diff.inMinutes < 60) return '${diff.inMinutes} menit lalu';
  if (diff.inHours < 24) return '${diff.inHours} jam lalu';
  if (diff.inDays < 7) return '${diff.inDays} hari lalu';
  return formatDate(value);
}

/// Sebelum dikirim, server menormalkan ke +62…; tampilkan format lokal 08….
String formatPhone(String? phone) {
  if (phone == null || phone.isEmpty) return '-';
  return phone.startsWith('+62') ? '0${phone.substring(3)}' : phone;
}

/// Jam WIB `22.00`.
String formatHmWib(DateTime value) {
  final w = toWib(value);
  final h = w.hour.toString().padLeft(2, '0');
  final m = w.minute.toString().padLeft(2, '0');
  return '$h.$m';
}

/// `22.00–06.00 (+1)` bila selesai keesokan harinya.
String formatShiftRange(DateTime? start, DateTime? end) {
  if (start == null || end == null) return '-';
  final a = toWib(start);
  final b = toWib(end);
  final days = DateTime.utc(
    b.year,
    b.month,
    b.day,
  ).difference(DateTime.utc(a.year, a.month, a.day)).inDays;
  return '${formatHmWib(start)}–${formatHmWib(end)}${days > 0 ? ' (+$days)' : ''}';
}

/// `Sen 21 Okt` (WIB).
String formatShiftDay(DateTime? start) {
  if (start == null) return '-';
  return DateFormat('E d MMM', 'id_ID').format(toWib(start));
}

String formatFileSize(int bytes) {
  if (bytes < 1024) return '$bytes B';
  if (bytes < 1024 * 1024) return '${(bytes / 1024).toStringAsFixed(0)} KB';
  return '${(bytes / (1024 * 1024)).toStringAsFixed(1)} MB';
}
