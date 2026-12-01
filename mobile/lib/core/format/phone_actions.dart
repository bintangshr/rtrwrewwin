import 'package:url_launcher/url_launcher.dart';

Future<bool> launchPhone(String phone) =>
    launchUrl(Uri(scheme: 'tel', path: phone));

Future<bool> launchWhatsApp(String phone) {
  final digits = phone.replaceAll(RegExp(r'\D'), '');
  if (digits.isEmpty) return Future.value(false);
  return launchUrl(
    Uri.parse('https://wa.me/$digits'),
    mode: LaunchMode.externalApplication,
  );
}
