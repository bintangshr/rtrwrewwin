import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:rewwin/core/widgets/civic_bottom_nav.dart';

void main() {
  testWidgets(
    'contentClearance tidak menambah tinggi nav lagi saat padding sudah include nav',
    (tester) async {
      const inflatedBottom = 140.0;
      late double withSos;
      late double withoutSos;
      late double page;
      late double staff;

      await tester.pumpWidget(
        MediaQuery(
          data: const MediaQueryData(
            padding: EdgeInsets.only(bottom: inflatedBottom),
          ),
          child: Builder(
            builder: (context) {
              withSos = CivicBottomNav.contentClearance(
                context,
                withSosFab: true,
              );
              withoutSos = CivicBottomNav.contentClearance(
                context,
                withSosFab: false,
              );
              page = CivicBottomNav.pageClearance(context);
              staff = CivicBottomNav.staffContentClearance(context);
              return const SizedBox.shrink();
            },
          ),
        ),
      );

      expect(withSos, inflatedBottom + 12);
      expect(
        withSos,
        lessThan(
          inflatedBottom +
              CivicBottomNav.barHeight +
              CivicBottomNav.fabOverhang,
        ),
      );
      expect(withoutSos, 12);
      expect(staff, 12);
      expect(page, inflatedBottom + 16);
    },
  );
}
