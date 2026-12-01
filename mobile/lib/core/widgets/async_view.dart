import 'package:flutter/material.dart';

import '../network/api_exception.dart';
import 'states/app_error_state.dart';
import 'states/app_loading_state.dart';

typedef AsyncBuilder<T> =
    Widget Function(
      BuildContext context,
      T data,
      Future<void> Function() reload,
    );

/// Muat data sekali, tampilkan loading/error + coba lagi. Data lama tetap tampil saat muat ulang gagal.
class AsyncView<T> extends StatefulWidget {
  const AsyncView({
    super.key,
    required this.load,
    required this.builder,
    this.loadingLabel = 'Memuat data…',
    this.refreshOn,
  });

  final Future<T> Function() load;
  final AsyncBuilder<T> builder;
  final String loadingLabel;

  /// Muat ulang diam-diam setiap kali sinyal ini berbunyi (mis. push masuk,
  /// aplikasi kembali dibuka). Jangan dipakai di form: isian bisa tertimpa.
  final Listenable? refreshOn;

  @override
  State<AsyncView<T>> createState() => AsyncViewState<T>();
}

class AsyncViewState<T> extends State<AsyncView<T>> {
  T? _data;
  bool _hasData = false;
  Object? _error;
  bool _loading = true;

  bool _started = false;

  @override
  void initState() {
    super.initState();
    widget.refreshOn?.addListener(_onRefreshSignal);
  }

  @override
  void didUpdateWidget(AsyncView<T> oldWidget) {
    super.didUpdateWidget(oldWidget);
    if (oldWidget.refreshOn != widget.refreshOn) {
      oldWidget.refreshOn?.removeListener(_onRefreshSignal);
      widget.refreshOn?.addListener(_onRefreshSignal);
    }
  }

  @override
  void dispose() {
    widget.refreshOn?.removeListener(_onRefreshSignal);
    super.dispose();
  }

  void _onRefreshSignal() {
    if (!_loading) reload(quiet: true);
  }

  @override
  void didChangeDependencies() {
    super.didChangeDependencies();
    if (_started) return;
    _started = true;
    reload();
  }

  /// [quiet]: gagal muat ulang tidak memunculkan snackbar (data lama tetap tampil).
  Future<void> reload({bool quiet = false}) async {
    if (!_loading) setState(() => _loading = true);
    try {
      final data = await widget.load();
      if (!mounted) return;
      setState(() {
        _data = data;
        _hasData = true;
        _error = null;
        _loading = false;
      });
    } catch (e) {
      if (!mounted) return;
      setState(() {
        _error = e;
        _loading = false;
      });
      if (_hasData && !quiet) {
        ScaffoldMessenger.maybeOf(context)
          ?..hideCurrentSnackBar()
          ..showSnackBar(SnackBar(content: Text(errorMessage(e))));
      }
    }
  }

  @override
  Widget build(BuildContext context) {
    if (_hasData) return widget.builder(context, _data as T, reload);
    if (_loading) {
      return Center(child: AppLoadingState(label: widget.loadingLabel));
    }
    return Center(
      child: SingleChildScrollView(
        padding: const EdgeInsets.all(16),
        child: AppErrorState(
          message: errorMessage(_error ?? 'Terjadi kesalahan.'),
          onRetry: reload,
        ),
      ),
    );
  }
}
