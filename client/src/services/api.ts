import axios from 'axios';
import type {
  ApiResponse,
  DashboardData,
  Category,
  CoreMetrics,
  HourlyPoint,
  DailyPoint,
  ProductRank,
  CategoryStat,
  LowStockItem,
  RefundMetrics,
  CategoryRefundStat,
  TimeRangeType,
} from '../types';

const http = axios.create({
  baseURL: '/api',
  timeout: 15000,
  headers: { 'Content-Type': 'application/json' },
});

http.interceptors.response.use(
  (resp) => resp,
  (err) => {
    console.error('[API Error]', err?.message || err);
    return Promise.reject(err);
  }
);

function categoryIdToParam(cid: number | null | undefined): string | undefined {
  if (!cid || cid <= 0) return undefined;
  return String(cid);
}

function rangeTypeToParam(rangeType: TimeRangeType): string {
  return rangeType;
}

export async function getHealth() {
  const resp = await http.get<ApiResponse<any>>('/health');
  return resp.data;
}

export async function getCategories(): Promise<Category[]> {
  const resp = await http.get<ApiResponse<{ categories: Category[] }>>('/categories');
  return resp.data.data.categories;
}

export async function getDashboardData(
  categoryId?: number | null,
  rangeType: TimeRangeType = 'today'
): Promise<DashboardData> {
  const resp = await http.get<ApiResponse<DashboardData>>('/dashboard', {
    params: {
      categoryId: categoryIdToParam(categoryId),
      rangeType: rangeTypeToParam(rangeType),
    },
  });
  return resp.data.data;
}

export async function getCoreMetrics(
  categoryId?: number | null,
  rangeType: TimeRangeType = 'today'
): Promise<CoreMetrics> {
  const resp = await http.get<ApiResponse<CoreMetrics>>('/metrics', {
    params: {
      categoryId: categoryIdToParam(categoryId),
      rangeType: rangeTypeToParam(rangeType),
    },
  });
  return resp.data.data;
}

export async function getHourlyTrend(
  categoryId?: number | null,
  rangeType: TimeRangeType = 'today'
): Promise<HourlyPoint[]> {
  const resp = await http.get<ApiResponse<{ points: HourlyPoint[] }>>('/trend/hourly', {
    params: {
      categoryId: categoryIdToParam(categoryId),
      rangeType: rangeTypeToParam(rangeType),
    },
  });
  return resp.data.data.points;
}

export async function getDailyTrend(
  categoryId?: number | null,
  rangeType: TimeRangeType = '7days'
): Promise<DailyPoint[]> {
  const resp = await http.get<ApiResponse<{ points: DailyPoint[] }>>('/trend/daily', {
    params: {
      categoryId: categoryIdToParam(categoryId),
      rangeType: rangeTypeToParam(rangeType),
    },
  });
  return resp.data.data.points;
}

export async function getTopProducts(
  limit = 10,
  categoryId?: number | null,
  rangeType: TimeRangeType = 'today'
): Promise<ProductRank[]> {
  const resp = await http.get<ApiResponse<{ list: ProductRank[] }>>('/products/top', {
    params: {
      categoryId: categoryIdToParam(categoryId),
      rangeType: rangeTypeToParam(rangeType),
      limit,
    },
  });
  return resp.data.data.list;
}

export async function getCategorySales(
  categoryId?: number | null,
  rangeType: TimeRangeType = 'today'
): Promise<CategoryStat[]> {
  const resp = await http.get<ApiResponse<{ list: CategoryStat[] }>>('/categories/sales', {
    params: {
      categoryId: categoryIdToParam(categoryId),
      rangeType: rangeTypeToParam(rangeType),
    },
  });
  return resp.data.data.list;
}

export async function getLowStockAlerts(
  limit = 20,
  categoryId?: number | null
): Promise<LowStockItem[]> {
  const resp = await http.get<ApiResponse<{ list: LowStockItem[] }>>('/inventory/low-stock', {
    params: {
      categoryId: categoryIdToParam(categoryId),
      limit,
    },
  });
  return resp.data.data.list;
}

export async function getRefundMetrics(
  categoryId?: number | null,
  rangeType: TimeRangeType = 'today'
): Promise<RefundMetrics> {
  const resp = await http.get<ApiResponse<RefundMetrics>>('/refund/metrics', {
    params: {
      categoryId: categoryIdToParam(categoryId),
      rangeType: rangeTypeToParam(rangeType),
    },
  });
  return resp.data.data;
}

export async function getCategoryRefundRank(
  categoryId?: number | null,
  rangeType: TimeRangeType = 'today'
): Promise<CategoryRefundStat[]> {
  const resp = await http.get<ApiResponse<{ list: CategoryRefundStat[] }>>('/refund/category-rank', {
    params: {
      categoryId: categoryIdToParam(categoryId),
      rangeType: rangeTypeToParam(rangeType),
    },
  });
  return resp.data.data.list;
}

export async function resetDatabase(force = true) {
  const resp = await http.post<ApiResponse<any>>(
    '/db/init',
    { force },
    { params: force ? { force: 1 } : undefined }
  );
  return resp.data;
}
