import 'package:flutter_test/flutter_test.dart';

import 'package:mucken_flutter/main.dart';

void main() {
  testWidgets('Mucken app launches', (WidgetTester tester) async {
    await tester.pumpWidget(const MuckenApp());

    expect(find.text('Mucken Online'), findsOneWidget);
    expect(find.text('Partie starten'), findsOneWidget);
  });
}
