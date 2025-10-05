import { PrismaClient } from '@prisma/client';
import { hashPassword } from '../utils/auth';
import { logger } from '../config/logger';

const prisma = new PrismaClient();

async function seed() {
  try {
    logger.info('🌱 Starting database seed...');

    // Create stores
    const demoStore = await prisma.store.upsert({
      where: { id: 1 },
      update: {},
      create: {
        id: 1,
        name: 'Demo Store',
        address: '123 Demo Street, Demo City',
        phone: '+1-555-0123',
        email: 'demo@store.com',
        currency: 'USD',
      },
    });

    const rajeshStore = await prisma.store.upsert({
      where: { id: 2 },
      update: {},
      create: {
        id: 2,
        name: 'Rajesh General Store',
        address: '456 Market Road, Mumbai',
        phone: '+91-98765-43210',
        email: 'rajesh@store.com',
        currency: 'INR',
      },
    });

    const priyaStore = await prisma.store.upsert({
      where: { id: 3 },
      update: {},
      create: {
        id: 3,
        name: 'Health Plus Pharmacy',
        address: '789 Health Avenue, Delhi',
        phone: '+91-87654-32109',
        email: 'priya@pharmacy.com',
        currency: 'INR',
      },
    });

    logger.info('✅ Stores created');

    // Create users
    const users = [
      {
        id: 1,
        email: 'user@example.com',
        password: '1234',
        name: 'Demo User',
        role: 'owner' as const,
        storeId: 1,
      },
      {
        id: 2,
        email: 'rajesh@store.com',
        password: 'password123',
        name: 'Rajesh Kumar',
        role: 'owner' as const,
        storeId: 2,
      },
      {
        id: 3,
        email: 'priya@pharmacy.com',
        password: 'password123',
        name: 'Priya Sharma',
        role: 'manager' as const,
        storeId: 3,
      },
    ];

    for (const userData of users) {
      const hashedPassword = await hashPassword(userData.password);
      await prisma.user.upsert({
        where: { id: userData.id },
        update: {},
        create: {
          id: userData.id,
          email: userData.email,
          passwordHash: hashedPassword,
          name: userData.name,
          role: userData.role,
          storeId: userData.storeId,
        },
      });
    }

    logger.info('✅ Users created');

    // Create categories for each store
    const categories = [
      // Demo Store categories
      { id: 1, name: 'Electronics', description: 'Electronic devices and accessories', storeId: 1 },
      { id: 2, name: 'Clothing', description: 'Apparel and fashion items', storeId: 1 },
      { id: 3, name: 'Books', description: 'Books and educational materials', storeId: 1 },
      
      // Rajesh Store categories
      { id: 4, name: 'Dairy', description: 'Milk, cheese, yogurt and dairy products', storeId: 2 },
      { id: 5, name: 'Snacks', description: 'Chips, biscuits and snack items', storeId: 2 },
      { id: 6, name: 'Beverages', description: 'Soft drinks, juices and beverages', storeId: 2 },
      
      // Priya Pharmacy categories
      { id: 7, name: 'Medicines', description: 'Prescription and over-the-counter medicines', storeId: 3 },
      { id: 8, name: 'Health Care', description: 'Health and wellness products', storeId: 3 },
      { id: 9, name: 'Personal Care', description: 'Personal hygiene and care products', storeId: 3 },
    ];

    for (const category of categories) {
      await prisma.category.upsert({
        where: { id: category.id },
        update: {},
        create: category,
      });
    }

    logger.info('✅ Categories created');

    // Create suppliers for each store
    const suppliers = [
      // Demo Store suppliers
      { id: 1, name: 'Tech Distributors', contactPerson: 'John Smith', email: 'john@techdist.com', phone: '+1-555-0001', storeId: 1 },
      { id: 2, name: 'Fashion Wholesale', contactPerson: 'Jane Doe', email: 'jane@fashion.com', phone: '+1-555-0002', storeId: 1 },
      
      // Rajesh Store suppliers
      { id: 3, name: 'Amul', contactPerson: 'Amit Patel', email: 'amit@amul.com', phone: '+91-98765-00001', storeId: 2 },
      { id: 4, name: 'Parle Products', contactPerson: 'Suresh Shah', email: 'suresh@parle.com', phone: '+91-98765-00002', storeId: 2 },
      
      // Priya Pharmacy suppliers
      { id: 5, name: 'Cipla Pharmaceuticals', contactPerson: 'Dr. Ravi Kumar', email: 'ravi@cipla.com', phone: '+91-87654-00001', storeId: 3 },
      { id: 6, name: 'Johnson & Johnson', contactPerson: 'Sarah Johnson', email: 'sarah@jnj.com', phone: '+91-87654-00002', storeId: 3 },
    ];

    for (const supplier of suppliers) {
      await prisma.supplier.upsert({
        where: { id: supplier.id },
        update: {},
        create: supplier,
      });
    }

    logger.info('✅ Suppliers created');

    // Create products for each store
    const products = [
      // Demo Store products
      {
        id: 1,
        sku: 'LAPTOP001',
        name: 'Gaming Laptop',
        description: 'High-performance gaming laptop',
        categoryId: 1,
        currentStock: 15,
        maxStock: 20,
        minStock: 5,
        price: 1299.99,
        cost: 999.99,
        supplierId: 1,
        storeId: 1,
      },
      {
        id: 2,
        sku: 'SHIRT001',
        name: 'Cotton T-Shirt',
        description: 'Comfortable cotton t-shirt',
        categoryId: 2,
        currentStock: 50,
        maxStock: 100,
        minStock: 10,
        price: 19.99,
        cost: 12.99,
        supplierId: 2,
        storeId: 1,
      },
      
      // Rajesh Store products
      {
        id: 3,
        sku: 'MILK001',
        name: 'Amul Milk 1L',
        description: 'Fresh cow milk 1 liter',
        categoryId: 4,
        currentStock: 45,
        maxStock: 50,
        minStock: 10,
        price: 60.00,
        cost: 45.00,
        supplierId: 3,
        storeId: 2,
        expiryDate: new Date('2024-12-25'),
      },
      {
        id: 4,
        sku: 'BISCUIT001',
        name: 'Parle-G Biscuits',
        description: 'Classic glucose biscuits',
        categoryId: 5,
        currentStock: 25,
        maxStock: 100,
        minStock: 20,
        price: 25.00,
        cost: 18.00,
        supplierId: 4,
        storeId: 2,
      },
      {
        id: 5,
        sku: 'EGG001',
        name: 'Farm Fresh Eggs',
        description: 'Fresh chicken eggs (dozen)',
        categoryId: 4,
        currentStock: 0, // Out of stock for alert testing
        maxStock: 50,
        minStock: 10,
        price: 80.00,
        cost: 60.00,
        supplierId: 3,
        storeId: 2,
        expiryDate: new Date('2024-12-20'),
      },
      
      // Priya Pharmacy products
      {
        id: 6,
        sku: 'PARACETAMOL001',
        name: 'Paracetamol 500mg',
        description: 'Pain relief tablets',
        categoryId: 7,
        currentStock: 8, // Low stock for alert testing
        maxStock: 100,
        minStock: 10,
        price: 25.00,
        cost: 15.00,
        supplierId: 5,
        storeId: 3,
        expiryDate: new Date('2025-06-30'),
      },
      {
        id: 7,
        sku: 'HANDWASH001',
        name: 'Antibacterial Hand Wash',
        description: 'Gentle antibacterial hand wash',
        categoryId: 8,
        currentStock: 30,
        maxStock: 50,
        minStock: 5,
        price: 120.00,
        cost: 85.00,
        supplierId: 6,
        storeId: 3,
      },
    ];

    for (const product of products) {
      await prisma.product.upsert({
        where: { id: product.id },
        update: {},
        create: product,
      });
    }

    logger.info('✅ Products created');

    // Create some sample sales data
    const salesData = [
      // Demo Store sales
      { productId: 1, quantity: 2, unitPrice: 1299.99, storeId: 1, userId: 1 },
      { productId: 2, quantity: 5, unitPrice: 19.99, storeId: 1, userId: 1 },
      
      // Rajesh Store sales
      { productId: 3, quantity: 10, unitPrice: 60.00, storeId: 2, userId: 2 },
      { productId: 4, quantity: 15, unitPrice: 25.00, storeId: 2, userId: 2 },
      
      // Priya Pharmacy sales
      { productId: 6, quantity: 3, unitPrice: 25.00, storeId: 3, userId: 3 },
      { productId: 7, quantity: 2, unitPrice: 120.00, storeId: 3, userId: 3 },
    ];

    for (const sale of salesData) {
      const totalAmount = sale.quantity * sale.unitPrice;
      await prisma.sale.create({
        data: {
          ...sale,
          totalAmount,
          saleDate: new Date(Date.now() - Math.random() * 7 * 24 * 60 * 60 * 1000), // Random date within last 7 days
        },
      });
    }

    logger.info('✅ Sample sales data created');

    // Create some alerts
    const alerts = [
      {
        type: 'critical' as const,
        title: 'Out of Stock',
        message: 'Farm Fresh Eggs (EGG001) is out of stock',
        productId: 5,
        storeId: 2,
      },
      {
        type: 'warning' as const,
        title: 'Low Stock',
        message: 'Paracetamol 500mg (PARACETAMOL001) is running low. Current stock: 8',
        productId: 6,
        storeId: 3,
      },
      {
        type: 'info' as const,
        title: 'Restock Reminder',
        message: 'Consider restocking popular items for the weekend',
        storeId: 1,
      },
    ];

    for (const alert of alerts) {
      await prisma.alert.create({
        data: alert,
      });
    }

    logger.info('✅ Sample alerts created');

    logger.info('🎉 Database seeding completed successfully!');
    
    // Log summary
    const summary = {
      stores: await prisma.store.count(),
      users: await prisma.user.count(),
      categories: await prisma.category.count(),
      suppliers: await prisma.supplier.count(),
      products: await prisma.product.count(),
      sales: await prisma.sale.count(),
      alerts: await prisma.alert.count(),
    };
    
    logger.info('📊 Database summary:', summary);

  } catch (error) {
    logger.error('❌ Error seeding database:', error);
    throw error;
  } finally {
    await prisma.$disconnect();
  }
}

// Run the seed function
seed()
  .catch((error) => {
    logger.error('Seed failed:', error);
    process.exit(1);
  });