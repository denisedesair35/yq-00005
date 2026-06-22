export interface Category {
  id: number;
  name: string;
}

export interface CoreMetrics {
  totalSales: number;
  orderCount: number;
  avgOrderValue: number;
  refundOrderCount: number;
}

export interface HourlyPoint {
  hourLabel: string;
  sales: number;
  orders: number;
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

export interface DashboardData {
  metrics: CoreMetrics;
  trend: HourlyPoint[];
  topProducts: ProductRank[];
  categorySales: CategoryStat[];
  lowStock: LowStockItem[];
  categories: Category[];
  updatedAt: string;
}

export interface ApiResponse<T> {
  code: number;
  message: string;
  data: T;
}
