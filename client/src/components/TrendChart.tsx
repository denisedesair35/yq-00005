import React, { useMemo } from 'react';
import ReactECharts from 'echarts-for-react';
import type { TrendPoint, TimeRangeType } from '../types';

interface Props {
  data: TrendPoint[];
  rangeType: TimeRangeType;
}

export const TrendChart: React.FC<Props> = ({ data, rangeType }) => {
  const option = useMemo(() => {
    const isHourly = rangeType === 'today';
    const xAxis = data.map(d => isHourly ? (d as any).hourLabel : (d as any).dayLabel);
    const sales = data.map(d => d.sales);
    const orders = data.map(d => d.orders);
    const title = isHourly ? '近 24 小时销售趋势' : '销售趋势';

    return {
      backgroundColor: 'transparent',
      tooltip: {
        trigger: 'axis',
        backgroundColor: 'rgba(14, 34, 66, 0.95)',
        borderColor: 'rgba(64, 158, 255, 0.4)',
        borderWidth: 1,
        textStyle: { color: '#e6f2ff', fontSize: 12 },
        axisPointer: {
          type: 'line',
          lineStyle: { color: 'rgba(64, 158, 255, 0.3)', type: 'dashed' },
        },
        formatter: (params: any[]) => {
          const t = params[0]?.axisValue || '';
          let html = `<div style="font-weight:600;margin-bottom:6px;color:#66c8ff">${t}</div>`;
          params.forEach((p: any) => {
            const v = p.seriesName === '销售额'
              ? `¥${Number(p.value).toLocaleString()}`
              : `${Number(p.value).toLocaleString()} 单`;
            html += `<div style="display:flex;align-items:center;gap:8px;margin:3px 0">
              <span style="display:inline-block;width:8px;height:8px;border-radius:50%;background:${p.color}"></span>
              <span>${p.seriesName}：</span><span style="font-weight:600">${v}</span>
            </div>`;
          });
          return html;
        },
      },
      legend: {
        right: 0,
        top: -4,
        textStyle: { color: '#8fb8e8', fontSize: 12 },
        itemWidth: 14,
        itemHeight: 8,
        itemGap: 20,
      },
      grid: {
        left: 48,
        right: 54,
        top: 36,
        bottom: 28,
      },
      xAxis: {
        type: 'category',
        data: xAxis,
        axisLine: { lineStyle: { color: 'rgba(64, 158, 255, 0.2)' } },
        axisTick: { show: false },
        axisLabel: {
          color: '#7297bf',
          fontSize: 11,
          interval: isHourly ? 2 : 'auto',
          hideOverlap: true,
        },
      },
      yAxis: [
        {
          type: 'value',
          name: '销售额',
          nameTextStyle: { color: '#7297bf', fontSize: 11, padding: [0, 0, 0, 30] },
          axisLine: { show: false },
          axisTick: { show: false },
          splitLine: { lineStyle: { color: 'rgba(64, 158, 255, 0.08)', type: 'dashed' } },
          axisLabel: {
            color: '#7297bf',
            fontSize: 11,
            formatter: (v: number) => v >= 10000 ? `${(v / 10000).toFixed(1)}万` : String(v),
          },
        },
        {
          type: 'value',
          name: '订单数',
          nameTextStyle: { color: '#7297bf', fontSize: 11, padding: [0, 30, 0, 0] },
          axisLine: { show: false },
          axisTick: { show: false },
          splitLine: { show: false },
          axisLabel: {
            color: '#7297bf',
            fontSize: 11,
          },
        },
      ],
      series: [
        {
          name: '销售额',
          type: 'line',
          yAxisIndex: 0,
          smooth: true,
          showSymbol: false,
          symbol: 'circle',
          symbolSize: 6,
          lineStyle: {
            width: 2.5,
            color: {
              type: 'linear', x: 0, y: 0, x2: 1, y2: 0,
              colorStops: [
                { offset: 0, color: '#00e676' },
                { offset: 1, color: '#3ea0ff' },
              ],
            },
          },
          itemStyle: { color: '#00e676' },
          areaStyle: {
            color: {
              type: 'linear', x: 0, y: 0, x2: 0, y2: 1,
              colorStops: [
                { offset: 0, color: 'rgba(62, 160, 255, 0.35)' },
                { offset: 1, color: 'rgba(62, 160, 255, 0.0)' },
              ],
            },
          },
          data: sales,
        },
        {
          name: '订单数',
          type: 'bar',
          yAxisIndex: 1,
          barWidth: isHourly ? 12 : 18,
          itemStyle: {
            color: {
              type: 'linear', x: 0, y: 0, x2: 0, y2: 1,
              colorStops: [
                { offset: 0, color: 'rgba(255, 200, 61, 0.9)' },
                { offset: 1, color: 'rgba(255, 200, 61, 0.15)' },
              ],
            },
            borderRadius: [4, 4, 0, 0],
          },
          data: orders,
        },
      ],
    };
  }, [data, rangeType]);

  const titleText = rangeType === 'today' ? '近 24 小时销售趋势' : '近 ' + (rangeType === '7days' ? '7 天' : '30 天') + ' 销售趋势';

  return (
    <div className="chart-card trend-chart">
      <div className="card-title"><span className="bar" />{titleText}</div>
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
