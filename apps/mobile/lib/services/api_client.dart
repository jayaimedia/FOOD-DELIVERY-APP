import 'dart:convert';
import 'dart:io';
import '../models/models.dart';

class ApiException implements Exception {
  const ApiException(this.message, [this.statusCode]);
  final String message;
  final int? statusCode;
  @override
  String toString() => message;
}

class ApiClient {
  ApiClient({String? baseUrl}) : baseUrl = baseUrl ?? defaultBaseUrl;

  static const defaultBaseUrl = String.fromEnvironment(
    'API_BASE_URL',
    defaultValue: 'http://10.0.2.2:3000/api/v1',
  );
  final String baseUrl;
  String? accessToken;

  Future<dynamic> _request(String method, String path, {Map<String, dynamic>? body, Map<String, String>? query}) async {
    final uri = Uri.parse('$baseUrl$path').replace(queryParameters: query);
    final request = await HttpClient().openUrl(method, uri);
    request.headers.set('accept', 'application/json');
    request.headers.set('content-type', 'application/json');
    if (accessToken != null) request.headers.set('authorization', 'Bearer $accessToken');
    if (body != null) request.write(jsonEncode(body));
    final response = await request.close();
    final text = await response.transform(utf8.decoder).join();
    final data = text.isEmpty ? null : jsonDecode(text);
    if (response.statusCode < 200 || response.statusCode >= 300) {
      throw ApiException(data is Map ? (data['message'] as String? ?? 'Request failed') : 'Request failed', response.statusCode);
    }
    return data;
  }

  Future<Map<String, dynamic>> login(String email, String password) async {
    final data = await _request('POST', '/auth/login', body: {'email': email, 'password': password, 'rememberMe': true});
    accessToken = data['accessToken'] as String?;
    return (data as Map).cast<String, dynamic>();
  }

  Future<List<Merchant>> merchants({String? search}) async {
    final data = await _request('GET', '/merchants', query: {'limit': '20', if (search != null && search.isNotEmpty) 'search': search});
    final rows = data is Map ? data['merchants'] ?? data['data'] ?? [] : data;
    return (rows as List).map((item) => Merchant.fromJson((item as Map).cast<String, dynamic>())).toList();
  }

  Future<List<Product>> products(String merchantId) async {
    final data = await _request('GET', '/merchants/$merchantId/products', query: {'limit': '50'});
    final rows = data is Map ? data['products'] ?? data['data'] ?? [] : data;
    return (rows as List).map((item) => Product.fromJson((item as Map).cast<String, dynamic>(), merchantId)).toList();
  }

  Future<dynamic> getCart() => _request('GET', '/cart');

  Future<dynamic> addToCart(String productId, int quantity) => _request('POST', '/cart', body: {'productId': productId, 'quantity': quantity});
}
