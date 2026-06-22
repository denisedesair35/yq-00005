import { Router, Request, Response } from 'express';
import {
  getDashboardData,
  getCoreMetrics,
  getHourlySalesTrend,
  getTopProducts,
  getCategorySales,
  getLowStockAlerts,
  getAllCategories,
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
    ok(res, getCoreMetrics(cid));
  } catch (e: any) {
    fail(res, e.message);
  }
});

router.get('/trend/hourly', (req, res) => {
  try {
    const cid = parseCategoryId(req);
    ok(res, { points: getHourlySalesTrend(cid) });
  } catch (e: any) {
    fail(res, e.message);
  }
});

router.get('/products/top', (req, res) => {
  try {
    const cid = parseCategoryId(req);
    const limit = Math.max(1, Math.min(50, Number(req.query.limit ?? 10)));
    ok(res, { list: getTopProducts(limit, cid) });
  } catch (e: any) {
    fail(res, e.message);
  }
});

router.get('/categories/sales', (req, res) => {
  try {
    const cid = parseCategoryId(req);
    ok(res, { list: getCategorySales(cid) });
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

router.get('/dashboard', (req, res) => {
  try {
    const cid = parseCategoryId(req);
    ok(res, getDashboardData(cid));
  } catch (e: any) {
    fail(res, e.message);
  }
});

export default router;
