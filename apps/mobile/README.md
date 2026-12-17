# QuickCart Mobile

Flutter customer app foundation for the existing QuickCart API.

## Run

From this directory:

```powershell
flutter pub get
flutter run --dart-define=API_BASE_URL=http://10.0.2.2:3000/api/v1
```

Use `http://localhost:3000/api/v1` for web/desktop or the host machine address for a physical device. The default Android emulator URL is `http://10.0.2.2:3000/api/v1`.

Implemented foundation:
- Customer login against `POST /api/v1/auth/login`
- Restaurant search/listing against `GET /api/v1/merchants`
- Merchant product list against `GET /api/v1/merchants/:merchantId/products`
- Add-to-cart foundation against `POST /api/v1/cart`
- Material 3 navigation structure for login, home, restaurant menu, and logout
