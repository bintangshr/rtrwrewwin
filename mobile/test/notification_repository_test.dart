import 'package:dio/dio.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:rewwin/core/network/api_client.dart';
import 'package:rewwin/core/network/token_store.dart';
import 'package:rewwin/features/notifications/data/notification_repository.dart';
import 'package:rewwin/features/notifications/domain/notification_models.dart';

import 'support/fake_adapter.dart';

const _tokens = AuthTokens(accessToken: 'a', refreshToken: 'r');

Map<String, Object?> _n(String id, String type, String refId, bool read) => {
  'id': id,
  'type': type,
  'title': 't',
  'body': 'b',
  'refId': refId,
  'read': read,
  'createdAt': '2026-10-13T08:00:00.000Z',
};

void main() {
  late List<Map<String, Object?>> inbox;
  late FakeAdapter adapter;
  late NotificationRepository repo;

  int unreadCount() => inbox.where((n) => n['read'] != true).length;

  setUp(() {
    inbox = [
      _n('n1', 'ANNOUNCEMENT', 'a1', false),
      _n('n2', 'LETTER', 'a1', false),
      _n('n3', 'ANNOUNCEMENT', 'a1', true),
      _n('n4', 'ANNOUNCEMENT', 'a2', false),
    ];
    adapter = FakeAdapter((RequestOptions o) {
      if (o.path == '/warga/notifications') {
        final size = o.queryParameters['pageSize'] as int;
        return FakeResponse(200, {
          'data': inbox.take(size).toList(),
          'meta': {
            'page': 1,
            'pageSize': size,
            'total': inbox.length,
            'unread': unreadCount(),
          },
        });
      }
      if (o.path == '/warga/notifications/read') {
        final ids = (o.data as Map)['ids'] as List?;
        for (final n in inbox) {
          if (ids == null || ids.contains(n['id'])) n['read'] = true;
        }
        return FakeResponse(200, {'updated': 1, 'unread': unreadCount()});
      }
      return const FakeResponse(404, {'code': 'NOT_FOUND', 'message': 'x'});
    });
    repo = NotificationRepository(
      ApiClient(
        baseUrl: 'http://test',
        tokens: MemoryTokenStore(_tokens),
        adapter: adapter,
      ),
    );
  });

  test(
    'membuka detail menandai notifikasi dengan type + refId yang sama',
    () async {
      repo.setUnread(3);
      await repo.markReadFor(NotificationType.announcement, 'a1');

      final read = adapter.requests.singleWhere(
        (r) => r.path == '/warga/notifications/read',
      );
      expect((read.data as Map)['ids'], ['n1']);
      expect(repo.unread.value, 2);
    },
  );

  test('tidak memanggil API bila badge sudah 0', () async {
    await repo.markReadFor(NotificationType.announcement, 'a1');
    expect(adapter.requests, isEmpty);
  });

  test('tidak menandai apa pun bila tidak ada notifikasi terkait', () async {
    repo.setUnread(3);
    await repo.markReadFor(NotificationType.complaint, 'zzz');
    expect(adapter.count('/warga/notifications/read'), 0);
    expect(repo.unread.value, 3);
  });

  test('refreshUnread memakai meta.unread dari server', () async {
    repo.setUnread(99);
    await repo.refreshUnread();
    expect(repo.unread.value, 3);
    expect(adapter.requests.single.queryParameters['pageSize'], 1);
  });

  test('respons yang dimulai sebelum logout tidak menimpa badge', () async {
    final pending = repo.list();
    repo.reset();
    await pending;
    expect(repo.unread.value, 0);
  });

  test('refreshUnread menahan error jaringan', () async {
    final failing = NotificationRepository(
      ApiClient(
        baseUrl: 'http://test',
        tokens: MemoryTokenStore(_tokens),
        adapter: FakeAdapter(
          (_) => const FakeResponse(500, {'code': 'INTERNAL', 'message': 'x'}),
        ),
      ),
    )..setUnread(4);
    await failing.refreshUnread();
    expect(failing.unread.value, 4);
  });

  test('pengurus: buka detail menandai LETTER_WAITING + refId', () async {
    final staffInbox = [
      _n('s1', 'LETTER_WAITING', 'L1', false),
      _n('s2', 'COMPLAINT_NEW', 'C1', false),
    ];
    int staffUnreadCount() =>
        staffInbox.where((n) => n['read'] != true).length;
    final staffAdapter = FakeAdapter((RequestOptions o) {
      if (o.path == '/me/notifications') {
        final size = o.queryParameters['pageSize'] as int;
        return FakeResponse(200, {
          'data': staffInbox.take(size).toList(),
          'meta': {
            'page': 1,
            'pageSize': size,
            'total': staffInbox.length,
            'unread': staffUnreadCount(),
          },
        });
      }
      if (o.path == '/me/notifications/read') {
        final ids = (o.data as Map)['ids'] as List?;
        for (final n in staffInbox) {
          if (ids == null || ids.contains(n['id'])) n['read'] = true;
        }
        return FakeResponse(200, {
          'updated': 1,
          'unread': staffUnreadCount(),
        });
      }
      return const FakeResponse(404, {'code': 'NOT_FOUND', 'message': 'x'});
    });
    final staffApi = ApiClient(
      baseUrl: 'http://test',
      tokens: MemoryTokenStore(_tokens),
      adapter: staffAdapter,
    );
    final staffRepo = NotificationRepository(
      ApiClient(
        baseUrl: 'http://test',
        tokens: MemoryTokenStore(_tokens),
        adapter: FakeAdapter(
          (_) => const FakeResponse(404, {'code': 'NOT_FOUND', 'message': 'x'}),
        ),
      ),
    )..bindStaff(staffApi);
    staffRepo.setStaffUnread(2);
    await staffRepo.markStaffReadFor(NotificationType.letterWaiting, 'L1');
    final read = staffAdapter.requests.singleWhere(
      (r) => r.path == '/me/notifications/read',
    );
    expect((read.data as Map)['ids'], ['s1']);
    expect(staffRepo.staffUnread.value, 1);
  });
}
