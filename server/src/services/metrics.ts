import { getDb } from '../database/connection';

function pad(n: number, len = 2): string {
  return String(n).padStart(len, '0');
}

function fmtDate(d: Date): string {
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`;
}

function getTodayRange(): { start: string; end: string } {
  const now = new Date();
  const startOfDay = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const tomorrow = new Date(startOfDay.getTime() + 86400000);
  return {
    start: fmtDate(startOfDay),
    end: fmtDate(tomorrow),
  };
}

function getLast24HoursRange(): { start: string } {
  const now = new Date();
  const start = new Date(now.getTime() - 24 * 3600 * 1000);
  return {
    start: fmtDate(start),
  };
}

function buildCategoryFilter(categoryId?: number | null, tablePrefix = 'oi'): { clause: string; params: any[] } {
  if (categoryId && categoryId > 0) {
    return { clause: `AND ${tablePrefix}.category_id = ?`, params: [categoryId] };
  }
  return { clause: '', params: [] };
}

export interface CoreMetrics {
  totalSales: number;
  orderCount: number;
  avgOrderValue: number;
  refundOrderCount: number;
}

export function getCoreMetrics(categoryId?: number | null): CoreMetrics {
  const db = getDb();
  const { start, end } = getTodayRange();
  const { clause, params } = buildCategoryFilter(categoryId);

  const salesSql = `
    SELECT
      COALESCE(SUM(oi.subtotal), 0) AS total_sales,
      COUNT(DISTINCT o.id) AS order_count
    FROM orders o
    INNER JOIN order_items oi ON oi.order_id = o.id
    WHERE o.created_at >= ? AND o.created_at < ?
    AND o.status IN ('paid', 'shipped', 'completed')
    ${clause}
  `;
  const salesParams = [start, end, ...params];
  const salesRow: any = db.prepare(salesSql).get(...salesParams);

  const refundSql = `
    SELECT COUNT(DISTINCT o.id) AS refund_count
    FROM orders o
    INNER JOIN order_items oi ON oi.order_id = o.id
    WHERE o.created_at >= ? AND o.created_at < ?
    AND o.status = 'refunded'
    ${clause}
  `;
  const refundParams = [start, end, ...params];
  const refundRow: any = db.prepare(refundSql).get(...refundParams);

  const orderCount = Number(salesRow.order_count || 0);
  const totalSales = Number(salesRow.total_sales || 0);

  return {
    totalSales,
    orderCount,
    avgOrderValue: orderCount > 0 ? Number((totalSales / orderCount).toFixed(2)) : 0,
    refundOrderCount: Number(refundRow.refund_count || 0),
  };
}

export function getAllCategories(): { id: number; name: string }[] {
  const db = getDb();
  const rows: any[] = db.prepare(`SELECT id, name FROM categories ORDER BY id ASC`).all();
  return rows.map(r => ({ id: Number(r.id), name: String(r.name) }));
}

export interface HourlyPoint {
  hourLabel: string;
  sales: number;
  orders: number;
}

export function getHourlySalesTrend(categoryId?: number | null): HourlyPoint[] {
  const db = getDb();
  const { start } = getLast24HoursRange();
  const { clause, params } = buildCategoryFilter(categoryId);

  const sql = `
    SELECT
      strftime('%Y-%m-%d %H:00:00', o.created_at) AS hour_bucket,
      COALESCE(SUM(oi.subtotal), 0) AS sales,
      COUNT(DISTINCT o.id) AS orders
    FROM orders o
    INNER JOIN order_items oi ON oi.order_id = o.id
    WHERE o.created_at >= ?
    AND o.status IN ('paid', 'shipped', 'completed')
    ${clause}
    GROUP BY hour_bucket
    ORDER BY hour_bucket ASC
  `;

  const rows: any[] = db.prepare(sql).all(start, ...params);
  const agg: Record<string, { sales: number; orders: number }> = {};
  for (const r of rows) {
    agg[String(r.hour_bucket)] = {
      sales: Number(r.sales) || 0,
      orders: Number(r.orders) || 0,
    };
  }

  const result: HourlyPoint[] = [];
  const now = new Date();
  const startDate = new Date(now.getTime() - 24 * 3600 * 1000);
  const startHour = new Date(startDate.getFullYear(), startDate.getMonth(), startDate.getDate(), startDate.getHours());
  for (let i = 0; i < 24; i++) {
    const t = new Date(startHour.getTime() + i * 3600 * 1000);
    const key = fmtDate(t).slice(0, 13) + ':00:00';
    const key2 = `${t.getFullYear()}-${pad(t.getMonth() + 1)}-${pad(t.getDate())} ${pad(t.getHours())}:00:00`;
    const label = `${pad(t.getMonth() + 1)}/${pad(t.getDate())} ${pad(t.getHours())}:00`;
    const d = agg[key] || agg[key2] || { sales: 0, orders: 0 };
    result.push({
      hourLabel: label,
      sales: Number(d.sales.toFixed(2)),
      orders: d.orders,
    });
  }
  return result;
}

export interface ProductRank {
  rank: number;
  productId: number;
  productName: string;
  categoryId: number;
  categoryName: string;
  quantity: number;
  salesAmount: number;
}

export function getTopProducts(limit = 10, categoryId?: number | null): ProductRank[] {
  const db = getDb();
  const { start, end } = getTodayRange();
  const { clause, params } = buildCategoryFilter(categoryId);

  const sql = `
    SELECT
      p.id AS product_id,
      p.name AS product_name,
      p.category_id AS category_id,
      c.name AS category_name,
      COALESCE(SUM(oi.quantity), 0) AS quantity,
      COALESCE(SUM(oi.subtotal), 0) AS sales_amount
    FROM orders o
    INNER JOIN order_items oi ON oi.order_id = o.id
    INNER JOIN products p ON p.id = oi.product_id
    INNER JOIN categories c ON c.id = p.category_id
    WHERE o.created_at >= ? AND o.created_at < ?
    AND o.status IN ('paid', 'shipped', 'completed')
    ${clause}
    GROUP BY p.id
    ORDER BY quantity DESC, sales_amount DESC
    LIMIT ?
  `;

  const rows: any[] = db.prepare(sql).all(start, end, ...params, limit);
  return rows.map((r, idx) => ({
    rank: idx + 1,
    productId: Number(r.product_id),
    productName: String(r.product_name),
    categoryId: Number(r.category_id),
    categoryName: String(r.category_name),
    quantity: Number(r.quantity),
    salesAmount: Number(r.sales_amount),
  }));
}

export interface CategoryStat {
  categoryId: number;
  categoryName: string;
  salesAmount: number;
  orderCount: number;
  percentage: number;
}

export function getCategorySales(categoryId?: number | null): CategoryStat[] {
  const db = getDb();
  const { start, end } = getTodayRange();
  const { clause, params } = buildCategoryFilter(categoryId);

  const sql = `
    SELECT
      c.id AS category_id,
      c.name AS category_name,
      COALESCE(SUM(oi.subtotal), 0) AS sales_amount,
      COUNT(DISTINCT o.id) AS order_count
    FROM orders o
    INNER JOIN order_items oi ON oi.order_id = o.id
    INNER JOIN categories c ON c.id = oi.category_id
    WHERE o.created_at >= ? AND o.created_at < ?
    AND o.status IN ('paid', 'shipped', 'completed')
    ${clause}
    GROUP BY c.id
    ORDER BY sales_amount DESC
  `;
  const rows: any[] = db.prepare(sql).all(start, end, ...params);

  const total = rows.reduce((sum, r) => sum + Number(r.sales_amount || 0), 0);

  return rows.map(r => ({
    categoryId: Number(r.category_id),
    categoryName: String(r.category_name),
    salesAmount: Number(r.sales_amount),
    orderCount: Number(r.order_count),
    percentage: total > 0 ? Number(((Number(r.sales_amount) / total) * 100).toFixed(2)) : 0,
  }));
}

export interface LowStockItem {
  productId: number;
  productName: string;
  categoryId: number;
  categoryName: string;
  stockQuantity: number;
  warningThreshold: number;
  stockStatus: 'critical' | 'warning' | 'normal';
}

export function getLowStockAlerts(limit = 20, categoryId?: number | null): LowStockItem[] {
  const db = getDb();
  const { clause, params } = buildCategoryFilter(categoryId, 'p');

  const sql = `
    SELECT
      p.id AS product_id,
      p.name AS product_name,
      p.category_id AS category_id,
      c.name AS category_name,
      i.stock_quantity AS stock_quantity,
      i.warning_threshold AS warning_threshold
    FROM inventory i
    INNER JOIN products p ON p.id = i.product_id
    INNER JOIN categories c ON c.id = p.category_id
    WHERE i.stock_quantity < i.warning_threshold
    ${clause}
    ORDER BY i.stock_quantity ASC
    LIMIT ?
  `;

  const rows: any[] = db.prepare(sql).all(...params, limit);

  return rows.map(r => {
    const stock = Number(r.stock_quantity);
    const threshold = Number(r.warning_threshold);
    let stockStatus: 'critical' | 'warning' | 'normal' = 'warning';
    if (stock < threshold * 0.3) {
      stockStatus = 'critical';
    } else if (stock < threshold) {
      stockStatus = 'warning';
    }
    return {
      productId: Number(r.product_id),
      productName: String(r.product_name),
      categoryId: Number(r.category_id),
      categoryName: String(r.category_name),
      stockQuantity: stock,
      warningThreshold: threshold,
      stockStatus,
    };
  });
}

export function getDashboardData(categoryId?: number | null) {
  return {
    metrics: getCoreMetrics(categoryId),
    trend: getHourlySalesTrend(categoryId),
    topProducts: getTopProducts(10, categoryId),
    categorySales: getCategorySales(categoryId),
    lowStock: getLowStockAlerts(20, categoryId),
    categories: getAllCategories(),
    updatedAt: new Date().toISOString(),
  };
}
