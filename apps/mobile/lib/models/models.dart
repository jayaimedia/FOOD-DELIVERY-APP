class Merchant {
  const Merchant({
    required this.id,
    required this.name,
    this.description,
    this.address,
    this.cuisineTypes = const [],
    this.rating,
    this.deliveryFee,
    this.estimatedPrepTime,
    this.isOpen = true,
  });

  final String id;
  final String name;
  final String? description;
  final String? address;
  final List<String> cuisineTypes;
  final double? rating;
  final double? deliveryFee;
  final int? estimatedPrepTime;
  final bool isOpen;

  factory Merchant.fromJson(Map<String, dynamic> json) => Merchant(
        id: json['id'] as String? ?? '',
        name: json['name'] as String? ?? 'Unnamed restaurant',
        description: json['description'] as String?,
        address: json['address'] as String?,
        cuisineTypes: (json['cuisineTypes'] as List<dynamic>? ?? const []).cast<String>(),
        rating: (json['rating'] as num?)?.toDouble(),
        deliveryFee: (json['deliveryFee'] as num?)?.toDouble(),
        estimatedPrepTime: (json['estimatedPrepTime'] as num?)?.toInt(),
        isOpen: json['isOpen'] as bool? ?? true,
      );
}

class Product {
  const Product({
    required this.id,
    required this.merchantId,
    required this.name,
    required this.price,
    this.description,
    this.imageUrl,
    this.isAvailable = true,
  });

  final String id;
  final String merchantId;
  final String name;
  final double price;
  final String? description;
  final String? imageUrl;
  final bool isAvailable;

  factory Product.fromJson(Map<String, dynamic> json, String merchantId) => Product(
        id: json['id'] as String? ?? '',
        merchantId: merchantId,
        name: json['name'] as String? ?? 'Product',
        price: (json['price'] as num?)?.toDouble() ?? 0,
        description: json['description'] as String?,
        imageUrl: json['imageUrl'] as String?,
        isAvailable: json['isAvailable'] as bool? ?? true,
      );
}

class CartItem {
  const CartItem({required this.id, required this.product, required this.quantity});
  final String id;
  final Product product;
  final int quantity;
}
