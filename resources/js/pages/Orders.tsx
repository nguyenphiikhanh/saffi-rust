import { Head } from '@inertiajs/react';
import { Alert, Card, Select, Table, Tag } from 'antd';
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
        </div>
    );
}

export default function Orders() {
    return (
        <PublicLayout>
            <Head title="Lịch sử đơn hàng | Saffi" />
            <Card title="Lịch sử đơn hàng">
                <OrdersTable />
            </Card>
        </PublicLayout>
    );
}
