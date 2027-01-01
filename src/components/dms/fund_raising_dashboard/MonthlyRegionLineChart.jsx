import React, { useEffect, useMemo, useRef } from 'react';
import { Chart, registerables } from 'chart.js';

Chart.register(...registerables);

const LINE_COLORS = [
  '#3b82f6',
  '#f97316',
  '#10b981',
  '#f59e0b',
  '#8b5cf6',
  '#06b6d4',
  '#ec4899',
  '#64748b',
];

function toMillions(value) {
  if (value == null || value === '') return null;
  const n = Number(value);
  if (!Number.isFinite(n)) return null;
  return n / 1_000_000;
}

const MonthlyRegionLineChart = ({ labels = [], series = [] }) => {
  const canvasRef = useRef(null);
  const chartRef = useRef(null);

  const chartData = useMemo(() => {
    if (!labels.length || !series.length) return null;
    return {
      labels,
      datasets: series.map((item, index) => {
        const color = LINE_COLORS[index % LINE_COLORS.length];
        const values = (item.values || []).map(toMillions);
        const lastIndex = values.reduce(
          (found, value, i) => (value == null ? found : i),
          -1,
        );
        return {
          label: item.region_name,
          data: values,
          borderColor: color,
          backgroundColor: color,
          borderWidth: 2.5,
          tension: 0.25,
          pointRadius: values.map((_, i) => (i === lastIndex ? 5 : 0)),
          pointHoverRadius: 6,
          pointBackgroundColor: color,
          pointBorderColor: color,
          spanGaps: false,
        };
      }),
    };
  }, [labels, series]);

  useEffect(() => {
    if (!canvasRef.current || !chartData) return undefined;
    if (chartRef.current) {
      chartRef.current.destroy();
      chartRef.current = null;
    }
    chartRef.current = new Chart(canvasRef.current, {
      type: 'line',
      data: chartData,
      options: {
        responsive: true,
        maintainAspectRatio: false,
        interaction: { mode: 'index', intersect: false },
        plugins: {
          legend: {
            display: true,
            position: 'top',
            align: 'start',
            labels: {
              usePointStyle: false,
              boxWidth: 18,
              boxHeight: 3,
              color: '#334155',
              font: { size: 13, weight: '600' },
              padding: 16,
            },
          },
          tooltip: {
            callbacks: {
              label: (ctx) => {
                const millions = Number(ctx.raw);
                const rupees = Number.isFinite(millions) ? millions * 1_000_000 : 0;
                return `${ctx.dataset.label}: Rs ${Math.round(rupees).toLocaleString('en-US')} (${millions.toFixed(2)}M)`;
              },
            },
          },
        },
        scales: {
          x: {
            grid: { display: false },
            ticks: { color: '#64748b', font: { size: 12 } },
            border: { display: false },
          },
          y: {
            beginAtZero: true,
            grid: { color: '#eef2f7' },
            ticks: {
              color: '#64748b',
              font: { size: 12 },
              callback: (value) => Number(value).toFixed(1),
            },
            border: { display: false },
          },
        },
      },
    });
    return () => {
      if (chartRef.current) {
        chartRef.current.destroy();
        chartRef.current = null;
      }
    };
  }, [chartData]);

  if (!chartData) return null;

  return (
    <div className="tp-line-chart">
      <canvas ref={canvasRef} />
    </div>
  );
};

export default MonthlyRegionLineChart;
