import { Router, Request, Response } from 'express';
import {
  getDashboardData,
  getCoreMetrics,
  getHourlySalesTrend,
  getDailySalesTrend,
  getTopProducts,
  getCategorySales,
  getLowStockAlerts,
  getAllCategories,
  getRefundMetrics,
  getCategoryRefundRank,
  type TimeRangeType,
  isHourlyRange,
} from '../services/metrics';
import { initializeDatabase, isDatabaseInitialized } from '../database/init';

const router = Router();

function parseCategoryId(req: Request): number | undefined {
  const raw = req.query.categoryId;
  if (raw === undefined || raw === null || raw === '' || raw === 'all' || raw === '0') {
    return undefined;
  }
  const n = Number(raw);
  return Number.isFinite(n) && n > 0 ? n : undefined;
}

function parseTimeRange(req: Request): TimeRangeType {
  const raw = req.query.rangeType;
  if (raw === 'today' || raw === '7days' || raw === '30days') {
    return raw;
  }
  return 'today';
}

function ok<T>(res: Response, data: T): void {
  res.json({ code: 0, message: 'ok', data });
}

function fail(res: Response, message: string, code = 500): void {
  res.status(code).json({ code, message });
}

router.get('/health', (_req, res) => {
  ok(res, {
    status: 'ok',
    dbInitialized: isDatabaseInitialized(),
    timestamp: new Date().toISOString(),
  });
});

router.post('/db/init', (req, res) => {
  try {
    const force = Boolean(req.body?.force ?? req.query.force);
    if (isDatabaseInitialized() && !force) {
      return fail(res, '数据库已初始化，如需重新初始化请使用 force=true', 400);
    }
    const stats = initializeDatabase(force);
    ok(res, stats);
  } catch (e: any) {
    fail(res, `初始化失败: ${e.message}`);
  }
});

router.get('/categories', (_req, res) => {
  try {
    const list = getAllCategories();
    ok(res, { categories: list });
  } catch (e: any) {
    fail(res, e.message);
  }
});

router.get('/metrics', (req, res) => {
  try {
    const cid = parseCategoryId(req);
    const rangeType = parseTimeRange(req);
    ok(res, getCoreMetrics(cid, rangeType));
  } catch (e: any) {
    fail(res, e.message);
  }
});

router.get('/trend/hourly', (req, res) => {
  try {
    const cid = parseCategoryId(req);
    const rangeType = parseTimeRange(req);
    ok(res, { points: getHourlySalesTrend(cid, rangeType) });
  } catch (e: any) {
    fail(res, e.message);
  }
});

router.get('/trend/daily', (req, res) => {
  try {
    const cid = parseCategoryId(req);
    const rangeType = parseTimeRange(req);
    ok(res, { points: getDailySalesTrend(cid, rangeType) });
  } catch (e: any) {
    fail(res, e.message);
  }
});

router.get('/products/top', (req, res) => {
  try {
    const cid = parseCategoryId(req);
    const rangeType = parseTimeRange(req);
    const limit = Math.max(1, Math.min(50, Number(req.query.limit ?? 10)));
    ok(res, { list: getTopProducts(limit, cid, rangeType) });
  } catch (e: any) {
    fail(res, e.message);
  }
});

router.get('/categories/sales', (req, res) => {
  try {
    const cid = parseCategoryId(req);
    const rangeType = parseTimeRange(req);
    ok(res, { list: getCategorySales(cid, rangeType) });
  } catch (e: any) {
    fail(res, e.message);
  }
});

router.get('/inventory/low-stock', (req, res) => {
  try {
    const cid = parseCategoryId(req);
    const limit = Math.max(1, Math.min(100, Number(req.query.limit ?? 20)));
    ok(res, { list: getLowStockAlerts(limit, cid) });
  } catch (e: any) {
    fail(res, e.message);
  }
});

router.get('/refund/metrics', (req, res) => {
  try {
    const cid = parseCategoryId(req);
    const rangeType = parseTimeRange(req);
    ok(res, getRefundMetrics(cid, rangeType));
  } catch (e: any) {
    fail(res, e.message);
  }
});

router.get('/refund/category-rank', (req, res) => {
  try {
    const cid = parseCategoryId(req);
    const rangeType = parseTimeRange(req);
    ok(res, { list: getCategoryRefundRank(cid, rangeType) });
  } catch (e: any) {
    fail(res, e.message);
  }
});

router.get('/dashboard', (req, res) => {
  try {
    const cid = parseCategoryId(req);
    const rangeType = parseTimeRange(req);
    ok(res, getDashboardData(cid, rangeType));
  } catch (e: any) {
    fail(res, e.message);
  }
});

export default router;
