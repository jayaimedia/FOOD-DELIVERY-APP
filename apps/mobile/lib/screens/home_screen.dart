import 'package:flutter/material.dart';
import '../models/models.dart';
import '../services/api_client.dart';

class HomeScreen extends StatefulWidget {
  const HomeScreen({super.key, required this.api, required this.onLogout});
  final ApiClient api;
  final VoidCallback onLogout;
  @override State<HomeScreen> createState() => _HomeScreenState();
}

class _HomeScreenState extends State<HomeScreen> {
  final search = TextEditingController();
  late Future<List<Merchant>> future;

  @override void initState() { super.initState(); future = widget.api.merchants(); }
  void reload() => setState(() => future = widget.api.merchants(search: search.text));

  @override
  Widget build(BuildContext context) => Scaffold(
    appBar: AppBar(title: const Text('QuickCart'), actions: [IconButton(onPressed: widget.onLogout, icon: const Icon(Icons.logout))]),
    body: RefreshIndicator(onRefresh: () async => reload(), child: ListView(padding: const EdgeInsets.all(16), children: [
      Text('What are you craving?', style: Theme.of(context).textTheme.headlineSmall),
      const SizedBox(height: 12),
      TextField(controller: search, onSubmitted: (_) => reload(), decoration: InputDecoration(hintText: 'Search restaurants', prefixIcon: const Icon(Icons.search), suffixIcon: IconButton(onPressed: reload, icon: const Icon(Icons.arrow_forward)))),
      const SizedBox(height: 24),
      Text('Restaurants near you', style: Theme.of(context).textTheme.titleLarge),
      const SizedBox(height: 8),
      FutureBuilder<List<Merchant>>(future: future, builder: (context, snapshot) {
        if (snapshot.connectionState == ConnectionState.waiting) return const Center(child: Padding(padding: EdgeInsets.all(40), child: CircularProgressIndicator()));
        if (snapshot.hasError) return _ErrorState(message: snapshot.error.toString(), onRetry: reload);
        final merchants = snapshot.data ?? [];
        if (merchants.isEmpty) return const Padding(padding: EdgeInsets.all(32), child: Center(child: Text('No restaurants found.')));
        return Column(children: merchants.map((merchant) => _MerchantCard(merchant: merchant, onTap: () => Navigator.push(context, MaterialPageRoute(builder: (_) => MerchantScreen(api: widget.api, merchant: merchant)))).toList());
      }),
    ])),
  );
}

class _MerchantCard extends StatelessWidget {
  const _MerchantCard({required this.merchant, required this.onTap});
  final Merchant merchant; final VoidCallback onTap;
  @override Widget build(BuildContext context) => Card(child: InkWell(onTap: onTap, borderRadius: BorderRadius.circular(12), child: Padding(padding: const EdgeInsets.all(16), child: Row(children: [
    CircleAvatar(radius: 28, backgroundColor: Colors.deepOrange.shade50, child: const Icon(Icons.restaurant, color: Colors.deepOrange)),
    const SizedBox(width: 14), Expanded(child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [Text(merchant.name, style: const TextStyle(fontWeight: FontWeight.bold, fontSize: 17)), if (merchant.cuisineTypes.isNotEmpty) Text(merchant.cuisineTypes.join(' • ')), Text('${merchant.estimatedPrepTime ?? 30} min  •  ${merchant.isOpen ? 'Open' : 'Closed'}', style: TextStyle(color: merchant.isOpen ? Colors.green : Colors.grey))])),
    const Icon(Icons.chevron_right),
  ])));
}

class _ErrorState extends StatelessWidget {
  const _ErrorState({required this.message, required this.onRetry});
  final String message; final VoidCallback onRetry;
  @override Widget build(BuildContext context) => Column(children: [Text(message), TextButton(onPressed: onRetry, child: const Text('Try again'))]);
}

class MerchantScreen extends StatefulWidget {
  const MerchantScreen({super.key, required this.api, required this.merchant});
  final ApiClient api; final Merchant merchant;
  @override State<MerchantScreen> createState() => _MerchantScreenState();
}

class _MerchantScreenState extends State<MerchantScreen> {
  late Future<List<Product>> future;
  final Map<String, int> quantities = {};
  @override void initState() { super.initState(); future = widget.api.products(widget.merchant.id); }
  Future<void> add(Product product) async {
    final next = (quantities[product.id] ?? 0) + 1;
    setState(() => quantities[product.id] = next);
    try { await widget.api.addToCart(product.id, 1); if (mounted) ScaffoldMessenger.of(context).showSnackBar(SnackBar(content: Text('${product.name} added to cart'))); }
    catch (e) { if (mounted) { setState(() => quantities[product.id] = next - 1); ScaffoldMessenger.of(context).showSnackBar(SnackBar(content: Text(e.toString()))); } }
  }
  @override Widget build(BuildContext context) => Scaffold(appBar: AppBar(title: Text(widget.merchant.name)), body: FutureBuilder<List<Product>>(future: future, builder: (context, snapshot) {
    if (snapshot.connectionState == ConnectionState.waiting) return const Center(child: CircularProgressIndicator());
    if (snapshot.hasError) return Center(child: Text(snapshot.error.toString()));
    final products = snapshot.data ?? [];
    return ListView(padding: const EdgeInsets.all(16), children: products.map((product) => Card(child: ListTile(title: Text(product.name), subtitle: Text(product.description ?? ''), trailing: Row(mainAxisSize: MainAxisSize.min, children: [Text('\$${product.price.toStringAsFixed(2)}'), IconButton(onPressed: product.isAvailable ? () => add(product) : null, icon: const Icon(Icons.add_circle))])))).toList();
  }));
}
