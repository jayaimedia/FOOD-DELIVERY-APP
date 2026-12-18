// What a code takes off an order. Cancelled orders give their use back.
const refuse = (message: string) => Object.assign(new Error(message), { statusCode: 400 });

export const normalise = (code: string) => code.trim().toUpperCase();

/** `db` is the Prisma client, or the transaction that is placing the order so limits cannot be passed twice. */
export async function discountFor(db: any, code: string, userId: string, subtotal: number): Promise<number> {
  const coupon = await db.coupon.findUnique({ where: { code: normalise(code) } });
  if (!coupon || !coupon.isActive || (coupon.expiresAt && coupon.expiresAt < new Date())) throw refuse('This code is not valid');
  if (subtotal < coupon.minSubtotal) throw refuse(`This code needs items worth ₹${coupon.minSubtotal} or more`);
  const used = { couponCode: coupon.code, status: { not: 'CANCELLED' } };
  if (await db.order.count({ where: { ...used, customerId: userId } })) throw refuse('You have already used this code');
  if (coupon.totalUses && await db.order.count({ where: used }) >= coupon.totalUses) throw refuse('This code has been used up');
  const off = coupon.percent ? Math.min(subtotal * coupon.value / 100, coupon.maxDiscount ?? Infinity) : coupon.value;
  return Math.round(Math.min(off, subtotal) * 100) / 100;
}

/** The saved banner photos an offer can show (files in apps/web/public/photos/banners). */
export const OFFER_PHOTOS = ['offer-fruit', 'offer-vegetables', 'offer-thali', 'offer-snacks', 'banner-coast', 'banner-fresh-fish'] as const;
