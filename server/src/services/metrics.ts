import { getDb } from '../database/connection';

export type TimeRangeType = 'today' | '7days' | '30days';

export interface TimeRange {
  start: string;
  end: string;
  startDate: Date;
  endDate: Date;
}

function pad(n: number, len = 2): string {
  return String(n).padStart(len, '0');
}

function fmtDate(d: Date): string {
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`;
}

function fmtDay(d: Date): string {
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

function getTodayRange(): TimeRange {
  const now = new Date();
  const startOfDay = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const tomorrow = new Date(startOfDay.getTime() + 86400000);
  return {
    start: fmtDate(startOfDay),
    end: fmtDate(tomorrow),
    startDate: startOfDay,
    endDate: tomorrow,
  };
}

function getLast24HoursRange(): { start: string; startDate: Date } {
  const now = new Date();
  const start = new Date(now.getTime() - 24 * 3600 * 1000);
  return {
    start: fmtDate(start),
    startDate: start,
  };
}

function getDaysAgoRange(days: number): TimeRange {
  const now = new Date();
  const endOfDay = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const startDay = new Date(endOfDay.getTime() - (days - 1) * 86400000);
  const endDay = new Date(endOfDay.getTime() + 86400000);
  return {
    start: fmtDate(startDay),
    end: fmtDate(endDay),
    startDate: startDay,
    endDate: endDay,
  };
}

export function resolveTimeRange(rangeType: TimeRangeType = 'today'): TimeRange {
  switch (rangeType) {
    case '7days':
      return getDaysAgoRange(7);
    case '30days':
      return getDaysAgoRange(30);
    case 'today':
    default:
      return getTodayRange();
  }
}

export function isHourlyRange(rangeType: TimeRangeType): boolean {
  return rangeType === 'today';
}

function buildCategoryFilter(categoryId?: number | null, tablePrefix = 'oi'): { clause: string; params: any[] } {
  if (categoryId && categoryId > 0) {
    return { clause: `AND ${tablePrefix}.category_id = ?`, params: [categoryId] };
  }
  return { clause: '', params: [] };
}

const VALID_ORDER_STATUSES = ['paid', 'shipped', 'completed'];
const REFUND_ORDER_STATUS = 'refunded';

export interface CoreMetrics {
  totalSales: number;
  orderCount: number;
  avgOrderValue: number;
  refundOrderCount: number;
  refundAmount: number;
  refundRate: number;
}

export function getCoreMetrics(categoryId?: number | null, rangeType: TimeRangeType = 'today'): CoreMetrics {
  const db = getDb();
  const range = resolveTimeRange(rangeType);
  const { clause, params } = buildCategoryFilter(categoryId);

  const salesSql = `
    SELECT
      COALESCE(SUM(oi.subtotal), 0) AS total_sales,
      COUNT(DISTINCT o.id) AS order_count
    FROM orders o
    INNER JOIN order_items oi ON oi.order_id = o.id
    WHERE o.created_at >= ? AND o.created_at < ?
    AND o.status IN (${VALID_ORDER_STATUSES.map(() => '?').join(',')})
    ${clause}
  `;
  const salesParams = [range.start, range.end, ...VALID_ORDER_STATUSES, ...params];
  const salesRow: any = db.prepare(salesSql).get(...salesParams);

  let refundOrderCount = 0;
  let refundAmount = 0;

  if (!categoryId || categoryId <= 0) {
    const refundSql = `
      SELECT
        COUNT(*) AS refund_count,
        COALESCE(SUM(refund_amount), 0) AS refund_amount
      FROM orders
      WHERE created_at >= ? AND created_at < ?
      AND status = ?
    `;
    const refundRow: any = db.prepare(refundSql).get(range.start, range.end, REFUND_ORDER_STATUS);
    refundOrderCount = Number(refundRow.refund_count || 0);
    refundAmount = Number(refundRow.refund_amount || 0);
  } else {
    const refundOrderIdsSql = `
      SELECT DISTINCT o.id
      FROM orders o
      INNER JOIN order_items oi ON oi.order_id = o.id
      WHERE o.created_at >= ? AND o.created_at < ?
      AND o.status = ?
      ${clause}
    `;
    const refundOrderIds: any[] = db.prepare(refundOrderIdsSql).all(range.start, range.end, REFUND_ORDER_STATUS, ...params);
    refundOrderCount = refundOrderIds.length;

    if (refundOrderCount > 0) {
      const placeholders = refundOrderIds.map(() => '?').join(',');
      const refundAmountSql = `
        SELECT COALESCE(SUM(refund_amount), 0) AS refund_amount
        FROM orders
        WHERE id IN (${placeholders})
      `;
      const refundAmountRow: any = db.prepare(refundAmountSql).get(...refundOrderIds.map(r => r.id));
      refundAmount = Number(refundAmountRow.refund_amount || 0);
    }
  }

  const orderCount = Number(salesRow.order_count || 0);
  const totalSales = Number(salesRow.total_sales || 0);
  const totalOrderCount = orderCount + refundOrderCount;
  const refundRate = totalOrderCount > 0 ? Number(((refundOrderCount / totalOrderCount) * 100).toFixed(2)) : 0;

  return {
    totalSales,
    orderCount,
    avgOrderValue: orderCount > 0 ? Number((totalSales / orderCount).toFixed(2)) : 0,
    refundOrderCount,
    refundAmount,
    refundRate,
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

export function getHourlySalesTrend(categoryId?: number | null, rangeType: TimeRangeType = 'today'): HourlyPoint[] {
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
    AND o.status IN (${VALID_ORDER_STATUSES.map(() => '?').join(',')})
    ${clause}
    GROUP BY hour_bucket
    ORDER BY hour_bucket ASC
  `;

  const rows: any[] = db.prepare(sql).all(start, ...VALID_ORDER_STATUSES, ...params);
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

export interface DailyPoint {
  dayLabel: string;
  sales: number;
  orders: number;
}

export function getDailySalesTrend(categoryId?: number | null, rangeType: TimeRangeType = '7days'): DailyPoint[] {
  const db = getDb();
  const range = resolveTimeRange(rangeType);
  const { clause, params } = buildCategoryFilter(categoryId);

  const sql = `
    SELECT
      strftime('%Y-%m-%d', o.created_at) AS day_bucket,
      COALESCE(SUM(oi.subtotal), 0) AS sales,
      COUNT(DISTINCT o.id) AS orders
    FROM orders o
    INNER JOIN order_items oi ON oi.order_id = o.id
    WHERE o.created_at >= ? AND o.created_at < ?
    AND o.status IN (${VALID_ORDER_STATUSES.map(() => '?').join(',')})
    ${clause}
    GROUP BY day_bucket
    ORDER BY day_bucket ASC
  `;

  const rows: any[] = db.prepare(sql).all(range.start, range.end, ...VALID_ORDER_STATUSES, ...params);
  const agg: Record<string, { sales: number; orders: number }> = {};
  for (const r of rows) {
    agg[String(r.day_bucket)] = {
      sales: Number(r.sales) || 0,
      orders: Number(r.orders) || 0,
    };
  }

  const result: DailyPoint[] = [];
  const startDate = new Date(range.startDate.getFullYear(), range.startDate.getMonth(), range.startDate.getDate());
  const totalDays = Math.ceil((range.endDate.getTime() - startDate.getTime()) / 86400000);

  for (let i = 0; i < totalDays; i++) {
    const t = new Date(startDate.getTime() + i * 86400000);
    const key = fmtDay(t);
    const label = `${pad(t.getMonth() + 1)}/${pad(t.getDate())}`;
    const d = agg[key] || { sales: 0, orders: 0 };
    result.push({
      dayLabel: label,
      sales: Number(d.sales.toFixed(2)),
      orders: d.orders,
    });
  }
  return result;
}

export function getSalesTrend(categoryId?: number | null, rangeType: TimeRangeType = 'today'): HourlyPoint[] | DailyPoint[] {
  if (isHourlyRange(rangeType)) {
    return getHourlySalesTrend(categoryId, rangeType);
  }
  return getDailySalesTrend(categoryId, rangeType);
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

export function getTopProducts(limit = 10, categoryId?: number | null, rangeType: TimeRangeType = 'today'): ProductRank[] {
  const db = getDb();
  const range = resolveTimeRange(rangeType);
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
    AND o.status IN (${VALID_ORDER_STATUSES.map(() => '?').join(',')})
    ${clause}
    GROUP BY p.id
    ORDER BY quantity DESC, sales_amount DESC
    LIMIT ?
  `;

  const rows: any[] = db.prepare(sql).all(range.start, range.end, ...VALID_ORDER_STATUSES, ...params, limit);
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

export function getCategorySales(categoryId?: number | null, rangeType: TimeRangeType = 'today'): CategoryStat[] {
  const db = getDb();
  const range = resolveTimeRange(rangeType);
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
    AND o.status IN (${VALID_ORDER_STATUSES.map(() => '?').join(',')})
    ${clause}
    GROUP BY c.id
    ORDER BY sales_amount DESC
  `;
  const rows: any[] = db.prepare(sql).all(range.start, range.end, ...VALID_ORDER_STATUSES, ...params);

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

export interface RefundMetrics {
  refundOrderCount: number;
  refundAmount: number;
  refundRate: number;
  totalOrderCount: number;
}

export function getRefundMetrics(categoryId?: number | null, rangeType: TimeRangeType = 'today'): RefundMetrics {
  const db = getDb();
  const range = resolveTimeRange(rangeType);
  const { clause, params } = buildCategoryFilter(categoryId);

  const validSql = `
    SELECT COUNT(DISTINCT o.id) AS valid_count
    FROM orders o
    INNER JOIN order_items oi ON oi.order_id = o.id
    WHERE o.created_at >= ? AND o.created_at < ?
    AND o.status IN (${VALID_ORDER_STATUSES.map(() => '?').join(',')})
    ${clause}
  `;
  const validParams = [range.start, range.end, ...VALID_ORDER_STATUSES, ...params];
  const validRow: any = db.prepare(validSql).get(...validParams);

  let refundOrderCount = 0;
  let refundAmount = 0;

  if (!categoryId || categoryId <= 0) {
    const refundSql = `
      SELECT
        COUNT(*) AS refund_count,
        COALESCE(SUM(refund_amount), 0) AS refund_amount
      FROM orders
      WHERE created_at >= ? AND created_at < ?
      AND status = ?
    `;
    const refundRow: any = db.prepare(refundSql).get(range.start, range.end, REFUND_ORDER_STATUS);
    refundOrderCount = Number(refundRow.refund_count || 0);
    refundAmount = Number(refundRow.refund_amount || 0);
  } else {
    const refundOrderIdsSql = `
      SELECT DISTINCT o.id
      FROM orders o
      INNER JOIN order_items oi ON oi.order_id = o.id
      WHERE o.created_at >= ? AND o.created_at < ?
      AND o.status = ?
      ${clause}
    `;
    const refundOrderIds: any[] = db.prepare(refundOrderIdsSql).all(range.start, range.end, REFUND_ORDER_STATUS, ...params);
    refundOrderCount = refundOrderIds.length;

    if (refundOrderCount > 0) {
      const placeholders = refundOrderIds.map(() => '?').join(',');
      const refundAmountSql = `
        SELECT COALESCE(SUM(refund_amount), 0) AS refund_amount
        FROM orders
        WHERE id IN (${placeholders})
      `;
      const refundAmountRow: any = db.prepare(refundAmountSql).get(...refundOrderIds.map(r => r.id));
      refundAmount = Number(refundAmountRow.refund_amount || 0);
    }
  }

  const validCount = Number(validRow.valid_count || 0);
  const totalOrderCount = validCount + refundOrderCount;
  const refundRate = totalOrderCount > 0 ? Number(((refundOrderCount / totalOrderCount) * 100).toFixed(2)) : 0;

  return {
    refundOrderCount,
    refundAmount,
    refundRate,
    totalOrderCount,
  };
}

export interface CategoryRefundStat {
  categoryId: number;
  categoryName: string;
  refundAmount: number;
  refundOrderCount: number;
  percentage: number;
}

export function getCategoryRefundRank(categoryId?: number | null, rangeType: TimeRangeType = 'today'): CategoryRefundStat[] {
  const db = getDb();
  const range = resolveTimeRange(rangeType);
  const { clause, params } = buildCategoryFilter(categoryId);

  const orderFilter = !categoryId || categoryId <= 0 ? '' : `
    AND o.id IN (
      SELECT DISTINCT o2.id
      FROM orders o2
      INNER JOIN order_items oi2 ON oi2.order_id = o2.id
      WHERE o2.created_at >= ? AND o2.created_at < ?
      AND o2.status = ?
      ${clause}
    )
  `;

  const orderFilterParams = !categoryId || categoryId <= 0 ? [] : [range.start, range.end, REFUND_ORDER_STATUS, ...params];

  const sql = `
    SELECT
      c.id AS category_id,
      c.name AS category_name,
      COALESCE(SUM(oi.subtotal), 0) AS refund_amount,
      COUNT(DISTINCT o.id) AS refund_order_count
    FROM orders o
    INNER JOIN order_items oi ON oi.order_id = o.id
    INNER JOIN categories c ON c.id = oi.category_id
    WHERE o.created_at >= ? AND o.created_at < ?
    AND o.status = ?
    ${orderFilter}
    GROUP BY c.id
    ORDER BY refund_amount DESC
  `;

  const allParams = [range.start, range.end, REFUND_ORDER_STATUS, ...orderFilterParams];
  const rows: any[] = db.prepare(sql).all(...allParams);

  const totalRefund = rows.reduce((sum, r) => sum + Number(r.refund_amount || 0), 0);

  return rows.map(r => ({
    categoryId: Number(r.category_id),
    categoryName: String(r.category_name),
    refundAmount: Number(r.refund_amount),
    refundOrderCount: Number(r.refund_order_count),
    percentage: totalRefund > 0 ? Number(((Number(r.refund_amount) / totalRefund) * 100).toFixed(2)) : 0,
  }));
}

export function getDashboardData(categoryId?: number | null, rangeType: TimeRangeType = 'today') {
  return {
    metrics: getCoreMetrics(categoryId, rangeType),
    trend: getSalesTrend(categoryId, rangeType),
    topProducts: getTopProducts(10, categoryId, rangeType),
    categorySales: getCategorySales(categoryId, rangeType),
    lowStock: getLowStockAlerts(20, categoryId),
    categories: getAllCategories(),
    refundMetrics: getRefundMetrics(categoryId, rangeType),
    categoryRefundRank: getCategoryRefundRank(categoryId, rangeType),
    updatedAt: new Date().toISOString(),
    rangeType,
  };
}
