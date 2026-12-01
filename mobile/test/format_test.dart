import 'package:flutter_test/flutter_test.dart';
import 'package:intl/date_symbol_data_local.dart';
import 'package:rewwin/core/format/formatters.dart';
import 'package:rewwin/core/format/validators.dart';

void main() {
  setUpAll(() => initializeDateFormatting('id_ID'));

  group('formatters', () {
    test('waktu UTC dari API ditampilkan dalam WIB', () {
      final utc = DateTime.parse('2026-10-05T18:30:00Z');
      expect(formatDateTime(utc), '6 Okt 2026, 01.30 WIB');
      expect(formatDate(utc), '6 Okt 2026');
    });

    test('tanggal polos', () {
      expect(formatPlainDate('1980-02-01'), '1 Feb 1980');
      expect(formatPlainDate(null), '-');
    });

    test('nomor HP +62 tampil sebagai 08', () {
      expect(formatPhone('+6281234567890'), '081234567890');
    });

    test('waktu relatif', () {
      final now = DateTime.utc(2026, 10, 6, 12);
      expect(
        formatRelative(now.subtract(const Duration(minutes: 5)), now: now),
        '5 menit lalu',
      );
      expect(
        formatRelative(now.subtract(const Duration(hours: 3)), now: now),
        '3 jam lalu',
      );
    });

    test('rentang jam jaga menandai hari berikutnya', () {
      final start = DateTime.parse('2026-10-21T15:00:00Z'); // 22.00 WIB
      final end = DateTime.parse('2026-10-21T23:00:00Z'); // 06.00 WIB +1
      expect(formatHmWib(start), '22.00');
      expect(formatShiftRange(start, end), '22.00–06.00 (+1)');
    });

    test('ukuran berkas', () {
      expect(formatFileSize(512), '512 B');
      expect(formatFileSize(2048), '2 KB');
      expect(formatFileSize(5 * 1024 * 1024), '5.0 MB');
    });
  });

  group('validators', () {
    test('NIK dan No. KK 16 digit', () {
      expect(Validators.nik('3174 0101 0101 0001'), isNull);
      expect(Validators.nik('123'), isNotNull);
      expect(Validators.kkNumber(''), isNotNull);
      expect(Validators.kkNumber('', allowEmpty: true), isNull);
      expect(Validators.kkNumber('12345'), isNotNull);
      expect(Validators.kkNumber('3174010101010001'), isNull);
    });

    test('No. HP Indonesia', () {
      expect(Validators.phone('0812-3456-7890'), isNull);
      expect(Validators.phone('+62 812 3456 7890'), isNull);
      expect(Validators.phone('0212345'), isNotNull);
    });

    test('kolom login menerima No. HP atau NIK', () {
      expect(Validators.identifier('081234567890'), isNull);
      expect(Validators.identifier('3174010101010001'), isNull);
      expect(Validators.identifier('abc'), isNotNull);
      expect(Validators.identifier(''), isNotNull);
    });

    test('password baru minimal 8 karakter huruf dan angka', () {
      expect(Validators.newPassword('rahasia1'), isNull);
      expect(Validators.newPassword('pendek1'), isNotNull);
      expect(Validators.newPassword('tanpaangka'), isNotNull);
    });
  });
}
