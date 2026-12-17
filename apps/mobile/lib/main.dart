import 'package:flutter/material.dart';
import 'screens/home_screen.dart';
import 'screens/login_screen.dart';
import 'services/api_client.dart';

void main() => runApp(const QuickCartApp());

class QuickCartApp extends StatefulWidget {
  const QuickCartApp({super.key});
  @override State<QuickCartApp> createState() => _QuickCartAppState();
}

class _QuickCartAppState extends State<QuickCartApp> {
  final api = ApiClient();
  bool authenticated = false;
  @override Widget build(BuildContext context) => MaterialApp(
    title: 'QuickCart', debugShowCheckedModeBanner: false,
    theme: ThemeData(colorScheme: ColorScheme.fromSeed(seedColor: Colors.deepOrange), useMaterial3: true, inputDecorationTheme: const InputDecorationTheme(border: OutlineInputBorder())),
    home: authenticated ? HomeScreen(api: api, onLogout: () => setState(() { api.accessToken = null; authenticated = false; })) : LoginScreen(api: api, onLoggedIn: () => setState(() => authenticated = true)),
  );
}
