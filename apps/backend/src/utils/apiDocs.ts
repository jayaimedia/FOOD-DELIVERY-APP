// Swagger content. Request fields come from the same Zod schemas the server validates with.
import { z } from 'zod';

const PUBLIC = [/^\/health$/, /^\/ready$/, /^\/api\/v1\/config$/, /^\/api\/v1\/merchants/, /^\/api\/v1\/auth\/(register|login|refresh|forgot-password|reset-password)$/];

const SUMMARY: Record<string, string> = {
  'post /auth/register': 'Sign up as customer, partner or rider',
  'post /auth/login': 'Sign in and get tokens',
  'post /auth/refresh': 'Exchange a refresh token for new tokens',
  'post /auth/logout': 'Sign out this device',
  'post /auth/logout-all': 'Sign out all devices',
  'post /auth/verify-email': 'Verify a new account with its 6-digit code',
  'post /auth/resend-verification': 'Request a new code',
  'post /auth/forgot-password': 'Request a password reset code (no delivery yet)',
  'post /auth/reset-password': 'Set a new password with the code',
  'get /auth/me': 'My profile',
  'patch /auth/me': 'Update my profile',
  'get /merchants': 'Search stores',
  'get /merchants/nearby': 'Stores near a location',
  'get /merchants/{merchantId}/products': 'A store’s items',
  'post /merchant': 'Partner: create my store (waits for admin approval)',
  'get /merchant/me': 'Partner: my store',
  'patch /merchant/me/toggle-status': 'Partner: open or close the store',
  'post /merchant/me/products': 'Partner: add an item',
  'get /merchant/me/products': 'Partner: my items',
  'get /cart': 'Customer: view cart',
  'post /cart': 'Customer: add to cart',
  'patch /cart/{itemId}': 'Customer: change quantity (0 removes)',
  'delete /cart/{itemId}': 'Customer: remove an item',
  'delete /cart': 'Customer: empty the cart',
  'get /addresses': 'Customer: my addresses',
  'post /addresses': 'Customer: add an address',
  'post /orders': 'Customer: place an order',
  'get /orders': 'Orders visible to my role',
  'get /orders/{id}': 'Order details',
  'patch /orders/{id}/status': 'Move an order to its next status',
  'post /orders/{id}/cancel': 'Cancel an order',
  'get /orders/{id}/track': 'Track an order',
  'get /rider/me': 'Rider: approval and online state',
  'patch /rider/online': 'Rider: go online or offline',
  'get /rider/jobs': 'Rider: open delivery jobs',
  'post /rider/jobs/{id}/accept': 'Rider: accept a job',
  'get /rider/orders': 'Rider: my active delivery',
  'get /admin/overview': 'Admin: totals',
  'get /admin/users': 'Admin: list people',
  'patch /admin/users/{id}/status': 'Admin: activate or suspend',
  'get /admin/merchants': 'Admin: list stores',
  'patch /admin/merchants/{id}': 'Admin: approve or suspend a store',
  'post /admin/riders': 'Admin: approve a rider',
  'get /config': 'App name, logo, colours and animation settings',
  'put /admin/config': 'Admin: change app appearance',
  'post /verify-phone': 'Verify my phone number with a code',
  'post /auth/send-otp': 'Send a one-time code',
  'post /auth/change-password': 'Change my password',
  'get /merchants/cuisines': 'List cuisine types',
  'get /merchants/{id}': 'Store details',
  'get /merchants/{merchantId}/products/{productId}': 'One item',
  'get /merchants/{merchantId}/categories': 'A store’s menu categories',
  'patch /merchant/me': 'Partner: update my store',
  'get /merchant/me/stats': 'Partner: store totals',
  'post /merchant/me/categories': 'Partner: add a category',
  'get /merchant/me/categories': 'Partner: my categories',
  'patch /merchant/me/categories/{categoryId}': 'Partner: update a category',
  'delete /merchant/me/categories/{categoryId}': 'Partner: hide a category',
  'get /merchant/me/products/{productId}': 'Partner: one item',
  'patch /merchant/me/products/{productId}': 'Partner: update price, stock or details',
  'delete /merchant/me/products/{productId}': 'Partner: remove an item from sale',
  'patch /merchant/me/products/{productId}/toggle-availability': 'Partner: mark available or unavailable',
  'get /cart/validate': 'Customer: check the cart before checkout',
  'post /orders/{id}/assign-driver': 'Partner or admin: assign a rider',
  'post /orders/{id}/driver-location': 'Rider: send current location',
  'post /orders/{id}/rate': 'Customer: rate a delivered order',
  'get /orders/stats/overview': 'Order totals for my role',
  'get /health': 'Is the server running',
  'get /ready': 'Is the database reachable',
};

// `io: 'input'` describes what a caller sends, so fields with defaults stay optional.
const json = (schema: any) => {
  const { $schema, ...out } = z.toJSONSchema(schema, { target: 'openapi-3.0', io: 'input', unrepresentable: 'any' }) as any;
  return out;
};

export function documentRoute({ schema, url, route }: { schema: any; url: string; route: any }) {
  const path = url.replace(/^\/api\/v1/, '').replace(/:(\w+)/g, '{$1}').replace(/(.)\/$/, '$1');
  const method = String([route.method].flat()[0]).toLowerCase();
  const shape = route.config?.zod?.shape;
  const out: any = { ...schema, tags: [path.split('/')[1] || 'system'] };
  if (SUMMARY[`${method} ${path}`]) out.summary = SUMMARY[`${method} ${path}`];
  if (PUBLIC.some(p => p.test(url))) out.security = [];
  if (shape?.body && method !== 'get') out.body = json(shape.body);
  if (shape?.params) out.params = json(shape.params);
  if (shape?.query) out.querystring = json(shape.query);
  return { schema: out, url };
}
