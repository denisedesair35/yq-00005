export type TimeRangeType = 'today' | '7days' | '30days';

export interface Category {
  id: number;
  name: string;
}

export interface CoreMetrics {
  totalSales: number;
  orderCount: number;
  avgOrderValue: number;
  refundOrderCount: number;
  refundAmount: number;
  refundRate: number;
}

export interface HourlyPoint {
  hourLabel: string;
  sales: number;
  orders: number;
}

export interface DailyPoint {
  dayLabel: string;
  sales: number;
  orders: number;
}

export type TrendPoint = HourlyPoint | DailyPoint;

export interface ProductRank {
  rank: number;
  productId: number;
  productName: string;
  categoryId: number;
  categoryName: string;
  quantity: number;
  salesAmount: number;
}

export interface CategoryStat {
  categoryId: number;
  categoryName: string;
  salesAmount: number;
  orderCount: number;
  percentage: number;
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

export interface RefundMetrics {
  refundOrderCount: number;
  refundAmount: number;
  refundRate: number;
  totalOrderCount: number;
}

export interface CategoryRefundStat {
  categoryId: number;
  categoryName: string;
  refundAmount: number;
  refundOrderCount: number;
  percentage: number;
}

export interface DashboardData {
  metrics: CoreMetrics;
  trend: TrendPoint[];
  topProducts: ProductRank[];
  categorySales: CategoryStat[];
  lowStock: LowStockItem[];
  categories: Category[];
  refundMetrics: RefundMetrics;
  categoryRefundRank: CategoryRefundStat[];
  updatedAt: string;
  rangeType: TimeRangeType;
}

export interface ApiResponse<T> {
  code: number;
  message: string;
  data: T;
}
