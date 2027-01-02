import Chart from 'chart.js/auto';
import type { ChartConfiguration } from 'chart.js/auto';
import { useEffect, useRef } from 'react';
import type { ReactNode } from 'react';
import type { ActivityPoint, ChartSlice } from '../lib/analytics';

const COLORS = ['#6b8aff', '#10b981', '#f59e0b', '#ef4444', '#8b5cf6'];
const FUNNEL_COLORS = ['#6b8aff', '#a78bfa', '#f59e0b', '#10b981', '#34d399'];

export const ChartCard = ({ title, children }: { title: string; children: ReactNode }) => (
    <div className="chart-card">
        <h3>{title}</h3>
        <div className="chart-content">{children}</div>
    </div>
);

const ChartCanvas = ({ config, label, maxHeight }: { config: ChartConfiguration; label: string; maxHeight: string }) => {
    const canvasRef = useRef<HTMLCanvasElement>(null);
    // Redraw when the contents change, not on every render.
    const contents = JSON.stringify(config);
    useEffect(() => {
        if (!canvasRef.current) return;
        const chart = new Chart(canvasRef.current, JSON.parse(contents) as ChartConfiguration);
        return () => chart.destroy();
    }, [contents]);
    return <canvas ref={canvasRef} role="img" aria-label={label} style={{ maxHeight }} />;
};

export const ActivityChart = ({ data }: { data: ActivityPoint[] }) => {
    const highest = Math.max(...data.flatMap(d => [d.applications, d.followUps, d.responded]));
    const stepSize = highest <= 10 ? 1 : highest <= 20 ? 2 : highest <= 50 ? 5 : highest <= 100 ? 10 : 20;
    // A few points need larger dots to be noticed.
    const points = data.length <= 3 ? { pointRadius: 5, pointHoverRadius: 7 } : { pointRadius: 2, pointHoverRadius: 3 };
    const line = (label: string, color: string, values: number[]) =>
        ({ label, data: values, borderColor: color, backgroundColor: `${color}33`, fill: false, tension: 0.2, ...points });

    return <ChartCanvas label="Applications and responses over time" maxHeight="200px" config={{
        type: 'line',
        data: {
            labels: data.map(d => d.label),
            datasets: [
                line('Applications', '#6b8aff', data.map(d => d.applications)),
                line('Responses and rejections', '#f59e0b', data.map(d => d.followUps)),
                line('Actual callbacks', '#10b981', data.map(d => d.responded)),
            ],
        },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            interaction: { mode: 'index', intersect: false },
            plugins: { legend: { position: 'top' } },
            scales: { y: { beginAtZero: true, ticks: { stepSize } } },
        },
    }} />;
};

export const PieChart = ({ data, label }: { data: ChartSlice[]; label: string }) => (
    <ChartCanvas label={label} maxHeight="300px" config={{
        type: 'pie',
        data: {
            labels: data.map(d => d.label),
            datasets: [{ data: data.map(d => d.value), backgroundColor: COLORS.slice(0, data.length), borderWidth: 2, borderColor: '#0a0e1a' }],
        },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            plugins: { legend: { position: 'right', labels: { color: '#9ca3af', padding: 15 } } },
        },
    }} />
);

export const FunnelChart = ({ data }: { data: ChartSlice[] }) => {
    const stages = data.filter(d => d.value > 0);
    const total = stages.reduce((sum, d) => sum + d.value, 0);
    return (
        <div style={{ width: '100%', minHeight: '300px' }}>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '20px', width: '100%', padding: '20px 0' }}>
                {stages.map((stage, index) => {
                    const percent = (stage.value / total) * 100;
                    const size = Math.max(60, 80 - index * 8);
                    const color = FUNNEL_COLORS[index % FUNNEL_COLORS.length];
                    return (
                        <div key={stage.label} style={{ display: 'flex', alignItems: 'center', gap: '16px' }}>
                            <div style={{ width: size, height: size, borderRadius: '50%', backgroundColor: color, display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0, fontWeight: 700, fontSize: '18px', color: '#111111' }}>{percent.toFixed(1)}%</div>
                            <div style={{ flex: 1, display: 'flex', flexDirection: 'column', gap: '6px' }}>
                                <div style={{ height: '32px', backgroundColor: color, borderRadius: '4px', width: `${Math.max(percent, 15)}%`, minWidth: '60px' }} />
                                <div style={{ display: 'flex', gap: '8px', fontSize: '12px', color: 'var(--text-tertiary)' }}>
                                    <span style={{ fontWeight: 600, color: 'var(--text-secondary)' }}>{stage.label}</span><span>{stage.value.toLocaleString()}</span>
                                </div>
                            </div>
                        </div>
                    );
                })}
            </div>
        </div>
    );
};
