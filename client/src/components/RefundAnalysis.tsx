import React, { useMemo } from 'react';
import ReactECharts from 'echarts-for-react';
import type { RefundMetrics, CategoryRefundStat } from '../types';

interface Props {
  metrics: RefundMetrics;
  categoryRank: CategoryRefundStat[];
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

const REFUND_COLORS = [
  '#ff4d4f', '#ff7a45', '#ffa940', '#ffc53d', '#ffd666',
  '#ff85c0', '#b37feb', '#36cfc9',
];

export const RefundAnalysis: React.FC<Props> = ({ metrics, categoryRank }) => {
  const pieOption = useMemo(() => {
    const pieData = categoryRank.map((d, i) => ({
      value: d.refundAmount,
      name: d.categoryName,
      itemStyle: { color: REFUND_COLORS[i % REFUND_COLORS.length] },
      refundOrderCount: d.refundOrderCount,
    }));

    const total = categoryRank.reduce((s, d) => s + d.refundAmount, 0);

    return {
      backgroundColor: 'transparent',
      tooltip: {
        trigger: 'item',
        backgroundColor: 'rgba(14, 34, 66, 0.95)',
        borderColor: 'rgba(255, 77, 79, 0.4)',
        borderWidth: 1,
        textStyle: { color: '#e6f2ff', fontSize: 12 },
        formatter: (p: any) => {
          const amt = Number(p.value);
          return `<div style="font-weight:600;margin-bottom:4px;color:#ff8787">${p.name}</div>
            <div>退款金额：<span style="font-weight:600;color:#ff4d4f">¥${amt.toLocaleString()}</span></div>
            <div>退款订单：<span style="font-weight:600">${p.data?.refundOrderCount ?? ''}</span></div>
            <div>占比：<span style="font-weight:600">${p.percent}%</span></div>`;
        },
      },
      legend: {
        orient: 'vertical',
        right: 10,
        top: 'middle',
        textStyle: { color: '#8fb8e8', fontSize: 12 },
        itemWidth: 10,
        itemHeight: 10,
        itemGap: 8,
        formatter: (name: string) => {
          const item = categoryRank.find(d => d.categoryName === name);
          if (!item) return name;
          return `${name} ${item.percentage}%`;
        },
      },
      series: [
        {
          type: 'pie',
          radius: ['55%', '75%'],
          center: ['38%', '50%'],
          avoidLabelOverlap: true,
          itemStyle: {
            borderRadius: 4,
            borderColor: 'rgba(8, 20, 42, 0.9)',
            borderWidth: 2,
          },
          label: { show: false },
          labelLine: { show: false },
          emphasis: {
            scale: true,
            scaleSize: 5,
            itemStyle: {
              shadowBlur: 20,
              shadowColor: 'rgba(255, 77, 79, 0.4)',
            },
          },
          data: pieData,
        },
      ],
      graphic: total === 0 ? [{
        type: 'text',
        left: '38%',
        top: 'middle',
        style: {
          text: '暂无数据',
          fill: '#7297bf',
          fontSize: 13,
          textAlign: 'center',
        },
      }] : undefined,
    };
  }, [categoryRank]);

  return (
    <div className="chart-card refund-analysis">
      <div className="card-title">
        <span className="bar" />
        退款分析
      </div>
      <div className="chart-body refund-body">
        <div className="refund-left">
          <div className="refund-metric-item">
            <span className="refund-metric-label">退款订单数</span>
            <span className="refund-metric-value">
              {metrics.refundOrderCount.toLocaleString()}
              <span className="refund-metric-unit">单</span>
            </span>
          </div>
          <div className="refund-metric-item">
            <span className="refund-metric-label">退款金额</span>
            <span className="refund-metric-value">
              {formatMoney(metrics.refundAmount)}
              <span className="refund-metric-unit">{moneyUnit(metrics.refundAmount)}</span>
            </span>
          </div>
          <div className="refund-metric-item">
            <span className="refund-metric-label">退款率</span>
            <span className="refund-metric-value">
              {metrics.refundRate.toFixed(2)}
              <span className="refund-metric-unit">%</span>
            </span>
          </div>
        </div>
        <div className="refund-right">
          <div className="refund-pie-title">
            <span className="dot refund-dot" />
            类目退款金额排行
          </div>
          <div className="refund-pie-chart">
            {categoryRank.length === 0 ? (
              <div className="data-empty">暂无退款数据</div>
            ) : (
              <ReactECharts
                option={pieOption}
                style={{ width: '100%', height: '100%' }}
                opts={{ renderer: 'canvas' }}
                notMerge
              />
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
