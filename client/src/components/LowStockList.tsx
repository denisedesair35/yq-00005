import React from 'react';
import type { LowStockItem } from '../types';

interface Props {
  data: LowStockItem[];
}

const STATUS_TEXT: Record<string, string> = {
  critical: '紧急',
  warning: '预警',
};

export const LowStockList: React.FC<Props> = ({ data }) => {
  const criticalCount = data.filter(d => d.stockStatus === 'critical').length;

  return (
    <div className="chart-card low-stock">
      <div className="card-title">
        <span className="bar" />
        低库存预警
        {data.length > 0 && (
          <span style={{
            marginLeft: 'auto',
            fontSize: 12,
            color: criticalCount > 0 ? '#ff7875' : '#ffa940',
            fontWeight: 600,
          }}>
            共 {data.length} 项 · 紧急 {criticalCount} 项
          </span>
        )}
      </div>
      <div className="chart-body">
        {data.length === 0 ? (
          <div className="data-empty">暂无低库存商品 ✓</div>
        ) : (
          <div className="stock-list">
            {data.map(item => {
              const pct = Math.min(100, Math.round((item.stockQuantity / item.warningThreshold) * 100));
              return (
                <div key={item.productId} className="stock-item">
                  <div className="stock-info">
                    <div className="stock-product-name" title={item.productName}>
                      {item.productName}
                    </div>
                    <div className="stock-meta">
                      <span>{item.categoryName}</span>
                      <span className={`stock-status-tag ${item.stockStatus}`}>
                        {STATUS_TEXT[item.stockStatus]}
                      </span>
                      <span>阈值 {item.warningThreshold}</span>
                    </div>
                  </div>
                  <div className="stock-progress-wrap">
                    <div className="stock-progress">
                      <div
                        className={`stock-progress-bar ${item.stockStatus}`}
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                    <div className={`stock-number ${item.stockStatus}`}>
                      {item.stockQuantity.toLocaleString()}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
};
