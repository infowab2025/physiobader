import 'package:flutter_test/flutter_test.dart';
import 'package:app_mobile_crmp/main.dart';

void main() {
  testWidgets('physiobaderperformance app displays correctly', (WidgetTester tester) async {
    await tester.pumpWidget(const MyApp());

    expect(find.text('physiobaderperformance'), findsOneWidget);
    expect(find.text('App CRMP - Interface mobile'), findsOneWidget);
  });
}
