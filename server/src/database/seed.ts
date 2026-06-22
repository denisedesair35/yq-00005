import { getDb } from './connection';

const CATEGORIES = [
  { name: '手机数码' },
  { name: '家用电器' },
  { name: '服装鞋包' },
  { name: '美妆个护' },
  { name: '食品生鲜' },
  { name: '图书文娱' },
];

const PRODUCT_TEMPLATES: Record<string, { names: string[]; priceRange: [number, number] }> = {
  '手机数码': {
    names: ['iPhone 15 Pro Max', '华为 Mate 60 Pro', '小米14 Ultra', 'OPPO Find X7', 'vivo X100', '三星 Galaxy S24', 'iPad Pro', 'AirPods Pro', '小米手环8', 'Switch OLED'],
    priceRange: [299, 9999],
  },
  '家用电器': {
    names: ['美的空调 1.5匹', '海尔冰箱 520L', '格力电风扇', '九阳空气炸锅', '苏泊尔电饭煲', '戴森吸尘器', '小米扫地机器人', '飞利浦电动牙刷', '博世洗碗机', '松下微波炉'],
    priceRange: [199, 8999],
  },
  '服装鞋包': {
    names: ['优衣库羽绒服', 'Nike Air Max', 'Adidas 运动套装', 'LV 经典款手提包', 'Gucci 皮带', 'Zara 连衣裙', '李维斯牛仔裤', 'New Balance 990', '始祖鸟冲锋衣', '北面羽绒服'],
    priceRange: [99, 4999],
  },
  '美妆个护': {
    names: ['SK-II 神仙水', '兰蔻小黑瓶', '雅诗兰黛眼霜', '海蓝之谜面霜', '迪奥烈艳蓝金口红', '香奈儿5号香水', '资生堂防晒霜', '欧莱雅洗发水', '玉兰油面霜', '完美日记眼影'],
    priceRange: [59, 2399],
  },
  '食品生鲜': {
    names: ['五常大米 10kg', '蒙牛纯牛奶 24盒', '三只松鼠坚果大礼包', '良品铺子零食', '阳澄湖大闸蟹', '智利车厘子 5斤', '进口牛排套餐', '云南小粒咖啡', '西湖龙井茶叶', '哈尔滨红肠'],
    priceRange: [29, 899],
  },
  '图书文娱': {
    names: ['《三体》全集', '《活着》余华', '《百年孤独》', '《人类简史》', '《明朝那些事儿》', '乐高积木 城市系列', '得力文具套装', 'Kindle Paperwhite', '任天堂游戏卡带', '篮球 斯伯丁'],
    priceRange: [19, 1299],
  },
};

const ORDER_STATUSES = ['paid', 'paid', 'paid', 'paid', 'paid', 'shipped', 'completed', 'refunded'];

function rand(min: number, max: number): number {
  return Math.floor(Math.random() * (max - min + 1)) + min;
}

function randFloat(min: number, max: number, decimals = 2): number {
  return Number((Math.random() * (max - min) + min).toFixed(decimals));
}

function pad(n: number, len = 2): string {
  return String(n).padStart(len, '0');
}

function formatDate(d: Date): string {
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`;
}

export function seedMockData(): {
  categoryCount: number;
  productCount: number;
  orderCount: number;
  orderItemCount: number;
  inventoryCount: number;
} {
  const db = getDb();
  const now = new Date();

  const insertCategory = db.prepare(
    `INSERT INTO categories (name, created_at) VALUES (?, ?)`
  );
  const categoryIds: Record<string, number> = {};
  for (const cat of CATEGORIES) {
    const result = insertCategory.run(cat.name, formatDate(new Date(now.getTime() - rand(60, 120) * 86400000)));
    categoryIds[cat.name] = Number(result.lastInsertRowid);
  }

  const insertProduct = db.prepare(
    `INSERT INTO products (name, category_id, price, status, created_at) VALUES (?, ?, ?, 'active', ?)`
  );
  const productIds: { id: number; categoryId: number; price: number; name: string }[] = [];
  for (const catName of Object.keys(categoryIds)) {
    const catId = categoryIds[catName];
    const tpl = PRODUCT_TEMPLATES[catName];
    for (const name of tpl.names) {
      const price = randFloat(tpl.priceRange[0], tpl.priceRange[1]);
      const result = insertProduct.run(
        name,
        catId,
        price,
        formatDate(new Date(now.getTime() - rand(30, 90) * 86400000))
      );
      productIds.push({
        id: Number(result.lastInsertRowid),
        categoryId: catId,
        price,
        name,
      });
    }
  }

  const insertInventory = db.prepare(
    `INSERT INTO inventory (product_id, stock_quantity, reserved_quantity, warning_threshold, updated_at) VALUES (?, ?, ?, ?, ?)`
  );
  for (const p of productIds) {
    const hasLowStock = Math.random() < 0.25;
    const baseStock = hasLowStock ? rand(5, 45) : rand(100, 2000);
    const reserved = Math.floor(baseStock * randFloat(0.05, 0.3, 2));
    insertInventory.run(
      p.id,
      baseStock,
      reserved,
      rand(30, 100),
      formatDate(new Date(now.getTime() - rand(1, 5) * 86400000))
    );
  }

  const insertOrder = db.prepare(
    `INSERT INTO orders (order_no, total_amount, status, refund_amount, created_at, paid_at) VALUES (?, ?, ?, ?, ?, ?)`
  );
  const insertOrderItem = db.prepare(
    `INSERT INTO order_items (order_id, product_id, product_name, category_id, price, quantity, subtotal) VALUES (?, ?, ?, ?, ?, ?, ?)`
  );

  const updateInventory = db.prepare(
    `UPDATE inventory SET stock_quantity = stock_quantity - ?, reserved_quantity = reserved_quantity + ?, updated_at = ? WHERE product_id = ? AND stock_quantity >= ?`
  );

  let orderCounter = 100000;
  let orderCount = 0;
  let orderItemCount = 0;

  const totalDays = 35;
  const ordersPerDayAvg = 200;

  for (let d = totalDays - 1; d >= 0; d--) {
    const dayStart = new Date(now.getTime() - d * 86400000);
    const dayOfWeek = dayStart.getDay();
    const weekdayFactor = (dayOfWeek === 0 || dayOfWeek === 6) ? 1.3 : 1.0;
    const weekFactor = d < 7 ? 1.0 : (d < 14 ? 0.9 : 0.8);
    const ordersThisDay = Math.max(20, Math.floor(ordersPerDayAvg * weekdayFactor * weekFactor * randFloat(0.7, 1.3)));

    for (let o = 0; o < ordersThisDay; o++) {
      orderCounter++;
      const orderHour = rand(6, 23);
      const orderMinute = rand(0, 59);
      const orderSecond = rand(0, 59);
      const orderDate = new Date(
        dayStart.getFullYear(),
        dayStart.getMonth(),
        dayStart.getDate(),
        orderHour,
        orderMinute,
        orderSecond
      );
      const orderDateStr = formatDate(orderDate);

      const status = ORDER_STATUSES[rand(0, ORDER_STATUSES.length - 1)];
      const itemCount = rand(1, 4);
      const selectedProducts: {
        product: typeof productIds[0];
        quantity: number;
      }[] = [];
      const usedProductIds = new Set<number>();

      for (let i = 0; i < itemCount; i++) {
        let p: typeof productIds[0];
        let attempts = 0;
        do {
          p = productIds[rand(0, productIds.length - 1)];
          attempts++;
        } while (usedProductIds.has(p.id) && attempts < 10);
        if (usedProductIds.has(p.id)) continue;
        usedProductIds.add(p.id);
        selectedProducts.push({
          product: p,
          quantity: rand(1, 5),
        });
      }

      let totalAmount = 0;
      for (const sp of selectedProducts) {
        totalAmount += sp.product.price * sp.quantity;
      }
      totalAmount = Number(totalAmount.toFixed(2));

      const refundAmount = status === 'refunded'
        ? Number((totalAmount * randFloat(0.8, 1, 2)).toFixed(2))
        : 0;

      const orderNo = `DD${formatDate(orderDate).slice(0, 10).replace(/-/g, '')}${orderCounter}`;
      const paidAt = status === 'paid' || status === 'shipped' || status === 'completed' || status === 'refunded'
        ? formatDate(new Date(orderDate.getTime() + rand(1, 600) * 1000))
        : null;

      const result = insertOrder.run(
        orderNo,
        totalAmount,
        status,
        refundAmount,
        orderDateStr,
        paidAt
      );
      const orderId = Number(result.lastInsertRowid);
      orderCount++;

      for (const sp of selectedProducts) {
        const subtotal = Number((sp.product.price * sp.quantity).toFixed(2));
        insertOrderItem.run(
          orderId,
          sp.product.id,
          sp.product.name,
          sp.product.categoryId,
          sp.product.price,
          sp.quantity,
          subtotal
        );
        orderItemCount++;

        if (d < 3) {
          updateInventory.run(sp.quantity, sp.quantity, orderDateStr, sp.product.id, sp.quantity);
        }
      }
    }
  }

  return {
    categoryCount: CATEGORIES.length,
    productCount: productIds.length,
    orderCount,
    orderItemCount,
    inventoryCount: productIds.length,
  };
}
