import React from 'react';
import type { CoreMetrics } from '../types';

interface Props {
  data: CoreMetrics;
}

function formatMoney(n: number): string {
  if (n >= 100000000) return (n / 100000000).toFixed(2);
  if (n >= 10000) return (n / 10000).toFixed(2);
  return n.toFixed(2);
}

function moneyUnit(n: number): string {
  if (n >= 100000000) return '亿';
  if (n >= 10000) return '万';
  return '元';
}

export const MetricCards: React.FC<Props> = ({ data }) => {
  return (
    <div className="metrics-row">
      <div className="metric-card sales">
        <div className="corner-br" />
        <div className="metric-label">
          <span className="dot" />
          今日销售额
        </div>
        <div className="metric-value">
          {formatMoney(data.totalSales)}
          <span className="metric-unit">{moneyUnit(data.totalSales)}</span>
        </div>
        <div className="metric-sub">实际成交额，已扣除退款</div>
      </div>

      <div className="metric-card orders">
        <div className="corner-br" />
        <div className="metric-label">
          <span className="dot" />
          今日订单数
        </div>
        <div className="metric-value">
          {data.orderCount.toLocaleString()}
          <span className="metric-unit">单</span>
        </div>
        <div className="metric-sub">有效订单（已付款/已发货/已完成）</div>
      </div>

      <div className="metric-card avg">
        <div className="corner-br" />
        <div className="metric-label">
          <span className="dot" />
          客单价
        </div>
        <div className="metric-value">
          {data.avgOrderValue.toFixed(2)}
          <span className="metric-unit">元</span>
        </div>
        <div className="metric-sub">销售额 / 订单数</div>
      </div>

      <div className="metric-card refund">
        <div className="corner-br" />
        <div className="metric-label">
          <span className="dot" />
          退款订单数
        </div>
        <div className="metric-value">
          {data.refundOrderCount.toLocaleString()}
          <span className="metric-unit">单</span>
        </div>
        <div className="metric-sub">今日状态为退款的订单</div>
      </div>
    </div>
  );
};
