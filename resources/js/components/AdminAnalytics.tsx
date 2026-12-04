import {
    BankOutlined,
    DollarOutlined,
    LineChartOutlined,
    LinkOutlined,
    MoneyCollectOutlined,
    PercentageOutlined,
    ShoppingCartOutlined,
    TeamOutlined,
    UserAddOutlined,
    UserOutlined,
} from '@ant-design/icons';
import { Alert, Card, DatePicker, Skeleton } from 'antd';
import { BarChart, PieChart } from 'echarts/charts';
import { GridComponent, LegendComponent, TooltipComponent } from 'echarts/components';
import { init, use, type EChartsCoreOption, type EChartsType } from 'echarts/core';
import { CanvasRenderer } from 'echarts/renderers';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { vnd } from '../lib/sessionApi';
import useApi from '../lib/useApi';

use([BarChart, PieChart, GridComponent, LegendComponent, TooltipComponent, CanvasRenderer]);

type Metrics = Record<string, number | string | null>;
type Metric = { key: string; label: string; icon: ReactNode; tone: keyof typeof tones; neutral?: boolean };

const tones = {
    emerald: [
        'text-emerald-600 dark:text-emerald-400',
        'from-emerald-400 to-emerald-600 shadow-emerald-500/30',
        'from-emerald-100 dark:from-emerald-900/20',
    ],
    blue: [
        'text-blue-600 dark:text-blue-400',
        'from-blue-400 to-blue-600 shadow-blue-500/30',
        'from-blue-100 dark:from-blue-900/20',
    ],
    rose: [
        'text-rose-600 dark:text-rose-400',
        'from-rose-400 to-rose-600 shadow-rose-500/30',
        'from-rose-100 dark:from-rose-900/20',
    ],
    amber: [
        'text-amber-600 dark:text-amber-400',
        'from-amber-400 to-amber-600 shadow-amber-500/30',
        'from-amber-100 dark:from-amber-900/20',
    ],
    purple: [
        'text-purple-600 dark:text-purple-400',
        'from-purple-400 to-purple-600 shadow-purple-500/30',
        'from-purple-100 dark:from-purple-900/20',
    ],
    indigo: [
        'text-indigo-600 dark:text-indigo-400',
        'from-indigo-400 to-indigo-600 shadow-indigo-500/30',
        'from-indigo-100 dark:from-indigo-900/20',
    ],
    orange: [
        'text-orange-600 dark:text-orange-400',
        'from-orange-400 to-orange-600 shadow-orange-500/30',
        'from-orange-100 dark:from-orange-900/20',
    ],
    pink: [
        'text-pink-600 dark:text-pink-400',
        'from-pink-400 to-pink-600 shadow-pink-500/30',
        'from-pink-100 dark:from-pink-900/20',
    ],
} as const;

const finance: Metric[] = [
    { key: 'total_commission', label: 'Hoa hồng sàn', icon: <BankOutlined />, tone: 'emerald' },
    { key: 'total_user_commission', label: 'Hoa hồng người dùng', icon: <UserOutlined />, tone: 'blue' },
    { key: 'total_fee', label: 'Phí dịch vụ + Thuế', icon: <PercentageOutlined />, tone: 'rose' },
    { key: 'total_profit', label: 'Lợi nhuận (Ước tính)', icon: <MoneyCollectOutlined />, tone: 'amber' },
];
const members: Metric[] = [
    { key: 'total_users', label: 'Tổng người dùng', icon: <TeamOutlined />, tone: 'purple', neutral: true },
    { key: 'new_users', label: 'Người dùng mới', icon: <UserAddOutlined />, tone: 'indigo', neutral: true },
    { key: 'users_with_orders', label: 'Đã có đơn hàng', icon: <ShoppingCartOutlined />, tone: 'orange' },
    { key: 'users_generate_link', label: 'Đã tạo link', icon: <LinkOutlined />, tone: 'pink' },
];

const orderSlices = [
    ['completed_orders', 'Hoàn thành', '#10b981'],
    ['pending_orders', 'Chờ duyệt', '#f59e0b'],
    ['cancelled_orders', 'Đã huỷ', '#ef4444'],
];
const walletSlices = [
    ['total_paid', 'Đã rút', '#10b981'],
    ['available_balance', 'Chưa rút', '#64748b'],
    ['pending_balance', 'Chờ duyệt', '#f59e0b'],
    ['rejected_balance', 'Đã huỷ', '#ef4444'],
];

function read(metrics: Metrics | undefined, key: string) {
    return Number(metrics?.[key]) || 0;
}

function useMetrics(group: string, month: string) {
    const query = new URLSearchParams({ key: `${group}-analytic` });
    if (month) query.set('month', month);
    return useApi<Metrics>(`/admin/analytics?${query}`);
}

export default function AdminAnalytics() {
    const [month, setMonth] = useState('');
    const commission = useMetrics('commission', month);
    const users = useMetrics('user', month);
    const orders = useMetrics('order', month);
    const wallet = useMetrics('wallet', month);
    const affiliate = useMetrics('affiliate', month);

    return (
        <div className="flex min-w-0 flex-col gap-6 pb-12">
            <header className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
                <div>
                    <h1 className="text-xl font-bold tracking-tight">Thống kê chi tiết</h1>
                    <p className="mt-1 text-[13px] text-slate-500 dark:text-slate-400">
                        Dữ liệu trực quan về đơn hàng, doanh thu và hiệu suất người dùng.
                    </p>
                </div>
                <div className="w-full shrink-0 rounded-2xl border border-slate-200 bg-white p-3 shadow-sm sm:w-auto dark:border-slate-800 dark:bg-slate-900">
                    <label
                        htmlFor="analytics-month"
                        className="mb-1.5 block text-[11px] font-bold tracking-wider text-slate-500 uppercase"
                    >
                        Tháng thống kê
                    </label>
                    <DatePicker
                        id="analytics-month"
                        picker="month"
                        format="MM/YYYY"
                        placeholder="Tất cả thời gian"
                        allowClear
                        className="h-10 w-full font-bold sm:w-48"
                        onChange={(_, value) =>
                            setMonth(typeof value === 'string' && value ? value.split('/').reverse().join('-') : '')
                        }
                    />
                </div>
            </header>

            <MetricGroup
                title="Doanh thu & Dòng tiền"
                icon={<DollarOutlined />}
                badge="bg-emerald-100 text-emerald-600 dark:bg-emerald-900/50"
                metrics={finance}
                source={commission}
                format={(value) => vnd.format(value)}
            />
            <MetricGroup
                title="Thống kê Người dùng"
                icon={<TeamOutlined />}
                badge="bg-indigo-100 text-indigo-600 dark:bg-indigo-900/50"
                metrics={members}
                source={users}
                format={(value) => value.toLocaleString('vi-VN')}
            />

            <section>
                <SectionTitle badge="bg-blue-100 text-blue-600 dark:bg-blue-900/50" icon={<LineChartOutlined />}>
                    Biểu đồ Trực quan
                </SectionTitle>
                <div className="grid min-w-0 gap-6 lg:grid-cols-2">
                    <ChartCard
                        title={`Đơn hàng (${read(orders.data, 'total_orders')})`}
                        tone="border-emerald-500 text-emerald-700 dark:text-emerald-400"
                        source={orders}
                        option={pie('Đơn hàng', orderSlices, orders.data, true)}
                    />
                    <ChartCard
                        title="Dòng tiền từ người dùng"
                        tone="border-amber-500 text-amber-700 dark:text-amber-400"
                        source={wallet}
                        option={pie('Rút tiền', walletSlices, wallet.data)}
                    />
                    <ChartCard
                        title="Hiệu suất tiếp thị"
                        tone="border-blue-500 text-blue-700 dark:text-blue-400"
                        className="lg:col-span-2"
                        source={affiliate}
                        option={marketing(affiliate.data)}
                    />
                </div>
            </section>
        </div>
    );
}

function SectionTitle({ badge, icon, children }: { badge: string; icon: ReactNode; children: ReactNode }) {
    return (
        <h2 className="mb-4 flex items-center gap-2 text-lg font-bold text-slate-800 dark:text-slate-200">
            <span className={`flex size-8 shrink-0 items-center justify-center rounded-lg ${badge}`} aria-hidden="true">
                {icon}
            </span>
            {children}
        </h2>
    );
}

type Source = ReturnType<typeof useMetrics>;

function MetricGroup({
    title,
    icon,
    badge,
    metrics,
    source,
    format,
}: {
    title: string;
    icon: ReactNode;
    badge: string;
    metrics: Metric[];
    source: Source;
    format: (value: number) => string;
}) {
    return (
        <section>
            <SectionTitle badge={badge} icon={icon}>
                {title}
            </SectionTitle>
            {source.error && <Alert type="error" showIcon title={source.error} className="mb-4!" />}
            <div className="grid min-w-0 gap-5 sm:grid-cols-2 xl:grid-cols-4">
                {metrics.map(({ key, label, tone, icon: metricIcon, neutral }) => {
                    const [text, gradient, glow] = tones[tone];
                    return (
                        <Card
                            key={key}
                            variant="borderless"
                            className="group relative min-w-0 overflow-hidden rounded-xl! shadow-sm transition-all hover:-translate-y-1 hover:shadow-xl"
                            classNames={{ body: 'p-4! sm:p-5!' }}
                        >
                            <span
                                className={`pointer-events-none absolute -top-6 -right-6 size-24 rounded-full bg-linear-to-br to-transparent opacity-50 transition-transform group-hover:scale-150 ${glow}`}
                                aria-hidden="true"
                            />
                            {source.loading ? (
                                <Skeleton active paragraph={{ rows: 1 }} />
                            ) : (
                                <div className="relative flex items-center justify-between gap-2">
                                    <div className="min-w-0">
                                        <p className="mb-1 text-sm font-medium text-slate-500 dark:text-slate-400">
                                            {label}
                                        </p>
                                        <p
                                            className={`text-xl font-bold wrap-anywhere sm:text-2xl ${neutral ? 'text-slate-800 dark:text-slate-100' : text}`}
                                        >
                                            {source.error ? '—' : format(read(source.data, key))}
                                        </p>
                                    </div>
                                    <span
                                        className={`flex size-12 shrink-0 -rotate-6 items-center justify-center rounded-2xl bg-linear-to-br text-2xl text-white shadow-lg transition-transform group-hover:rotate-0 ${gradient}`}
                                        aria-hidden="true"
                                    >
                                        {metricIcon}
                                    </span>
                                </div>
                            )}
                        </Card>
                    );
                })}
            </div>
        </section>
    );
}

const tooltip = { backgroundColor: '#ffffff', textStyle: { color: '#475569' }, confine: true };
const legend = { textStyle: { color: '#475569' } };

function pie(name: string, slices: string[][], data?: Metrics, donut = false): EChartsCoreOption {
    return {
        tooltip: { ...tooltip, trigger: 'item' },
        legend: { ...legend, bottom: 0 },
        series: [
            {
                name,
                type: 'pie',
                radius: donut ? ['40%', '70%'] : '70%',
                center: ['50%', '44%'],
                itemStyle: donut ? { borderRadius: 10, borderColor: '#fff', borderWidth: 2 } : {},
                label: { show: false, position: 'center' },
                emphasis: donut
                    ? { label: { show: true, fontSize: 20, fontWeight: 'bold' } }
                    : { itemStyle: { shadowBlur: 10, shadowColor: 'rgba(0,0,0,0.5)' } },
                data: slices.map(([key, label, color]) => ({
                    name: label,
                    value: read(data, key),
                    itemStyle: { color },
                })),
            },
        ],
    };
}

function marketing(data?: Metrics): EChartsCoreOption {
    const platforms = ['tiktok', 'lazada', 'shopee', 'total'];
    return {
        tooltip: { ...tooltip, trigger: 'axis', axisPointer: { type: 'shadow' } },
        legend,
        grid: { left: 55, right: 24, bottom: 28, top: 42 },
        xAxis: { type: 'value', axisLabel: { color: '#475569' } },
        yAxis: { type: 'category', data: ['TikTok', 'Lazada', 'Shopee', 'Tổng'], axisLabel: { color: '#475569' } },
        series: [
            {
                name: 'Link đã tạo',
                type: 'bar',
                data: platforms.map((platform) => read(data, `${platform}_links`)),
                itemStyle: { color: '#94a3b8', borderRadius: [0, 4, 4, 0] },
            },
            {
                name: 'Phát sinh đơn',
                type: 'bar',
                data: platforms.map((platform) => read(data, `${platform}_orders`)),
                itemStyle: { color: '#3b82f6', borderRadius: [0, 4, 4, 0] },
            },
        ],
    };
}

function ChartCard({
    title,
    tone,
    source,
    option,
    className = '',
}: {
    title: string;
    tone: string;
    source: Source;
    option: EChartsCoreOption;
    className?: string;
}) {
    return (
        <Card
            variant="borderless"
            title={<span className={tone}>{title}</span>}
            className={`min-w-0 rounded-2xl! border-t-4! shadow-sm transition-shadow hover:shadow-xl ${tone} ${className}`}
            classNames={{ body: 'p-3! sm:p-5!' }}
        >
            {source.error ? (
                <Alert type="error" showIcon title={source.error} />
            ) : source.loading ? (
                <div className="flex h-[300px] items-center">
                    <Skeleton active />
                </div>
            ) : (
                <Chart title={title} option={option} />
            )}
        </Card>
    );
}

function Chart({ title, option }: { title: string; option: EChartsCoreOption }) {
    const container = useRef<HTMLDivElement>(null);
    const instance = useRef<EChartsType>(null);

    useEffect(() => {
        if (!container.current) return;
        const chart = init(container.current);
        instance.current = chart;
        const resize = new ResizeObserver(() => chart.resize());
        resize.observe(container.current);
        return () => {
            resize.disconnect();
            chart.dispose();
            instance.current = null;
        };
    }, []);

    useEffect(() => {
        instance.current?.setOption(option);
    }, [option]);

    return <div ref={container} role="img" aria-label={title} className="h-[300px] w-full min-w-0" />;
}
