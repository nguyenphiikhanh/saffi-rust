import {
    CheckCircleOutlined,
    ClockCircleOutlined,
    CloseCircleOutlined,
    CloseOutlined,
    DownOutlined,
    ExceptionOutlined,
    FrownOutlined,
    InfoCircleOutlined,
    ShoppingCartOutlined,
    SyncOutlined,
} from '@ant-design/icons';
import { Head } from '@inertiajs/react';
import { Alert, Button, Card, Collapse, Drawer, Empty, Grid, Pagination, Select, Spin, Table, Tabs, Tag } from 'antd';
import { Fragment, useState } from 'react';
import PublicLayout from '../layouts/PublicLayout';
import { dateText, vnd } from '../lib/sessionApi';
import type { PageData } from '../lib/sessionApi';
import useApi from '../lib/useApi';

export type Order = {
    id: number;
    order_id: string;
    order_status: string;
    order_time: string;
    product_name?: string;
    shop_name?: string;
    product_id?: string;
    quantity?: number;
    purchase_value: number;
    actual_commission?: number;
    commission_rate?: number;
    user_commission: number;
    user_rank?: string;
    type: number;
    user_email?: string;
};
export const orderStatuses: Record<string, { name: string; color: string }> = {
    Pending: { name: 'Chờ duyệt', color: 'gold' },
    Completed: { name: 'Hoàn thành', color: 'green' },
    Cancelled: { name: 'Đã hủy', color: 'red' },
};
export const platforms = ['—', 'Shopee', 'TikTok Shop', 'Lazada', 'ShopeeFood'];

const orderDate = (value?: string | null) => {
    if (!value) return '—';
    const date = new Date(value);
    if (Number.isNaN(date.getTime())) return dateText(value);
    return new Intl.DateTimeFormat('vi-VN', {
        day: '2-digit',
        month: '2-digit',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
    }).format(date);
};

const orderMoney = new Intl.NumberFormat('vi-VN', { maximumFractionDigits: 0 });

function platformIcon(type: number) {
    if (type === 2) return '/icon/tiktok.webp';
    if (type === 3) return '/icon/lazada.webp';
    return '/icon/shopee.webp';
}

function rankName(rank?: string) {
    if (rank === 'obsidian') return 'TINH HOA';
    if (rank === 'gold') return 'VÀNG';
    if (rank === 'diamond') return 'KIM CƯƠNG';
    return 'BẠC';
}

function OrderProcessInfo() {
    const [detailsOpen, setDetailsOpen] = useState(false);
    const steps = [
        {
            title: 'Mua hàng',
            icon: <ShoppingCartOutlined className="text-xl" />,
            color: 'bg-[#ee4d2d] shadow-orange-500/20',
        },
        {
            title: 'Ghi nhận',
            icon: <ExceptionOutlined className="text-xl" />,
            color: 'bg-amber-400 shadow-amber-500/20',
        },
        { title: 'Đối soát', icon: <SyncOutlined className="text-xl" />, color: 'bg-sky-400 shadow-sky-500/20' },
        {
            title: 'Duyệt hoàn',
            icon: <CheckCircleOutlined className="text-xl" />,
            color: 'bg-emerald-500 shadow-emerald-500/20',
        },
    ];

    return (
        <Card
            bordered={false}
            className="rounded-2xl border border-slate-100 bg-white shadow-sm dark:border-slate-800 dark:bg-slate-900 sm:rounded-3xl"
        >
            <div className="mb-6 flex items-center gap-2">
                <span className="flex size-6 shrink-0 items-center justify-center rounded-full border border-orange-500/30 text-[#ee4d2d]">
                    <InfoCircleOutlined className="text-[10px]" />
                </span>
                <h2 className="m-0 text-[13px] font-black uppercase tracking-widest text-slate-800 dark:text-slate-100">
                    Quy Trình Đơn Hàng
                </h2>
            </div>
            <div className="relative mx-auto mb-8 flex max-w-3xl items-start justify-between px-1 sm:px-6">
                <div className="absolute left-8 right-8 top-6 -z-0 hidden h-0.5 bg-slate-200 dark:bg-slate-700 sm:block" />
                {steps.map((step, index) => (
                    <Fragment key={step.title}>
                        <div className="relative z-10 flex w-16 shrink-0 flex-col items-center gap-3 sm:w-20">
                            <div
                                className={`flex size-12 items-center justify-center rounded-full text-white shadow-lg ${step.color}`}
                            >
                                {step.icon}
                            </div>
                            <span className="text-center text-[11px] font-bold leading-tight text-slate-700 dark:text-slate-300 sm:text-xs">
                                {step.title}
                            </span>
                        </div>
                        {index < steps.length - 1 && (
                            <div className="flex h-12 flex-1 items-center px-1 sm:hidden">
                                <div
                                    className={`h-0.5 w-full ${index === 0 ? 'bg-gradient-to-r from-[#ee4d2d] to-amber-400' : index === 1 ? 'bg-gradient-to-r from-amber-400 to-sky-400' : 'bg-slate-200 dark:bg-slate-700'}`}
                                />
                            </div>
                        )}
                    </Fragment>
                ))}
            </div>
            <Collapse
                ghost
                activeKey={detailsOpen ? ['details'] : []}
                onChange={(keys) => setDetailsOpen(Array.isArray(keys) ? keys.includes('details') : keys === 'details')}
                expandIcon={() => null}
                items={[
                    {
                        key: 'details',
                        label: (
                            <div className="flex w-full justify-center">
                                <span className="flex items-center gap-1.5 font-bold text-[#ee4d2d] transition-opacity hover:opacity-80">
                                    Xem chi tiết{' '}
                                    <DownOutlined
                                        className={`text-[10px] transition-transform ${detailsOpen ? 'rotate-180' : ''}`}
                                    />
                                </span>
                            </div>
                        ),
                        children: (
                            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                                <div className="flex h-full items-center gap-3 rounded-xl border border-slate-100 bg-slate-50 p-4 dark:border-slate-700 dark:bg-slate-800">
                                    <span className="flex size-10 shrink-0 items-center justify-center rounded-full bg-amber-50 text-amber-500 dark:bg-amber-900/20">
                                        <ClockCircleOutlined className="text-lg" />
                                    </span>
                                    <div>
                                        <div className="mb-0.5 text-[10px] font-bold uppercase tracking-widest text-slate-400">
                                            Thời gian ghi nhận
                                        </div>
                                        <div className="text-[13px] font-bold text-slate-700 dark:text-slate-300">
                                            Trong vòng <span className="text-[#ee4d2d]">24h</span>
                                        </div>
                                    </div>
                                </div>
                                <div className="flex h-full items-center gap-3 rounded-xl border border-slate-100 bg-slate-50 p-4 dark:border-slate-700 dark:bg-slate-800">
                                    <span className="flex size-10 shrink-0 items-center justify-center rounded-full bg-emerald-50 text-emerald-500 dark:bg-emerald-900/20">
                                        <CheckCircleOutlined className="text-lg" />
                                    </span>
                                    <div>
                                        <div className="mb-0.5 text-[10px] font-bold uppercase tracking-widest text-slate-400">
                                            Thời gian duyệt hoàn
                                        </div>
                                        <div className="text-[13px] font-bold text-emerald-500">7 - 14 ngày</div>
                                    </div>
                                </div>
                            </div>
                        ),
                    },
                ]}
                className="mb-6 [&_.ant-collapse-content-box]:!px-0 [&_.ant-collapse-header]:!px-0"
            />
            <div className="border-t border-slate-100 pt-5 text-[13px] leading-relaxed text-slate-500 dark:border-slate-800 dark:text-slate-400">
                Đơn hàng mua qua <strong>Saffi</strong> sẽ được tự động ghi nhận. Hãy đảm bảo bạn không bấm link khác
                (live, video, quảng cáo,...) hoặc chuyển sang link khác khi đang mua sắm.
            </div>
        </Card>
    );
}

export function OrdersTable({ admin = false }: { admin?: boolean }) {
    const desktop = Grid.useBreakpoint().md;
    const [page, setPage] = useState(1);
    const [status, setStatus] = useState('');
    const [kind, setKind] = useState('');
    const [orderId, setOrderId] = useState('');
    const query = new URLSearchParams({ page: String(page), limit: '10', status });
    if (kind) query.set('type', kind);
    if (orderId.trim()) query.set('order_id', orderId.trim());
    const orders = useApi<PageData<Order>>(`/order?${query}`);
    return (
        <div className="space-y-4">
            <div className="flex flex-wrap gap-3">
                <Select
                    aria-label="Trạng thái"
                    value={status}
                    onChange={(value) => {
                        setStatus(value);
                        setPage(1);
                    }}
                    options={[
                        { value: '', label: 'Tất cả trạng thái' },
                        ...Object.entries(orderStatuses).map(([value, entry]) => ({ value, label: entry.name })),
                    ]}
                />
                {admin && (
                    <>
                        <Select
                            aria-label="Sàn"
                            value={kind}
                            onChange={(value) => {
                                setKind(value);
                                setPage(1);
                            }}
                            options={[
                                { value: '', label: 'Tất cả sàn' },
                                ...platforms.slice(1).map((label, index) => ({ value: String(index + 1), label })),
                            ]}
                        />
                        <input
                            aria-label="Mã đơn"
                            className="rounded-lg border border-slate-300 px-3"
                            placeholder="Mã đơn hàng"
                            value={orderId}
                            onChange={(event) => {
                                setOrderId(event.target.value);
                                setPage(1);
                            }}
                        />
                    </>
                )}
            </div>
            {orders.error && <Alert type="error" title={orders.error} />}
            {!admin && !desktop ? (
                <Spin spinning={orders.loading}>
                    {orders.data?.data.length ? (
                        <ul className="divide-y divide-slate-100">
                            {orders.data.data.map((row) => (
                                <li key={row.id} className="space-y-2 py-3">
                                    <div className="flex min-w-0 flex-wrap items-start justify-between gap-2">
                                        <strong className="min-w-0 break-all">{row.order_id}</strong>
                                        <Tag color={orderStatuses[row.order_status]?.color}>
                                            {orderStatuses[row.order_status]?.name ?? row.order_status}
                                        </Tag>
                                    </div>
                                    <p className="[overflow-wrap:anywhere]">{row.product_name || row.shop_name}</p>
                                    <div className="flex flex-wrap justify-between gap-2 text-xs text-slate-500">
                                        <span>
                                            {platforms[row.type] ?? '—'} · {dateText(row.order_time)}
                                        </span>
                                        <strong className="text-[#ee4d2d]">
                                            Hoàn tiền {vnd.format(row.user_commission ?? 0)}
                                        </strong>
                                    </div>
                                    <p className="text-xs text-slate-500">
                                        Giá trị đơn {vnd.format(row.purchase_value ?? 0)}
                                    </p>
                                </li>
                            ))}
                        </ul>
                    ) : (
                        !orders.loading && <Empty description="Chưa có đơn hàng" />
                    )}
                    <Pagination
                        simple
                        className="mt-3 justify-end"
                        current={page}
                        total={orders.data?.total ?? 0}
                        pageSize={10}
                        hideOnSinglePage
                        onChange={setPage}
                    />
                </Spin>
            ) : (
                <Table<Order>
                    loading={orders.loading}
                    rowKey="id"
                    scroll={{ x: 730 }}
                    dataSource={orders.data?.data ?? []}
                    locale={{ emptyText: 'Chưa có đơn hàng' }}
                    pagination={{
                        current: page,
                        total: orders.data?.total ?? 0,
                        pageSize: 10,
                        showSizeChanger: false,
                        onChange: setPage,
                    }}
                    columns={[
                        {
                            title: 'Đơn hàng',
                            render: (_, row) => (
                                <>
                                    <strong>{row.order_id}</strong>
                                    <div>{row.product_name || row.shop_name}</div>
                                </>
                            ),
                        },
                        ...(admin ? [{ title: 'Người dùng', dataIndex: 'user_email' }] : []),
                        { title: 'Sàn', render: (_, row) => platforms[row.type] ?? '—' },
                        { title: 'Ngày đặt', render: (_, row) => dateText(row.order_time) },
                        { title: 'Giá trị', render: (_, row) => vnd.format(row.purchase_value ?? 0) },
                        { title: 'Hoàn tiền', render: (_, row) => vnd.format(row.user_commission ?? 0) },
                        {
                            title: 'Trạng thái',
                            render: (_, row) => (
                                <Tag color={orderStatuses[row.order_status]?.color}>
                                    {orderStatuses[row.order_status]?.name ?? row.order_status}
                                </Tag>
                            ),
                        },
                    ]}
                />
            )}
        </div>
    );
}

function UserOrders() {
    const desktop = Grid.useBreakpoint().md;
    const [activeTab, setActiveTab] = useState<'pending' | 'success' | 'cancelled'>('pending');
    const [page, setPage] = useState(1);
    const [selectedOrder, setSelectedOrder] = useState<Order | null>(null);
    const statusFilter = { pending: 'Pending', success: 'Completed', cancelled: 'Cancelled' };
    const query = new URLSearchParams({ page: String(page), limit: '10', status: statusFilter[activeTab] });
    const orders = useApi<PageData<Order>>(`/order?${query}`);
    const records = orders.data?.data ?? [];

    const tabs = [
        {
            key: 'pending',
            label: (
                <span>
                    <ClockCircleOutlined className="hidden sm:inline" /> Chờ duyệt
                </span>
            ),
        },
        {
            key: 'success',
            label: (
                <span>
                    <CheckCircleOutlined className="hidden sm:inline" /> Thành công
                </span>
            ),
        },
        {
            key: 'cancelled',
            label: (
                <span>
                    <CloseCircleOutlined className="hidden sm:inline" /> Đã hủy
                </span>
            ),
        },
    ];

    function openOrder(order: Order) {
        setSelectedOrder(order);
    }

    const statusStyle = (status: string) => {
        if (status === 'Completed') return 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400';
        if (status === 'Pending') return 'bg-amber-500/10 text-amber-600 dark:text-amber-400';
        return 'bg-rose-500/10 text-rose-600 dark:text-rose-400';
    };

    const statusLabel = (status: string) =>
        status === 'Completed' ? 'HOÀN THÀNH' : (orderStatuses[status]?.name ?? status);

    return (
        <>
            <Card
                bordered={false}
                className="rounded-2xl bg-white shadow-xl shadow-slate-900/[0.02] dark:bg-slate-900/60 sm:rounded-3xl"
            >
                <Tabs
                    activeKey={activeTab}
                    onChange={(key) => {
                        setActiveTab(key as typeof activeTab);
                        setPage(1);
                    }}
                    items={tabs}
                    className="font-bold [&_.ant-tabs-tab]:!px-1 [&_.ant-tabs-tab]:!flex-1 [&_.ant-tabs-tab]:!justify-center [&_.ant-tabs-nav-list]:!w-full sm:[&_.ant-tabs-tab]:!px-3 sm:[&_.ant-tabs-tab]:!flex-none sm:[&_.ant-tabs-nav-list]:!w-auto"
                />

                {activeTab === 'pending' && (
                    <Alert
                        type="warning"
                        showIcon
                        className="mb-6 rounded-xl"
                        title="Chờ hoàn: đơn đã ghi nhận hoàn tiền, đang đợi sàn xác nhận hết thời gian hủy, đổi trả. Với Sộp-pe, hãy bấm Đã nhận hàng trong app để được hoàn sớm nhất."
                    />
                )}
                {activeTab === 'cancelled' && (
                    <Alert
                        type="error"
                        showIcon
                        className="mb-6 rounded-xl"
                        description={
                            <span className="text-[13px] font-semibold leading-relaxed">
                                <strong className="font-black">Đã hủy:</strong> đơn có thể do bạn hủy, hoặc cashback bị
                                hủy từ sàn. Saffi là trung gian nên không được cung cấp lý do cụ thể, nhưng luôn sẵn
                                sàng gửi thông tin đối soát từ sàn cho bạn để đảm bảo hệ thống minh bạch. Vui lòng liên
                                hệ{' '}
                                <a href="/ho-tro" className="font-black text-rose-500 hover:underline">
                                    Hỗ trợ
                                </a>{' '}
                                để được cung cấp thêm thông tin.
                            </span>
                        }
                    />
                )}

                {orders.error && <Alert type="error" showIcon title={orders.error} className="mb-4 rounded-xl" />}
                <Spin spinning={orders.loading}>
                    {records.length > 0 ? (
                        <div className="flex flex-col gap-3 md:gap-0">
                            {records.map((record) => (
                                <div
                                    key={record.id}
                                    role="button"
                                    tabIndex={0}
                                    onClick={() => openOrder(record)}
                                    onKeyDown={(event) => {
                                        if (event.key === 'Enter' || event.key === ' ') openOrder(record);
                                    }}
                                    className="flex cursor-pointer flex-col justify-between gap-3 rounded-2xl border border-slate-100 p-4 transition-all duration-200 odd:bg-orange-50/60 even:bg-white hover:bg-orange-100/50 dark:border-slate-800/60 dark:odd:bg-orange-900/20 dark:even:bg-slate-900 dark:hover:bg-orange-900/30 md:flex-row md:items-center md:gap-0 md:rounded-none md:border-0 md:border-b md:odd:bg-transparent md:even:bg-transparent md:hover:bg-slate-50 md:dark:odd:bg-transparent md:dark:even:bg-transparent md:dark:hover:bg-slate-800/50"
                                >
                                    <div className="flex min-w-0 flex-1 items-center gap-3.5 pr-0 md:pr-4">
                                        <div className="flex size-10 shrink-0 items-center justify-center rounded-full border border-slate-100 bg-slate-50 dark:border-slate-700 dark:bg-slate-800">
                                            <img
                                                src={platformIcon(record.type)}
                                                className="size-6 shrink-0 object-contain"
                                                alt={platforms[record.type] ?? 'Sàn'}
                                            />
                                        </div>
                                        <div className="flex min-w-0 flex-1 flex-col">
                                            <span
                                                className="truncate text-[13px] font-bold text-slate-700 dark:text-slate-200"
                                                title={record.product_name || record.shop_name || 'Sản phẩm từ Shopee'}
                                            >
                                                {record.product_name || record.shop_name || 'Sản phẩm từ Shopee'}
                                            </span>
                                            <div className="mt-0.5 flex items-center gap-2 text-xs font-medium text-slate-500">
                                                <span className="text-slate-400">#{record.order_id}</span>
                                                <span className="hidden size-1 rounded-full bg-slate-300 dark:bg-slate-600 md:block" />
                                                <span className="hidden md:inline">{orderDate(record.order_time)}</span>
                                            </div>
                                        </div>
                                    </div>
                                    <div className="my-1 w-full border-t border-dashed border-slate-200 dark:border-slate-700/50 md:hidden" />
                                    <div className="flex shrink-0 flex-row items-center justify-between gap-1.5 md:flex-col md:items-end md:justify-center">
                                        <span
                                            className={`inline-block whitespace-nowrap rounded-full px-2.5 py-0.5 text-[9px] font-bold uppercase tracking-wider ${statusStyle(record.order_status)}`}
                                        >
                                            {statusLabel(record.order_status)}
                                        </span>
                                        <div className="flex items-center gap-1 text-[13px] font-black text-emerald-500">
                                            +{orderMoney.format(record.user_commission ?? 0)}
                                            <span className="flex size-3.5 items-center justify-center rounded-full border border-emerald-500/40 bg-emerald-500/10 text-[8px] font-bold">
                                                đ
                                            </span>
                                        </div>
                                    </div>
                                </div>
                            ))}
                            <div className="flex justify-center py-6 pt-8">
                                <Pagination
                                    current={page}
                                    total={orders.data?.total ?? 0}
                                    pageSize={orders.data?.per_page ?? 10}
                                    showSizeChanger={false}
                                    onChange={setPage}
                                    hideOnSinglePage
                                />
                            </div>
                        </div>
                    ) : (
                        !orders.loading && (
                            <div className="flex flex-col items-center py-12 text-center">
                                <div className="mb-4 flex size-16 items-center justify-center rounded-full border border-slate-100 bg-slate-50 text-slate-400 dark:border-slate-800 dark:bg-slate-900/60">
                                    <FrownOutlined className="text-[32px]" />
                                </div>
                                <h3 className="m-0 text-xs font-bold text-slate-700 dark:text-slate-300">
                                    Không tìm thấy đơn hàng nào
                                </h3>
                                <p className="mt-1 max-w-[280px] text-[10px] text-slate-400 dark:text-slate-500">
                                    Chưa có đơn hàng nào trong trạng thái này.
                                </p>
                                {activeTab !== 'cancelled' && (
                                    <Button type="primary" size="small" href="/hoan-tien" className="mt-4 font-bold">
                                        MUA SẮM HOÀN TIỀN NGAY
                                    </Button>
                                )}
                            </div>
                        )
                    )}
                </Spin>
            </Card>

            <Drawer
                open={Boolean(selectedOrder)}
                onClose={() => setSelectedOrder(null)}
                placement="right"
                closable={false}
                width={desktop ? 400 : '100%'}
                styles={{ body: { padding: 0 } }}
            >
                {selectedOrder && (
                    <div className="flex h-full flex-col overflow-hidden bg-white dark:bg-slate-950">
                        <div className="flex shrink-0 items-start justify-between border-b border-slate-200 bg-slate-50 px-6 py-5 dark:border-slate-800 dark:bg-slate-900/50">
                            <div>
                                <span
                                    className={`mb-2 inline-block rounded-full px-2.5 py-1 text-[9px] font-black uppercase tracking-wider ${statusStyle(selectedOrder.order_status)}`}
                                >
                                    {statusLabel(selectedOrder.order_status)}
                                </span>
                                <h3 className="m-0 text-base font-black text-slate-800 dark:text-slate-100">
                                    Chi tiết đơn hàng{' '}
                                    <span className="select-all text-orange-500 dark:text-orange-400">
                                        #{selectedOrder.order_id}
                                    </span>
                                </h3>
                                <p className="m-0 mt-1 text-xs font-medium text-slate-500">
                                    Cửa hàng: {selectedOrder.shop_name || 'Shopee Store'}
                                </p>
                            </div>
                            <Button
                                type="text"
                                aria-label="Đóng"
                                icon={<CloseOutlined />}
                                onClick={() => setSelectedOrder(null)}
                            />
                        </div>
                        <div className="flex-1 space-y-6 overflow-y-auto p-6">
                            {selectedOrder.user_rank && (
                                <div className="flex items-center justify-between rounded-2xl border border-slate-100 bg-slate-50 p-4 dark:border-slate-800 dark:bg-slate-900">
                                    <div className="flex flex-col">
                                        <span className="text-[9px] font-extrabold uppercase tracking-widest text-slate-400">
                                            Hạng thành viên mua đơn
                                        </span>
                                        <span className="mt-1 text-xs font-black text-slate-800 dark:text-slate-200">
                                            Cấp bậc: {rankName(selectedOrder.user_rank)}
                                        </span>
                                    </div>
                                    <span className="rounded-full bg-slate-200 px-2.5 py-1 text-[9px] font-extrabold text-slate-700 dark:bg-slate-700 dark:text-slate-300">
                                        Nhận {selectedOrder.commission_rate ?? 0}% hoa hồng
                                    </span>
                                </div>
                            )}
                            <div>
                                <span className="mb-2.5 block text-[9px] font-extrabold uppercase tracking-widest text-slate-400">
                                    Thông tin sản phẩm
                                </span>
                                <div className="space-y-2 rounded-xl border border-slate-200 bg-slate-50 p-4 dark:border-slate-800 dark:bg-slate-900/50">
                                    <div className="text-xs font-bold leading-relaxed text-slate-700 dark:text-slate-200">
                                        {selectedOrder.product_name || 'Sản phẩm từ Shopee'}
                                    </div>
                                    <div className="mt-2 flex flex-wrap items-center gap-1.5 text-[10px] text-slate-500">
                                        {selectedOrder.product_id && <span>Mã SP: {selectedOrder.product_id}</span>}
                                        {selectedOrder.product_id && selectedOrder.quantity != null && (
                                            <span className="size-1 rounded-full bg-slate-300 dark:bg-slate-700" />
                                        )}
                                        {selectedOrder.quantity != null && (
                                            <span>Số lượng: {selectedOrder.quantity}</span>
                                        )}
                                    </div>
                                </div>
                            </div>
                            <div>
                                <span className="mb-2.5 block text-[9px] font-extrabold uppercase tracking-widest text-slate-400">
                                    Chi tiết tích lũy hoàn tiền
                                </span>
                                <div className="rounded-2xl border border-orange-100 bg-orange-50 p-4 text-center shadow-sm dark:border-orange-500/20 dark:bg-orange-900/20">
                                    <span className="block text-[9px] font-black uppercase tracking-widest text-[#ee4d2d]">
                                        Tiền hoàn bạn nhận được
                                    </span>
                                    <span className="mt-1.5 block text-xl font-black text-[#ee4d2d]">
                                        +{orderMoney.format(selectedOrder.user_commission ?? 0)}đ
                                    </span>
                                </div>
                            </div>
                            <div className="flex flex-col gap-2 border-t border-slate-100 pt-4 text-[10px] font-bold text-slate-500 dark:border-slate-800">
                                <div>Thời gian đặt hàng: {orderDate(selectedOrder.order_time)}</div>
                                <div>
                                    Trạng thái đối soát:{' '}
                                    {orderStatuses[selectedOrder.order_status]?.name ?? selectedOrder.order_status}
                                </div>
                            </div>
                        </div>
                    </div>
                )}
            </Drawer>
        </>
    );
}

export default function Orders() {
    return (
        <PublicLayout>
            <Head title="Lịch sử đơn hàng | Saffi" />
            <header className="mt-2 flex flex-col gap-2 sm:mt-6 sm:gap-4 md:flex-row md:items-center md:justify-between">
                <div>
                    <h1 className="m-0 text-xl font-black leading-tight tracking-tight text-slate-900 dark:text-white sm:text-3xl">
                        Quản Lý <span className="text-[#ee4d2d]">Đơn Hàng</span>
                    </h1>
                    <p className="mt-0.5 text-xs font-medium text-slate-500 dark:text-slate-400 sm:mt-1 sm:text-sm">
                        Xem thông tin chi tiết và tiến trình hoàn tiền của toàn bộ đơn hàng của bạn.
                    </p>
                </div>
            </header>
            <div
                className="mt-4 sm:mt-6"
                style={{ display: 'grid', gridTemplateColumns: 'minmax(0, 1fr)', rowGap: 28 }}
            >
                <OrderProcessInfo />
                <UserOrders />
            </div>
        </PublicLayout>
    );
}
