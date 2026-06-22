import React, { useCallback, useEffect, useMemo, useState } from 'react';
import type { Category, DashboardData, TimeRangeType } from './types';
import { getDashboardData } from './services/api';
import { MetricCards } from './components/MetricCards';
import { TrendChart } from './components/TrendChart';
import { CategoryPie } from './components/CategoryPie';
import { ProductRankList } from './components/ProductRankList';
import { LowStockList } from './components/LowStockList';
import { RefundAnalysis } from './components/RefundAnalysis';

function pad(n: number, len = 2): string {
  return String(n).padStart(len, '0');
}

function formatNow(d: Date): string {
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`;
}

const REFRESH_MS = 30_000;
const CATEGORY_ALL: Category = { id: 0, name: '全部类目' };

const TIME_RANGE_OPTIONS: { value: TimeRangeType; label: string }[] = [
  { value: 'today', label: '今日' },
  { value: '7days', label: '近 7 天' },
  { value: '30days', label: '近 30 天' },
];

const App: React.FC = () => {
  const [categories, setCategories] = useState<Category[]>([]);
  const [selectedCategoryId, setSelectedCategoryId] = useState<number>(0);
  const [selectedRangeType, setSelectedRangeType] = useState<TimeRangeType>('today');
  const [dashData, setDashData] = useState<DashboardData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [now, setNow] = useState(new Date());

  const currentCategory = useMemo(() => {
    if (!selectedCategoryId) return CATEGORY_ALL;
    return categories.find(c => c.id === selectedCategoryId) ?? CATEGORY_ALL;
  }, [categories, selectedCategoryId]);

  const fetchData = useCallback(async (catId: number, rangeType: TimeRangeType) => {
    try {
      setLoading(true);
      setError(null);
      const data = await getDashboardData(catId || undefined, rangeType);
      setDashData(data);
      if (data.categories?.length && !categories.length) {
        setCategories(data.categories);
      }
    } catch (e: any) {
      console.error('[Load dashboard failed]', e);
      setError(e?.message || '加载数据失败');
    } finally {
      setLoading(false);
    }
  }, [categories.length]);

  useEffect(() => {
    fetchData(selectedCategoryId, selectedRangeType);
  }, [fetchData, selectedCategoryId, selectedRangeType]);

  useEffect(() => {
    const t = setInterval(() => fetchData(selectedCategoryId, selectedRangeType), REFRESH_MS);
    return () => clearInterval(t);
  }, [fetchData, selectedCategoryId, selectedRangeType]);

  useEffect(() => {
    const t = setInterval(() => setNow(new Date()), 1000);
    return () => clearInterval(t);
  }, []);

  const dateStr = useMemo(() => {
    const d = now;
    const weeks = ['周日', '周一', '周二', '周三', '周四', '周五', '周六'];
    return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${weeks[d.getDay()]}`;
  }, [now]);

  const onCategoryChange = (e: React.ChangeEvent<HTMLSelectElement>) => {
    const id = Number(e.target.value);
    setSelectedCategoryId(id);
  };

  const onRangeChange = (value: TimeRangeType) => {
    setSelectedRangeType(value);
  };

  return (
    <div className="dashboard">
      <header className="dashboard-header">
        <div className="dashboard-title">电商实时经营大屏</div>
        <div className="header-info">
          <div className="header-time">
            <span className="date">{dateStr}</span>
            <span>{formatNow(now)}</span>
          </div>
          <div className="time-range-filter">
            <label htmlFor="timeRangeSelect">时间范围：</label>
            <div className="time-range-tabs">
              {TIME_RANGE_OPTIONS.map(opt => (
                <button
                  key={opt.value}
                  className={`time-range-tab ${selectedRangeType === opt.value ? 'active' : ''}`}
                  onClick={() => onRangeChange(opt.value)}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>
          <div className="category-filter">
            <label htmlFor="categorySelect">类目筛选：</label>
            <select
              id="categorySelect"
              className="category-select"
              value={currentCategory.id}
              onChange={onCategoryChange}
            >
              <option value={CATEGORY_ALL.id}>{CATEGORY_ALL.name}</option>
              {categories.map(c => (
                <option key={c.id} value={c.id}>{c.name}</option>
              ))}
            </select>
          </div>
        </div>
      </header>

      <main className="dashboard-main" style={{ position: 'relative' }}>
        {loading && (
          <div className="loading-mask">
            <div className="loading-spinner" />
          </div>
        )}
        {error && (
          <div style={{
            position: 'absolute', top: 20, left: '50%', transform: 'translateX(-50%)',
            zIndex: 20, background: 'rgba(255,77,79,0.15)', border: '1px solid rgba(255,77,79,0.4)',
            color: '#ff7875', padding: '8px 18px', borderRadius: 4, fontSize: 13,
          }}>
            {error}
          </div>
        )}

        {dashData && (
          <>
            <MetricCards data={dashData.metrics} rangeType={dashData.rangeType} />
            <TrendChart data={dashData.trend} rangeType={dashData.rangeType} />
            <CategoryPie data={dashData.categorySales} />
            <ProductRankList data={dashData.topProducts} />
            <LowStockList data={dashData.lowStock} />
            <RefundAnalysis
              metrics={dashData.refundMetrics}
              categoryRank={dashData.categoryRefundRank}
            />
          </>
        )}
      </main>
    </div>
  );
};

export default App;
