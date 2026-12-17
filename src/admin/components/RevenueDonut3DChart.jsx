import React, { useEffect, useRef } from 'react';
import Highcharts from 'highcharts';
import { useTheme } from '../../context/ThemeContext';

const MONTH_NAMES = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

export default function RevenueDonut3DChart({ monthlyRevenue = [] }) {
  const containerRef = useRef(null);
  const chartInstanceRef = useRef(null);
  const { isDark } = useTheme();

  useEffect(() => {
    if (!containerRef.current || monthlyRevenue.length === 0) return;

    const categories = monthlyRevenue.map(
      (r) => `${MONTH_NAMES[(Number(r.month) - 1) % 12]} ${r.year || ''}`.trim()
    );
    const values = monthlyRevenue.map((r) => parseFloat(r.revenue) || 0);

    const accentGold = isDark ? '#E2BC73' : '#A67C4E';
    const markerHalo = isDark ? 'rgba(226, 188, 115, 0.28)' : 'rgba(166, 124, 78, 0.22)';
    const fillStart = isDark ? 'rgba(226, 188, 115, 0.34)' : 'rgba(184, 146, 106, 0.28)';
    const fillEnd = isDark ? 'rgba(226, 188, 115, 0.01)' : 'rgba(184, 146, 106, 0.01)';
    const textColor = isDark ? '#F5EFE6' : '#1E1B18';
    const mutedText = isDark ? '#9E958A' : '#7A7167';
    const gridColor = isDark ? 'rgba(255, 255, 255, 0.06)' : 'rgba(30, 27, 24, 0.07)';
    const tooltipBg = isDark ? '#181614' : '#FFFFFF';
    const tooltipBorder = isDark ? 'rgba(226, 188, 115, 0.45)' : '#D9CEC0';

    if (chartInstanceRef.current) {
      chartInstanceRef.current.destroy();
    }

    chartInstanceRef.current = Highcharts.chart(containerRef.current, {
      chart: {
        type: 'areaspline',
        backgroundColor: 'transparent',
        height: 310,
        spacing: [12, 16, 14, 10],
        style: {
          fontFamily: "'Jost', 'Inter', sans-serif"
        }
      },
      credits: { enabled: false },
      title: { text: null },
      subtitle: { text: null },
      xAxis: {
        categories,
        lineColor: gridColor,
        tickColor: gridColor,
        gridLineWidth: 1,
        gridLineColor: gridColor,
        labels: {
          style: {
            color: mutedText,
            fontSize: '0.78rem',
            fontWeight: '400'
          },
          y: 22
        },
        crosshair: {
          width: 1,
          color: isDark ? 'rgba(226, 188, 115, 0.3)' : 'rgba(166, 124, 78, 0.35)',
          dashStyle: 'ShortDash'
        }
      },
      yAxis: {
        title: { text: null },
        min: 0,
        gridLineColor: gridColor,
        labels: {
          style: {
            color: mutedText,
            fontSize: '0.76rem'
          },
          formatter: function () {
            if (this.value === 0) return 'PKR 0';
            if (this.value >= 1000) {
              const k = this.value / 1000;
              return `PKR ${Number.isInteger(k) ? k : k.toFixed(1)}K`;
            }
            return `PKR ${this.value}`;
          }
        }
      },
      legend: { enabled: false },
      tooltip: {
        backgroundColor: tooltipBg,
        borderColor: tooltipBorder,
        borderWidth: 1,
        borderRadius: 6,
        shadow: {
          color: 'rgba(0,0,0,0.16)',
          offsetX: 0,
          offsetY: 6,
          opacity: 0.25,
          width: 12
        },
        padding: 12,
        useHTML: true,
        style: { color: textColor },
        formatter: function () {
          return `
            <div style="font-family: 'Jost', sans-serif; min-width: 120px;">
              <div style="font-size: 0.74rem; color: ${mutedText}; margin-bottom: 4px;">${this.x}</div>
              <div style="display: flex; align-items: center; gap: 7px; font-size: 0.92rem; font-weight: 600; color: ${textColor};">
                <span style="width: 8px; height: 8px; border-radius: 50%; background: ${accentGold}; display: inline-block;"></span>
                PKR ${Number(this.y || 0).toLocaleString()}
              </div>
            </div>
          `;
        }
      },
      plotOptions: {
        areaspline: {
          lineWidth: 2.8,
          color: accentGold,
          fillColor: {
            linearGradient: { x1: 0, y1: 0, x2: 0, y2: 1 },
            stops: [
              [0, fillStart],
              [1, fillEnd]
            ]
          },
          marker: {
            enabled: true,
            radius: 5,
            fillColor: accentGold,
            lineWidth: 4,
            lineColor: markerHalo,
            states: {
              hover: {
                enabled: true,
                radius: 6.5,
                lineWidth: 6,
                lineColor: markerHalo
              }
            }
          }
        }
      },
      series: [
        {
          name: 'Revenue',
          data: values
        }
      ]
    });

    return () => {
      if (chartInstanceRef.current) {
        chartInstanceRef.current.destroy();
        chartInstanceRef.current = null;
      }
    };
  }, [monthlyRevenue, isDark]);

  return (
    <div>
      {/* Custom Luxury Header Matching Reference & Rosin UI */}
      <div style={{
        display: 'flex',
        alignItems: 'flex-start',
        justifyContent: 'space-between',
        flexWrap: 'wrap',
        gap: '12px',
        marginBottom: '12px'
      }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
          <div style={{ display: 'flex', alignItems: 'flex-end', gap: '3px', height: '20px', paddingBottom: '2px' }} aria-hidden="true">
            <span style={{ width: '3px', height: '9px', background: 'var(--admin-gold)', borderRadius: '1px' }} />
            <span style={{ width: '3px', height: '14px', background: 'var(--admin-gold)', borderRadius: '1px' }} />
            <span style={{ width: '3px', height: '19px', background: 'var(--admin-gold)', borderRadius: '1px' }} />
          </div>
          <div>
            <h3 style={{
              fontFamily: 'var(--font-heading)',
              fontSize: '1.45rem',
              fontWeight: 600,
              color: 'var(--text-primary)',
              margin: 0,
              lineHeight: 1.15
            }}>
              Revenue Analytics
            </h3>
            <div style={{ fontSize: '0.78rem', color: 'var(--admin-text-muted)', marginTop: '2px' }}>
              Last 6 Months Revenue Overview
            </div>
          </div>
        </div>

        <div style={{
          display: 'inline-flex',
          alignItems: 'center',
          gap: '7px',
          fontSize: '0.78rem',
          fontWeight: 500,
          color: 'var(--text-secondary)',
          padding: '4px 10px',
          background: 'var(--admin-surface-2)',
          border: '1px solid var(--admin-border)'
        }}>
          <span style={{
            width: '8px',
            height: '8px',
            borderRadius: '50%',
            background: 'var(--admin-gold)',
            display: 'inline-block'
          }} />
          <span>Revenue</span>
        </div>
      </div>

      <div ref={containerRef} style={{ width: '100%', minHeight: '310px' }} />
    </div>
  );
}
