import { PrismaClient } from '@prisma/client';
import { hashSync } from 'bcrypt';
import { OrderState } from '../src/enums/status';

const prisma = new PrismaClient();
// 处理类型生成滞后导致的模型委托属性报错
const db = prisma as any;

async function main() {
  console.log('开始添加模拟数据...');
  
  // 创建管理员用户
  console.log('添加用户数据...');
  await db.user.upsert({
    where: { username: 'admin' },
    update: {},
    create: {
      username: 'admin',
      passwordHash: hashSync('admin123', 10),
      roles: ['admin'] as any,
    },
  });

  // 创建操作员用户
  await db.user.upsert({
    where: { username: 'operator' },
    update: {},
    create: {
      username: 'operator',
      passwordHash: hashSync('op123456', 10),
      roles: ['operator'] as any,
    },
  });
  
  // 创建产品类别
  console.log('添加产品类别...');
  const categories = [
    { name: '床上用品', description: '各类床上用品' },
    { name: '毛巾浴巾', description: '毛巾、浴巾等浴室用品' },
    { name: '家居装饰', description: '家居装饰类产品' }
  ];
  
  for (const category of categories) {
    await db.category.upsert({
      where: { name: category.name },
      update: {},
      create: category
    });
  }
  
  // 创建产品和SKU数据
  console.log('添加产品和SKU数据...');
  const products = [
    {
      name: '云柔棉四件套',
      description: '亲肤透气·四季适用',
      mainImage: 'https://example.com/product1.jpg',
      status: 'active',
      categories: ['床上用品'],
      skus: [
        { sku: 'YRM-001', color: '白色', size: '1.8m', price: 29900, compareAtPrice: 20000, stock: 100 },
        { sku: 'YRM-002', color: '灰色', size: '1.8m', price: 29900, compareAtPrice: 20000, stock: 80 },
        { sku: 'YRM-003', color: '蓝色', size: '2.0m', price: 32900, compareAtPrice: 22000, stock: 60 }
      ]
    },
    {
      name: '埃及棉毛巾三件套',
      description: '吸水速干·柔软舒适',
      mainImage: 'https://example.com/product2.jpg',
      status: 'active',
      categories: ['毛巾浴巾'],
      skus: [
        { sku: 'AJM-001', color: '白色', size: '标准', price: 19900, compareAtPrice: 10000, stock: 200 },
        { sku: 'AJM-002', color: '米色', size: '标准', price: 19900, compareAtPrice: 10000, stock: 150 }
      ]
    },
    {
      name: '北欧风格抱枕',
      description: '简约设计·舒适填充',
      mainImage: 'https://example.com/product3.jpg',
      status: 'active',
      categories: ['家居装饰'],
      skus: [
        { sku: 'BEZ-001', color: '灰色', size: '45x45cm', price: 8900, compareAtPrice: 5000, stock: 120 },
        { sku: 'BEZ-002', color: '蓝色', size: '45x45cm', price: 8900, compareAtPrice: 5000, stock: 100 },
        { sku: 'BEZ-003', color: '粉色', size: '45x45cm', price: 8900, compareAtPrice: 5000, stock: 80 }
      ]
    },
    {
      name: '真丝枕套',
      description: '光滑柔软·呵护肌肤',
      mainImage: 'https://example.com/product4.jpg',
      status: 'active',
      categories: ['床上用品'],
      skus: [
        { sku: 'ZSZ-001', color: '白色', size: '48x74cm', price: 15900, compareAtPrice: 10000, stock: 50 },
        { sku: 'ZSZ-002', color: '香槟色', size: '48x74cm', price: 15900, compareAtPrice: 10000, stock: 40 }
      ]
    },
    {
      name: '珊瑚绒毯',
      description: '保暖舒适·柔软亲肤',
      mainImage: 'https://example.com/product5.jpg',
      status: 'active',
      categories: ['床上用品'],
      skus: [
        { sku: 'SHR-001', color: '灰色', size: '150x200cm', price: 12900, compareAtPrice: 8000, stock: 70 },
        { sku: 'SHR-002', color: '粉色', size: '150x200cm', price: 12900, compareAtPrice: 8000, stock: 60 },
        { sku: 'SHR-003', color: '蓝色', size: '180x220cm', price: 15900, compareAtPrice: 10000, stock: 50 }
      ]
    }
  ];
  
  for (const productData of products) {
    // 创建产品
    const product = await db.product.upsert({
      where: { name: productData.name },
      update: {
        description: productData.description,
        mainImage: productData.mainImage,
        status: productData.status
      },
      create: {
        name: productData.name,
        description: productData.description,
        mainImage: productData.mainImage,
        status: productData.status,
        categories: {
          connect: await Promise.all(
            productData.categories.map(async (categoryName) => {
              const category = await db.category.findUnique({ where: { name: categoryName } });
              return { id: category.id };
            })
          )
        }
      }
    });
    
    // 创建SKU
    for (const skuData of productData.skus) {
      await db.productSku.upsert({
        where: { sku: skuData.sku },
        update: {
          color: skuData.color,
          size: skuData.size,
          price: skuData.price,
          compareAtPrice: skuData.compareAtPrice,
          stock: skuData.stock
        },
        create: {
          sku: skuData.sku,
          color: skuData.color,
          size: skuData.size,
          price: skuData.price,
          compareAtPrice: skuData.compareAtPrice,
          stock: skuData.stock,
          productId: product.id
        }
      });
    }
  }
  
  // 创建客户数据
  console.log('添加客户数据...');
  const customers = [
    { name: '张三', phone: '13800138001', email: 'zhangsan@example.com' },
    { name: '李四', phone: '13800138002', email: 'lisi@example.com' },
    { name: '王五', phone: '13800138003', email: 'wangwu@example.com' },
    { name: '赵六', phone: '13800138004', email: 'zhaoliu@example.com' },
    { name: '钱七', phone: '13800138005', email: 'qianqi@example.com' },
    { name: '孙八', phone: '13800138006', email: 'sunba@example.com' },
    { name: '周九', phone: '13800138007', email: 'zhoujiu@example.com' },
    { name: '吴十', phone: '13800138008', email: 'wushi@example.com' }
  ];
  
  const customerMap = new Map();
  for (const customer of customers) {
    const createdCustomer = await db.customer.upsert({
      where: { phone: customer.phone },
      update: {},
      create: customer
    });
    customerMap.set(customer.name, createdCustomer.id);
  }
  
  // 创建订单数据（模拟过去30天的数据）
  console.log('添加订单数据...');
  const orderData = [
    {
      customerId: customerMap.get('张三'),
      createdAt: new Date(Date.now() - 1 * 24 * 60 * 60 * 1000), // 1天前
      items: [
        { sku: 'YRM-001', qty: 1, unitPrice: 29900 },
        { sku: 'ZSZ-001', qty: 2, unitPrice: 15900 }
      ],
      state: OrderState.COMPLETED
    },
    {
      customerId: customerMap.get('李四'),
      createdAt: new Date(Date.now() - 3 * 24 * 60 * 60 * 1000), // 3天前
      items: [
        { sku: 'AJM-001', qty: 2, unitPrice: 19900 },
        { sku: 'BEZ-001', qty: 1, unitPrice: 8900 }
      ],
      state: OrderState.COMPLETED
    },
    {
      customerId: customerMap.get('王五'),
      createdAt: new Date(Date.now() - 5 * 24 * 60 * 60 * 1000), // 5天前
      items: [
        { sku: 'YRM-003', qty: 1, unitPrice: 32900 },
        { sku: 'SHR-003', qty: 1, unitPrice: 15900 }
      ],
      state: OrderState.COMPLETED
    },
    {
      customerId: customerMap.get('赵六'),
      createdAt: new Date(Date.now() - 7 * 24 * 60 * 60 * 1000), // 7天前
      items: [
        { sku: 'BEZ-002', qty: 3, unitPrice: 8900 },
        { sku: 'BEZ-003', qty: 2, unitPrice: 8900 }
      ],
      state: OrderState.COMPLETED
    },
    {
      customerId: customerMap.get('钱七'),
      createdAt: new Date(Date.now() - 10 * 24 * 60 * 60 * 1000), // 10天前
      items: [
        { sku: 'AJM-002', qty: 1, unitPrice: 19900 },
        { sku: 'ZSZ-002', qty: 1, unitPrice: 15900 },
        { sku: 'SHR-001', qty: 1, unitPrice: 12900 }
      ],
      state: OrderState.COMPLETED
    },
    {
      customerId: customerMap.get('孙八'),
      createdAt: new Date(Date.now() - 15 * 24 * 60 * 60 * 1000), // 15天前
      items: [
        { sku: 'YRM-002', qty: 1, unitPrice: 29900 },
        { sku: 'SHR-002', qty: 1, unitPrice: 12900 }
      ],
      state: OrderState.COMPLETED
    },
    {
      customerId: customerMap.get('周九'),
      createdAt: new Date(Date.now() - 20 * 24 * 60 * 60 * 1000), // 20天前
      items: [
        { sku: 'ZSZ-001', qty: 1, unitPrice: 15900 },
        { sku: 'ZSZ-002', qty: 1, unitPrice: 15900 }
      ],
      state: OrderState.COMPLETED
    },
    {
      customerId: customerMap.get('吴十'),
      createdAt: new Date(Date.now() - 25 * 24 * 60 * 60 * 1000), // 25天前
      items: [
        { sku: 'AJM-001', qty: 3, unitPrice: 19900 },
        { sku: 'BEZ-001', qty: 2, unitPrice: 8900 }
      ],
      state: OrderState.COMPLETED
    },
    {
      customerId: customerMap.get('张三'),
      createdAt: new Date(Date.now() - 28 * 24 * 60 * 60 * 1000), // 28天前
      items: [
        { sku: 'SHR-003', qty: 1, unitPrice: 15900 },
        { sku: 'YRM-003', qty: 1, unitPrice: 32900 }
      ],
      state: OrderState.COMPLETED
    },
    {
      customerId: customerMap.get('李四'),
      createdAt: new Date(Date.now() - 2 * 24 * 60 * 60 * 1000), // 2天前
      items: [
        { sku: 'BEZ-002', qty: 1, unitPrice: 8900 },
        { sku: 'BEZ-003', qty: 1, unitPrice: 8900 },
        { sku: 'AJM-002', qty: 1, unitPrice: 19900 }
      ],
      state: OrderState.COMPLETED
    }
  ];
  
  for (const order of orderData) {
    // 创建订单
    const createdOrder = await db.order.create({
      data: {
        customerId: order.customerId,
        createdAt: order.createdAt,
        state: order.state,
        items: {
          create: order.items
        }
      }
    });
    
    console.log(`创建订单: ${createdOrder.id}`);
  }
  
  console.log('模拟数据添加完成！');
}

main()
  .then(async () => {
    await prisma.$disconnect();
  })
  .catch(async (e) => {
    console.error(e);
    await prisma.$disconnect();
    process.exit(1);
  });