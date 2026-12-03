import { Head } from '@inertiajs/react';
import { Alert, Card, Empty, Grid, Pagination, Select, Spin, Table, Tag } from 'antd';
import { useState } from 'react';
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
    purchase_value: number;
    user_commission: number;
    type: number;
    user_email?: string;
};
export const orderStatuses: Record<string, { name: string; color: string }> = {
    Pending: { name: 'Chờ duyệt', color: 'gold' },
    Completed: { name: 'Hoàn thành', color: 'green' },
    Cancelled: { name: 'Đã hủy', color: 'red' },
};
export const platforms = ['—', 'Shopee', 'TikTok Shop', 'Lazada', 'ShopeeFood'];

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

export default function Orders() {
    return (
        <PublicLayout>
            <Head title="Lịch sử đơn hàng | Saffi" />
            <header className="my-4 sm:my-6">
                <h1 className="text-xl font-black sm:text-3xl">
                    Quản lý <span className="text-[#ee4d2d]">đơn hàng</span>
                </h1>
                <p className="mt-1 text-sm text-slate-500">Xem chi tiết và tiến trình hoàn tiền của các đơn hàng.</p>
            </header>
            <Card title="Lịch sử đơn hàng">
                <OrdersTable />
            </Card>
        </PublicLayout>
    );
}
