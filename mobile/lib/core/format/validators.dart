/// Validasi sisi klien yang sama dengan aturan server; server tetap sumber kebenaran.
abstract final class Validators {
  static String? required(String? value, String label) =>
      value == null || value.trim().isEmpty ? '$label wajib diisi.' : null;

  static String digitsOnly(String value) => value.replaceAll(RegExp(r'\D'), '');

  static String? phone(String? value) {
    final digits = digitsOnly(value ?? '');
    if (digits.isEmpty) return 'No. HP wajib diisi.';
    final valid =
        RegExp(r'^(08|628)\d{7,12}$').hasMatch(digits) ||
        RegExp(r'^8\d{7,12}$').hasMatch(digits);
    return valid ? null : 'Masukkan No. HP yang valid, mis. 0812xxxxxxxx.';
  }

  static String? nik(String? value) {
    final digits = (value ?? '').replaceAll(RegExp(r'\s'), '');
    if (digits.isEmpty) return 'NIK wajib diisi.';
    return RegExp(r'^\d{16}$').hasMatch(digits) ? null : 'NIK harus 16 digit.';
  }

  /// No. KK 16 digit. [allowEmpty] hanya untuk edit saat No. KK sudah tersimpan (tidak diubah).
  static String? kkNumber(String? value, {bool allowEmpty = false}) {
    final digits = (value ?? '').replaceAll(RegExp(r'\s'), '');
    if (digits.isEmpty) {
      return allowEmpty ? null : 'No. KK wajib diisi.';
    }
    return RegExp(r'^\d{16}$').hasMatch(digits)
        ? null
        : 'No. KK harus 16 digit.';
  }

  /// No. HP atau NIK untuk kolom login.
  static String? identifier(String? value) {
    final raw = (value ?? '').replaceAll(RegExp(r'[\s-]'), '');
    if (raw.isEmpty) return 'No. HP atau NIK wajib diisi.';
    if (RegExp(r'^\d{16}$').hasMatch(raw)) return null;
    return phone(raw) == null ? null : 'Masukkan No. HP atau NIK 16 digit.';
  }

  static String? newPassword(String? value) {
    final v = value ?? '';
    if (v.length < 8) return 'Password minimal 8 karakter.';
    if (v.length > 128) return 'Password maksimal 128 karakter.';
    if (!RegExp(r'[A-Za-z]').hasMatch(v) || !RegExp(r'\d').hasMatch(v)) {
      return 'Password harus berisi huruf dan angka.';
    }
    return null;
  }

  static String? length(
    String? value,
    String label, {
    required int min,
    required int max,
  }) {
    final v = value?.trim() ?? '';
    if (v.length < min) return '$label minimal $min karakter.';
    if (v.length > max) return '$label maksimal $max karakter.';
    return null;
  }
}
