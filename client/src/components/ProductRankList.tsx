import React from 'react';
import type { ProductRank } from '../types';

interface Props {
  data: ProductRank[];
}

export const ProductRankList: React.FC<Props> = ({ data }) => {
  return (
    <div className="chart-card products-rank">
      <div className="card-title"><span className="bar" />商品销量排行 TOP 10</div>
      <div className="chart-body">
        {data.length === 0 ? (
          <div className="data-empty">暂无数据</div>
        ) : (
          <div className="rank-list">
            {data.map(item => (
              <div
                key={item.productId}
                className={`rank-item top-${item.rank <= 3 ? item.rank : ''}`}
              >
                <div className="rank-no">{item.rank}</div>
                <div className="rank-product-info">
                  <div className="rank-product-name" title={item.productName}>
                    {item.productName}
                  </div>
                  <div className="rank-category-tag">{item.categoryName}</div>
                </div>
                <div className="rank-quantity">{item.quantity.toLocaleString()} 件</div>
                <div className="rank-amount">¥{item.salesAmount.toLocaleString()}</div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};
