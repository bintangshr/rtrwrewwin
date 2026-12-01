import 'package:flutter/widgets.dart';
import 'package:go_router/go_router.dart';

import 'app_router.dart';

/// Keluar dari form setelah simpan.
///
/// [PopScope.canPop] mengikuti frame terakhir: pemanggil harus `setState`
/// dulu agar pop diizinkan, lalu fungsi ini menunggu frame itu. Jika halaman
/// ini satu-satunya rute (dibuka lewat `context.go`), pindah ke [fallback]
/// karena `pop` tidak punya tujuan.
Future<void> leavePage(
  BuildContext context, {
  Object? result,
  String fallback = AppRoutes.home,
}) async {
  await WidgetsBinding.instance.endOfFrame;
  if (!context.mounted) return;
  final isFirst = ModalRoute.of(context)?.isFirst ?? true;
  if (isFirst) {
    context.go(fallback);
  } else {
    context.pop(result);
  }
}
