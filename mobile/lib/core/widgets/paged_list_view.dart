import 'package:flutter/material.dart';

import '../network/api_exception.dart';
import '../network/paged.dart';
import 'states/app_error_state.dart';
import 'states/app_loading_state.dart';

/// Daftar ber-halaman dengan tarik-untuk-muat-ulang dan tombol "Muat lebih banyak".
class PagedListView<T> extends StatefulWidget {
  const PagedListView({
    super.key,
    required this.load,
    required this.itemBuilder,
    required this.empty,
    this.header = const [],
    this.padding = const EdgeInsets.fromLTRB(16, 20, 16, 32),
    this.refreshOn,
  });

  final Future<Paged<T>> Function(int page) load;
  final Widget Function(BuildContext context, T item, int index) itemBuilder;
  final Widget empty;
  final List<Widget> header;
  final EdgeInsetsGeometry padding;

  /// Muat ulang halaman pertama diam-diam setiap kali sinyal ini berbunyi.
  final Listenable? refreshOn;

  @override
  State<PagedListView<T>> createState() => PagedListViewState<T>();
}

class PagedListViewState<T> extends State<PagedListView<T>> {
  final List<T> _items = [];
  int _page = 0;
  bool _hasMore = true;
  bool _loading = false;
  Object? _error;
  bool _started = false;

  List<T> get items => _items;

  void replace(int index, T item) => setState(() => _items[index] = item);

  @override
  void initState() {
    super.initState();
    widget.refreshOn?.addListener(_onRefreshSignal);
  }

  @override
  void didUpdateWidget(PagedListView<T> oldWidget) {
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

  void _onRefreshSignal() => _fetch(1, quiet: true);

  @override
  void didChangeDependencies() {
    super.didChangeDependencies();
    if (_started) return;
    _started = true;
    refresh();
  }

  Future<void> refresh() => _fetch(1);

  Future<void> _fetch(int page, {bool quiet = false}) async {
    if (_loading) return;
    setState(() {
      _loading = true;
      _error = null;
    });
    try {
      final result = await widget.load(page);
      if (!mounted) return;
      setState(() {
        if (page == 1) _items.clear();
        _items.addAll(result.items);
        _page = result.page;
        _hasMore = result.hasMore;
      });
    } catch (e) {
      if (!mounted) return;
      setState(() => _error = e);
      if (_items.isNotEmpty && !quiet) {
        ScaffoldMessenger.maybeOf(
          context,
        )?.showSnackBar(SnackBar(content: Text(errorMessage(e))));
      }
    } finally {
      if (mounted) setState(() => _loading = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    if (_items.isEmpty && _page == 0) {
      if (_error != null) {
        return Center(
          child: SingleChildScrollView(
            padding: const EdgeInsets.all(16),
            child: AppErrorState(
              message: errorMessage(_error!),
              onRetry: refresh,
            ),
          ),
        );
      }
      return const Center(child: AppLoadingState(label: 'Memuat data…'));
    }
    return RefreshIndicator(
      onRefresh: refresh,
      child: ListView(
        padding: widget.padding,
        children: [
          ...widget.header,
          if (_items.isEmpty)
            _error != null
                ? AppErrorState(
                    message: errorMessage(_error!),
                    onRetry: refresh,
                  )
                : widget.empty,
          for (var i = 0; i < _items.length; i++)
            widget.itemBuilder(context, _items[i], i),
          if (_hasMore && _items.isNotEmpty)
            Padding(
              padding: const EdgeInsets.only(top: 8),
              child: Center(
                child: _loading
                    ? const AppLoadingState(
                        label: 'Memuat lebih banyak…',
                        compact: true,
                      )
                    : OutlinedButton(
                        onPressed: () => _fetch(_page + 1),
                        child: const Text('Muat lebih banyak'),
                      ),
              ),
            ),
        ],
      ),
    );
  }
}
