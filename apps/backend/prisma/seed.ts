import { PrismaClient } from '@prisma/client';
import bcrypt from 'bcryptjs';

const prisma = new PrismaClient();

async function main() {
  console.log('🌱 Starting database seed...');

  // Create admin user
  const adminPassword = await bcrypt.hash('admin123', 12);
  const admin = await prisma.user.upsert({
    where: { email: 'admin@quickcart.local' },
    update: {},
    create: {
      email: 'admin@quickcart.local',
      phone: '+919876543210',
      passwordHash: adminPassword,
      firstName: 'Admin',
      lastName: 'User',
      role: 'ADMIN',
      status: 'ACTIVE',
      emailVerified: true,
      phoneVerified: true,
    },
  });
  console.log('✅ Admin user created:', admin.email);

  // Create test customer
  const customerPassword = await bcrypt.hash('customer123', 12);
  const customer = await prisma.user.upsert({
    where: { email: 'customer@quickcart.local' },
    update: {},
    create: {
      email: 'customer@quickcart.local',
      phone: '+919876543211',
      passwordHash: customerPassword,
      firstName: 'Test',
      lastName: 'Customer',
      role: 'CUSTOMER',
      status: 'ACTIVE',
      emailVerified: true,
      phoneVerified: true,
    },
  });
  console.log('✅ Customer user created:', customer.email);

  // Create cart for customer
  await prisma.cart.upsert({
    where: { userId: customer.id },
    update: {},
    create: { userId: customer.id },
  });

  // Create loyalty account for customer
  await prisma.loyaltyAccount.upsert({
    where: { userId: customer.id },
    update: {},
    create: { userId: customer.id, points: 100, tier: 'SILVER' },
  });

  // Create test driver
  const driverPassword = await bcrypt.hash('driver123', 12);
  const driver = await prisma.user.upsert({
    where: { email: 'driver@quickcart.local' },
    update: {},
    create: {
      email: 'driver@quickcart.local',
      phone: '+919876543212',
      passwordHash: driverPassword,
      firstName: 'Test',
      lastName: 'Driver',
      role: 'DRIVER',
      status: 'ACTIVE',
      emailVerified: true,
      phoneVerified: true,
    },
  });
  console.log('✅ Driver user created:', driver.email);

  await prisma.driverProfile.upsert({
    where: { userId: driver.id },
    update: {},
    create: {
      userId: driver.id,
      licenseNumber: 'DL1234567890',
      vehicleType: 'BIKE',
      vehicleNumber: 'TS09AB1234',
      vehicleModel: 'Honda Activa',
      isOnline: false,
      isAvailable: false,
    },
  });

  // Create test merchant
  const merchantPassword = await bcrypt.hash('merchant123', 12);
  const merchantUser = await prisma.user.upsert({
    where: { email: 'merchant@quickcart.local' },
    update: {},
    create: {
      email: 'merchant@quickcart.local',
      phone: '+919876543213',
      passwordHash: merchantPassword,
      firstName: 'Test',
      lastName: 'Merchant',
      role: 'MERCHANT',
      status: 'ACTIVE',
      emailVerified: true,
      phoneVerified: true,
    },
  });
  console.log('✅ Merchant user created:', merchantUser.email);

  // Create merchant profile
  const merchant = await prisma.merchant.upsert({
    where: { userId: merchantUser.id },
    update: {},
    create: {
      userId: merchantUser.id,
      name: 'Tasty Bites',
      description: 'Delicious Indian and Chinese cuisine',
      phone: '+919876543213',
      email: 'merchant@quickcart.local',
      address: '123 Food Street, Hyderabad, Telangana 500001',
      latitude: 17.3850,
      longitude: 78.4867,
      cuisineTypes: JSON.stringify(['Indian', 'Chinese', 'North Indian']),
      deliveryRadius: 8,
      minOrderAmount: 100,
      deliveryFee: 30,
      estimatedPrepTime: 30,
      opensAt: '10:00',
      closesAt: '23:00',
      isOpen: true,
      isActive: true,
      schedules: {
        create: [
          { dayOfWeek: 0, opensAt: '10:00', closesAt: '23:00' }, // Sunday
          { dayOfWeek: 1, opensAt: '10:00', closesAt: '23:00' }, // Monday
          { dayOfWeek: 2, opensAt: '10:00', closesAt: '23:00' }, // Tuesday
          { dayOfWeek: 3, opensAt: '10:00', closesAt: '23:00' }, // Wednesday
          { dayOfWeek: 4, opensAt: '10:00', closesAt: '23:00' }, // Thursday
          { dayOfWeek: 5, opensAt: '10:00', closesAt: '23:00' }, // Friday
          { dayOfWeek: 6, opensAt: '10:00', closesAt: '23:00' }, // Saturday
        ],
      },
    },
    include: { schedules: true },
  });
  console.log('✅ Merchant created:', merchant.name);

  // Create categories
  const categories = await Promise.all([
    prisma.category.upsert({
      where: { id: 'cat-starters' },
      update: {},
      create: { id: 'cat-starters', merchantId: merchant.id, name: 'Starters', displayOrder: 1, isActive: true },
    }),
    prisma.category.upsert({
      where: { id: 'cat-main-course' },
      update: {},
      create: { id: 'cat-main-course', merchantId: merchant.id, name: 'Main Course', displayOrder: 2, isActive: true },
    }),
    prisma.category.upsert({
      where: { id: 'cat-breads' },
      update: {},
      create: { id: 'cat-breads', merchantId: merchant.id, name: 'Breads & Rice', displayOrder: 3, isActive: true },
    }),
    prisma.category.upsert({
      where: { id: 'cat-beverages' },
      update: {},
      create: { id: 'cat-beverages', merchantId: merchant.id, name: 'Beverages', displayOrder: 4, isActive: true },
    }),
    prisma.category.upsert({
      where: { id: 'cat-desserts' },
      update: {},
      create: { id: 'cat-desserts', merchantId: merchant.id, name: 'Desserts', displayOrder: 5, isActive: true },
    }),
  ]);
  console.log('✅ Categories created');

  const [starters, mainCourse, breads, beverages, desserts] = categories;

  // Create products
  const products = [
    // Starters
    { categoryId: starters.id, name: 'Chicken 65', description: 'Spicy fried chicken with curry leaves', price: 180, originalPrice: 220, isSpicy: true, prepTime: 15, calories: 320, allergens: JSON.stringify(['chicken']) },
    { categoryId: starters.id, name: 'Paneer 65', description: 'Spicy fried paneer with curry leaves', price: 160, isVegetarian: true, prepTime: 15, calories: 280, allergens: JSON.stringify(['dairy']) },
    { categoryId: starters.id, name: 'Chilli Chicken', description: 'Indo-Chinese style chilli chicken', price: 200, originalPrice: 240, isSpicy: true, prepTime: 20, calories: 350, allergens: JSON.stringify(['chicken', 'soy']) },
    { categoryId: starters.id, name: 'Veg Manchurian', description: 'Crispy vegetable balls in manchurian sauce', price: 150, isVegetarian: true, isVegan: true, prepTime: 20, calories: 250, allergens: JSON.stringify(['soy', 'gluten']) },

    // Main Course
    { categoryId: mainCourse.id, name: 'Butter Chicken', description: 'Creamy tomato-based chicken curry', price: 280, prepTime: 25, calories: 450, allergens: JSON.stringify(['chicken', 'dairy', 'nuts']) },
    { categoryId: mainCourse.id, name: 'Chicken Biryani', description: 'Fragrant basmati rice with chicken', price: 250, originalPrice: 300, prepTime: 30, calories: 550, allergens: JSON.stringify(['chicken']) },
    { categoryId: mainCourse.id, name: 'Paneer Butter Masala', description: 'Creamy paneer in tomato gravy', price: 240, isVegetarian: true, prepTime: 20, calories: 400, allergens: JSON.stringify(['dairy', 'nuts']) },
    { categoryId: mainCourse.id, name: 'Veg Biryani', description: 'Mixed vegetable biryani', price: 200, isVegetarian: true, isVegan: true, prepTime: 25, calories: 450, allergens: JSON.stringify([]) },
    { categoryId: mainCourse.id, name: 'Mutton Rogan Josh', description: 'Kashmiri style mutton curry', price: 350, prepTime: 40, calories: 500, allergens: JSON.stringify(['mutton']) },

    // Breads & Rice
    { categoryId: breads.id, name: 'Butter Naan', description: 'Soft naan with butter', price: 40, isVegetarian: true, prepTime: 5, calories: 150, allergens: JSON.stringify(['gluten', 'dairy']) },
    { categoryId: breads.id, name: 'Garlic Naan', description: 'Naan topped with garlic', price: 50, isVegetarian: true, isVegan: true, prepTime: 5, calories: 160, allergens: JSON.stringify(['gluten']) },
    { categoryId: breads.id, name: 'Tandoori Roti', description: 'Whole wheat bread from tandoor', price: 30, isVegetarian: true, isVegan: true, prepTime: 5, calories: 120, allergens: JSON.stringify(['gluten']) },
    { categoryId: breads.id, name: 'Jeera Rice', description: 'Cumin flavored basmati rice', price: 80, isVegetarian: true, isVegan: true, prepTime: 10, calories: 200, allergens: JSON.stringify([]) },

    // Beverages
    { categoryId: beverages.id, name: 'Masala Chai', description: 'Spiced Indian tea', price: 30, isVegetarian: true, prepTime: 5, calories: 80, allergens: JSON.stringify(['dairy']) },
    { categoryId: beverages.id, name: 'Cold Coffee', description: 'Chilled coffee with ice cream', price: 120, isVegetarian: true, prepTime: 5, calories: 250, allergens: JSON.stringify(['dairy']) },
    { categoryId: beverages.id, name: 'Mango Lassi', description: 'Sweet mango yogurt drink', price: 100, isVegetarian: true, prepTime: 5, calories: 180, allergens: JSON.stringify(['dairy']) },
    { categoryId: beverages.id, name: 'Fresh Lime Soda', description: 'Refreshing lime soda', price: 60, isVegetarian: true, isVegan: true, prepTime: 3, calories: 50, allergens: JSON.stringify([]) },

    // Desserts
    { categoryId: desserts.id, name: 'Gulab Jamun', description: 'Soft milk solids in sugar syrup', price: 80, isVegetarian: true, prepTime: 5, calories: 300, allergens: JSON.stringify(['dairy', 'gluten']) },
    { categoryId: desserts.id, name: 'Rasmalai', description: 'Cottage cheese dumplings in flavored milk', price: 100, isVegetarian: true, prepTime: 5, calories: 250, allergens: JSON.stringify(['dairy', 'nuts']) },
    { categoryId: desserts.id, name: 'Ice Cream (2 scoops)', description: 'Vanilla/Chocolate/Strawberry', price: 90, isVegetarian: true, prepTime: 3, calories: 280, allergens: JSON.stringify(['dairy']) },
  ];

  for (const product of products) {
    await prisma.product.upsert({
      where: { id: `prod-${product.name.toLowerCase().replace(/\s+/g, '-')}` },
      update: {},
      create: {
        id: `prod-${product.name.toLowerCase().replace(/\s+/g, '-')}`,
        merchantId: merchant.id,
        ...product,
        isAvailable: true,
        displayOrder: products.indexOf(product),
      },
    });
  }
  console.log('✅ Products created');

  // Create sample addresses for customer
  await prisma.address.upsert({
    where: { id: 'addr-home' },
    update: {},
    create: {
      id: 'addr-home',
      userId: customer.id,
      type: 'HOME',
      label: 'Home',
      street: '456 Residential Area',
      city: 'Hyderabad',
      state: 'Telangana',
      postalCode: '500002',
      country: 'India',
      latitude: 17.4065,
      longitude: 78.4772,
      isDefault: true,
    },
  });

  await prisma.address.upsert({
    where: { id: 'addr-work' },
    update: {},
    create: {
      id: 'addr-work',
      userId: customer.id,
      type: 'WORK',
      label: 'Office',
      street: '789 Tech Park',
      city: 'Hyderabad',
      state: 'Telangana',
      postalCode: '500081',
      country: 'India',
      latitude: 17.4435,
      longitude: 78.3772,
      isDefault: false,
    },
  });
  console.log('✅ Addresses created');

  console.log('🎉 Database seed completed!');
}

main()
  .catch((e) => {
    console.error('❌ Seed failed:', e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });