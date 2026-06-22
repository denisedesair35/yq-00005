import React, { useMemo } from 'react';
import ReactECharts from 'echarts-for-react';
import type { CategoryStat } from '../types';

interface Props {
  data: CategoryStat[];
}

const PIE_COLORS = [
  '#3ea0ff', '#00e676', '#ffc83d', '#ff7a45', '#b37feb', '#36cfc9',
  '#ff85c0', '#597ef7',
];

export const CategoryPie: React.FC<Props> = ({ data }) => {
  const option = useMemo(() => {
    const total = data.reduce((s, d) => s + d.salesAmount, 0);
    const pieData = data.map((d, i) => ({
      value: d.salesAmount,
      name: d.categoryName,
      itemStyle: { color: PIE_COLORS[i % PIE_COLORS.length] },
    }));

    return {
      backgroundColor: 'transparent',
      tooltip: {
        trigger: 'item',
        backgroundColor: 'rgba(14, 34, 66, 0.95)',
        borderColor: 'rgba(64, 158, 255, 0.4)',
        borderWidth: 1,
        textStyle: { color: '#e6f2ff', fontSize: 12 },
        formatter: (p: any) => {
          const amt = Number(p.value);
          return `<div style="font-weight:600;margin-bottom:4px;color:#66c8ff">${p.name}</div>
            <div>销售额：<span style="font-weight:600;color:#00e676">¥${amt.toLocaleString()}</span></div>
            <div>订单数：<span style="font-weight:600">${p.data?.orderCount ?? ''}</span></div>
            <div>占比：<span style="font-weight:600">${p.percent}%</span></div>`;
        },
      },
      legend: {
        orient: 'vertical',
        right: 6,
        top: 'center',
        textStyle: { color: '#8fb8e8', fontSize: 12 },
        itemWidth: 10,
        itemHeight: 10,
        itemGap: 12,
        formatter: (name: string) => {
          const item = data.find(d => d.categoryName === name);
          if (!item) return name;
          const pct = item.percentage;
          return `${name}  ${pct}%`;
        },
      },
      series: [
        {
          type: 'pie',
          radius: ['48%', '72%'],
          center: ['35%', '50%'],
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
            scaleSize: 6,
            itemStyle: {
              shadowBlur: 20,
              shadowColor: 'rgba(62, 160, 255, 0.4)',
            },
          },
          data: pieData,
        },
      ],
      graphic: total === 0 ? [{
        type: 'text',
        left: '35%',
        top: 'middle',
        style: {
          text: '暂无数据',
          fill: '#7297bf',
          fontSize: 13,
          textAlign: 'center',
        },
      }] : undefined,
    };
  }, [data]);

  return (
    <div className="chart-card category-pie">
      <div className="card-title"><span className="bar" />类目销售占比</div>
      <div className="chart-body">
        <ReactECharts
          option={option}
          style={{ width: '100%', height: '100%' }}
          opts={{ renderer: 'canvas' }}
          notMerge
        />
      </div>
    </div>
  );
};
