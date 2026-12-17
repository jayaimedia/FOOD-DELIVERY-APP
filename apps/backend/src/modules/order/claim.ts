import { fail } from '../../utils/httpError.js';

export const ACTIVE_DELIVERY = ['DRIVER_ASSIGNED', 'PICKED_UP', 'IN_TRANSIT'];

// Gives a waiting delivery to a rider. The write comes first: it holds the database
// write lock, so the job count that follows cannot be overtaken by a parallel claim.
export const claimJob = (prisma: any, orderId: string, driverId: string, changedBy: string) =>
  prisma.$transaction(async (tx: any) => {
    const claimed = await tx.order.updateMany({
      where: { id: orderId, status: 'READY_FOR_PICKUP', deliveryType: 'DELIVERY', driverId: null },
      data: { driverId, status: 'DRIVER_ASSIGNED' },
    });
    if (!claimed.count) throw fail(409, 'This job is no longer available');
    if (await tx.order.count({ where: { driverId, status: { in: ACTIVE_DELIVERY } } }) > 1) {
      throw fail(409, 'Finish your current delivery first');
    }
    await tx.orderStatusHistory.create({ data: { orderId, status: 'DRIVER_ASSIGNED', changedBy } });
  });
