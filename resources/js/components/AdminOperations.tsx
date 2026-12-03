import {
    Alert,
    Button,
    Card,
    Form,
    Input,
    InputNumber,
    Popconfirm,
    Select,
    Statistic,
    Switch,
    Table,
    Tabs,
    Tag,
    message,
} from 'antd';
import { useState } from 'react';
import type { ReactNode } from 'react';
import { dateText, errorText, sessionApi, vnd } from '../lib/sessionApi';
import type { PageData } from '../lib/sessionApi';
import { readShopeeOrders } from '../lib/shopeeCsv';
import useApi from '../lib/useApi';
import { OrdersTable, platforms } from '../pages/Orders';

const usdKeys = new Set([
    'total_commission',
    'total_user_commission',
    'total_fee',
    'total_profit',
    'available_balance',
    'pending_balance',
    'rejected_balance',
    'total_paid',
    'total_paid_commission',
]);
const labels: Record<string, string> = {
    total_users: 'Tổng người dùng',
    new_users: 'Người dùng mới',
    users_with_orders: 'Có đơn hàng',
    users_generate_link: 'Đã tạo link',
    total_orders: 'Tổng đơn hàng',
    completed_orders: 'Đã hoàn thành',
    pending_orders: 'Đang chờ',
    cancelled_orders: 'Đã hủy',
    total_commission: 'Hoa hồng sàn',
    total_user_commission: 'Hoa hồng người dùng',
    total_fee: 'Tổng phí',
    total_profit: 'Lợi nhuận',
    available_balance: 'Số dư khả dụng',
    pending_balance: 'Chờ xử lý',
    rejected_balance: 'Đã từ chối',
    total_paid: 'Đã thanh toán',
    total_links: 'Tổng link',
    shopee_links: 'Link Shopee',
    tiktok_links: 'Link TikTok',
    lazada_links: 'Link Lazada',
    shopee_orders: 'Đơn Shopee',
    tiktok_orders: 'Đơn TikTok',
    lazada_orders: 'Đơn Lazada',
    total_paid_commission: 'Tổng hoa hồng',
    total_completed_order: 'Đơn hoàn thành',
};

type Row = {
    id: number;
    name?: string;
    email?: string;
    rank?: string;
    role?: string;
    user_id?: number;
    wallet?: { user?: { name?: string; email?: string }; availableBalance?: number };
    user?: { name?: string; email?: string };
    status?: string;
    type?: number | string;
    amount?: number;
    points?: number;
    amount_vnd?: number;
    description?: string;
    reference_id?: string;
    qr_code_url?: string;
    reject_reason?: string;
    sub_id?: string;
    affiliate_link?: string;
    origin_link?: string;
    product_info?: { productName?: string };
    created_at?: string;
    blacklisted_at?: string;
    completed_orders_count?: number;
};
type Field = [title: string, getter: (row: Row) => ReactNode];

const person = (row: Row) => {
    const user = row.wallet?.user ?? row.user ?? row;
    return (
        <>
            <strong>{user.name ?? '—'}</strong>
            <div className="text-xs text-slate-500">{user.email}</div>
        </>
    );
};
const time = (row: Row) => dateText(row.created_at);
const amount = (row: Row) => vnd.format(row.amount ?? 0);
const status = (row: Row) => (
    <Tag color={row.status === 'success' ? 'green' : row.status === 'rejected' ? 'red' : 'gold'}>
        {row.status === 'success' ? 'Thành công' : row.status === 'rejected' ? 'Từ chối' : 'Đang chờ'}
    </Tag>
);

function Metrics({ path }: { path: string }) {
    const data = useApi<Record<string, number | null>>(path);
    if (data.error) return <Alert type="error" title={data.error} />;
    return (
        <Card loading={data.loading}>
            <div className="grid gap-5 sm:grid-cols-2 xl:grid-cols-4">
                {Object.entries(data.data ?? {}).map(([key, value]) => (
                    <Statistic
                        key={key}
                        title={labels[key] ?? key}
                        value={usdKeys.has(key) ? vnd.format(value ?? 0) : Number(value ?? 0)}
                    />
                ))}
            </div>
        </Card>
    );
}

export function Dashboard() {
    const [month, setMonth] = useState('');
    const [period, setPeriod] = useState<'allTime' | 'monthly'>('allTime');
    const board = useApi<
        Record<'allTime' | 'monthly', { userId: number; name: string; totalOrders: number; totalCommission: string }[]>
    >(`/stat/leaderboard${month ? `?month=${month}` : ''}`);
    return (
        <div className="space-y-4">
            <Metrics path="/admin/analytics?key=stat-analytic" />
            <Card title="Bảng xếp hạng">
                <div className="mb-4 flex flex-wrap gap-3">
                    <Select
                        value={period}
                        onChange={setPeriod}
                        options={[
                            { label: 'Toàn thời gian', value: 'allTime' },
                            { label: 'Theo tháng', value: 'monthly' },
                        ]}
                    />
                    {period === 'monthly' && (
                        <input
                            type="month"
                            aria-label="Tháng xếp hạng"
                            value={month}
                            onChange={(e) => setMonth(e.target.value)}
                        />
                    )}
                </div>
                {board.error && <Alert type="error" title={board.error} />}
                <Table
                    rowKey="userId"
                    loading={board.loading}
                    pagination={false}
                    dataSource={board.data?.[period] ?? []}
                    columns={[
                        { title: 'Thành viên', dataIndex: 'name' },
                        { title: 'Đơn hoàn thành', dataIndex: 'totalOrders' },
                        { title: 'Hoa hồng', render: (_, row) => vnd.format(Number(row.totalCommission)) },
                    ]}
                />
            </Card>
        </div>
    );
}

export function Analytics() {
    const [month, setMonth] = useState('');
    const [tab, setTab] = useState('commission');
    return (
        <div className="space-y-4">
            <label className="flex gap-3">
                Tháng thống kê <input type="month" value={month} onChange={(event) => setMonth(event.target.value)} />
            </label>
            <Tabs
                activeKey={tab}
                onChange={setTab}
                items={[
                    { key: 'commission', label: 'Hoa hồng' },
                    { key: 'order', label: 'Đơn hàng' },
                    { key: 'wallet', label: 'Ví' },
                    { key: 'affiliate', label: 'Affiliate' },
                    { key: 'user', label: 'Người dùng' },
                ]}
            />
            <Metrics path={`/admin/analytics?key=${tab}-analytic${month ? `&month=${month}` : ''}`} />
        </div>
    );
}

type Filter = { name: string; label: string; options?: [value: string, label: string][]; date?: boolean };

function Listing({
    path,
    fields,
    filters = [],
    pageParam = 'limit',
    extra,
}: {
    path: string;
    fields: Field[];
    filters?: Filter[];
    pageParam?: string;
    extra?: (reload: () => void) => ReactNode;
}) {
    const [page, setPage] = useState(1);
    const [values, setValues] = useState<Record<string, string>>({});
    const query = new URLSearchParams({ page: String(page), [pageParam]: '10' });
    for (const [key, value] of Object.entries(values)) if (value.trim()) query.set(key, value.trim());
    const data = useApi<PageData<Row>>(`${path}?${query}`);
    function filter(name: string, value: string) {
        setValues({ ...values, [name]: value });
        setPage(1);
    }
    return (
        <Card>
            <div className="space-y-4">
                {extra?.(data.reload)}
                <div className="flex flex-wrap gap-2">
                    {filters.map((item) =>
                        item.options ? (
                            <Select
                                key={item.name}
                                aria-label={item.label}
                                value={values[item.name] || ''}
                                onChange={(value) => filter(item.name, value)}
                                options={[
                                    { label: item.label, value: '' },
                                    ...item.options.map(([value, label]) => ({ label, value })),
                                ]}
                            />
                        ) : (
                            <Input
                                key={item.name}
                                aria-label={item.label}
                                placeholder={item.label}
                                type={item.date ? 'date' : 'text'}
                                className="max-w-48"
                                value={values[item.name] ?? ''}
                                onChange={(e) => filter(item.name, e.target.value)}
                            />
                        ),
                    )}
                </div>
                {data.error && <Alert type="error" title={data.error} />}
                <Table<Row>
                    rowKey="id"
                    loading={data.loading}
                    dataSource={data.data?.data ?? []}
                    scroll={{ x: 660 }}
                    pagination={{
                        current: page,
                        total: data.data?.total ?? 0,
                        pageSize: 10,
                        showSizeChanger: false,
                        onChange: setPage,
                    }}
                    columns={fields.map(([title, render]) => ({ title, key: title, render: (_, row) => render(row) }))}
                />
            </div>
        </Card>
    );
}

function useAction() {
    const [notice, holder] = message.useMessage();
    const [busy, setBusy] = useState(false);
    async function action<T>(path: string, method: string, input?: unknown, done?: (data: T) => void) {
        setBusy(true);
        try {
            const result = await sessionApi<T>(path, method, input);
            done?.(result);
            void notice.success('Thao tác thành công.');
        } catch (error) {
            void notice.error(errorText(error));
        } finally {
            setBusy(false);
        }
    }
    return { action, busy, holder };
}

export function OrderAdmin() {
    const { action, busy, holder } = useAction();
    const [revision, setRevision] = useState(0);
    const [reportFile, setReportFile] = useState<File>();
    const reload = () => setRevision((value) => value + 1);
    return (
        <div className="space-y-4">
            {holder}
            <Card title="Đồng bộ và nhập đơn">
                <div className="grid gap-4 md:grid-cols-2">
                    <Form
                        layout="vertical"
                        onFinish={({ order_id }) =>
                            action('/order/manual-sync', 'POST', { data: { order_id } }, reload)
                        }
                    >
                        <Form.Item name="order_id" label="Mã đơn TikTok" rules={[{ required: true }]}>
                            <Input />
                        </Form.Item>
                        <Button loading={busy} htmlType="submit">
                            Đồng bộ TikTok
                        </Button>
                    </Form>
                    <Form layout="vertical" onFinish={(values) => action('/order/lazada/sync', 'POST', values, reload)}>
                        <Form.Item name="month" label="Tháng Lazada" rules={[{ required: true }]}>
                            <Input type="month" />
                        </Form.Item>
                        <Button loading={busy} htmlType="submit">
                            Đồng bộ Lazada
                        </Button>
                    </Form>
                </div>
                <Form
                    className="mt-4"
                    layout="vertical"
                    onFinish={async () => {
                        if (!reportFile) return;
                        try {
                            const rows = readShopeeOrders(await reportFile.text());
                            await action('/order/import', 'POST', { data: rows }, reload);
                        } catch (error) {
                            void message.error(errorText(error));
                        }
                    }}
                >
                    <Form.Item label="Báo cáo đơn Shopee (CSV hoặc TSV)">
                        <input
                            type="file"
                            accept=".csv,.tsv,text/csv,text/tab-separated-values"
                            onChange={(event) => setReportFile(event.target.files?.[0])}
                        />
                    </Form.Item>
                    <Button loading={busy} disabled={!reportFile} htmlType="submit">
                        Nhập đơn Shopee
                    </Button>
                </Form>
            </Card>
            <Card>
                <OrdersTable key={revision} admin />
            </Card>
        </div>
    );
}

const states: Filter = {
    name: 'status',
    label: 'Tất cả trạng thái',
    options: [
        ['pending', 'Chờ xử lý'],
        ['success', 'Thành công'],
        ['rejected', 'Đã từ chối'],
    ],
};
export function Withdrawals() {
    const { action, busy, holder } = useAction();
    const [reason, setReason] = useState('');
    const [selected, setSelected] = useState<Row>();
    const [revision, setRevision] = useState(0);
    return (
        <div className="space-y-4">
            {holder}
            {selected && (
                <Card
                    title={`Xử lý ${selected.reference_id ?? selected.id}`}
                    extra={<Button onClick={() => setSelected(undefined)}>Đóng</Button>}
                >
                    <p>{vnd.format(Math.abs(selected.amount ?? 0))}</p>
                    {selected.qr_code_url?.startsWith('https://img.vietqr.io/') && (
                        <img alt="Mã VietQR" className="my-3 max-w-48" src={selected.qr_code_url} />
                    )}
                    <div className="flex flex-wrap gap-2">
                        <Popconfirm
                            title="Xác nhận đã chuyển khoản?"
                            onConfirm={() =>
                                action(
                                    `/wallet/withdrawals/${selected.id}/status`,
                                    'PUT',
                                    { status: 'success' },
                                    finish,
                                )
                            }
                        >
                            <Button type="primary" loading={busy}>
                                Duyệt
                            </Button>
                        </Popconfirm>
                        <Input
                            className="max-w-64"
                            aria-label="Lý do từ chối"
                            placeholder="Lý do từ chối"
                            value={reason}
                            onChange={(e) => setReason(e.target.value)}
                        />
                        <Popconfirm
                            title="Từ chối yêu cầu rút tiền?"
                            onConfirm={() =>
                                action(
                                    `/wallet/withdrawals/${selected.id}/status`,
                                    'PUT',
                                    { status: 'rejected', rejectReason: reason },
                                    finish,
                                )
                            }
                        >
                            <Button danger loading={busy}>
                                Từ chối
                            </Button>
                        </Popconfirm>
                    </div>
                </Card>
            )}
            <Listing
                key={revision}
                path="/wallet/withdrawals"
                filters={[{ name: 'search', label: 'Mã giao dịch' }, states]}
                fields={[
                    ['Mã giao dịch', (row) => row.reference_id],
                    ['Người dùng', person],
                    ['Thời gian', time],
                    ['Số tiền', amount],
                    ['Trạng thái', status],
                    [
                        'Xử lý',
                        (row) =>
                            row.status === 'pending' ? (
                                <Button
                                    onClick={() => {
                                        setSelected(row);
                                        setReason('');
                                    }}
                                >
                                    Chi tiết
                                </Button>
                            ) : (
                                row.reject_reason
                            ),
                    ],
                ]}
            />
        </div>
    );
    function finish() {
        setSelected(undefined);
        setRevision((value) => value + 1);
    }
}

const userFields: Field[] = [
    ['Thành viên', person],
    ['Vai trò', (row) => row.role],
    ['Cấp bậc', (row) => row.rank],
];
export function Users() {
    return (
        <Listing
            path="/user/list"
            filters={[
                { name: 'search', label: 'Tìm tên hoặc email' },
                {
                    name: 'rank',
                    label: 'Tất cả cấp bậc',
                    options: [
                        ['silver', 'Silver'],
                        ['gold', 'Gold'],
                        ['obsidian', 'Obsidian'],
                    ],
                },
            ]}
            fields={[
                ...userFields,
                ['Số dư', (row) => vnd.format(row.wallet?.availableBalance ?? 0)],
                ['Đơn hoàn thành', (row) => row.completed_orders_count ?? '—'],
                ['Tham gia', time],
                ['Giao dịch', (row) => <a href={`/admin/transaction-history?user=${row.id}`}>Xem</a>],
            ]}
        />
    );
}

export function Blacklist() {
    const { action, busy, holder } = useAction();
    const [revision, setRevision] = useState(0);
    const reload = () => setRevision((value) => value + 1);
    return (
        <div className="space-y-4">
            {holder}
            <Card title="Thêm người dùng vào danh sách ghim">
                <Form layout="inline" onFinish={(data) => action('/admin/blacklist-commission', 'POST', data, reload)}>
                    <Form.Item name="user_id" label="ID người dùng" rules={[{ required: true }]}>
                        <InputNumber min={1} precision={0} />
                    </Form.Item>
                    <Button htmlType="submit" type="primary" loading={busy}>
                        Thêm
                    </Button>
                </Form>
            </Card>
            <Listing
                key={revision}
                path="/admin/blacklist-commission"
                fields={[
                    ...userFields,
                    ['Thời gian ghim', (row) => dateText(row.blacklisted_at ?? row.created_at)],
                    [
                        'Thao tác',
                        (row) => (
                            <Popconfirm
                                title="Bỏ ghim người dùng?"
                                onConfirm={() =>
                                    action(`/admin/blacklist-commission/${row.id}`, 'DELETE', undefined, reload)
                                }
                            >
                                <Button danger>Bỏ ghim</Button>
                            </Popconfirm>
                        ),
                    ],
                ]}
            />
        </div>
    );
}

export function Transactions() {
    const [id, setId] = useState(() =>
        typeof window !== 'undefined' ? new URLSearchParams(window.location.search).get('user') || '' : '',
    );
    const member = useApi<{ name: string; wallet?: { available_balance: number } }>(
        id ? `/admin/history-transaction/${id}/overview` : null,
    );
    return (
        <div className="space-y-4">
            <Card>
                <form
                    onSubmit={(event) => {
                        event.preventDefault();
                        const value = new FormData(event.currentTarget).get('id');
                        setId(String(value ?? '').trim());
                    }}
                    className="flex flex-wrap gap-2"
                >
                    <Input
                        name="id"
                        type="number"
                        min={1}
                        defaultValue={id}
                        aria-label="ID người dùng"
                        placeholder="ID người dùng"
                        className="max-w-52"
                    />
                    <Button htmlType="submit">Xem theo người dùng</Button>
                </form>
                {member.data && (
                    <p className="mt-2">
                        {member.data.name} · {vnd.format(member.data.wallet?.available_balance ?? 0)}
                    </p>
                )}
            </Card>
            <Listing
                key={id}
                path={`/admin/history-transaction${id ? `/${id}` : ''}`}
                filters={
                    id
                        ? [
                              { name: 'start_date', label: 'Từ ngày', date: true },
                              { name: 'end_date', label: 'Đến ngày', date: true },
                              states,
                              { name: 'type', label: 'Loại giao dịch' },
                          ]
                        : []
                }
                fields={[
                    ['Thời gian', time],
                    ...(!id ? [['Người dùng', person] as Field] : []),
                    ['Nội dung', (row) => row.description ?? row.reference_id],
                    ['Loại', (row) => row.type],
                    ['Số tiền', amount],
                    ['Trạng thái', status],
                ]}
            />
        </div>
    );
}

export function LinkHistory() {
    return (
        <Listing
            path="/admin/link-history"
            filters={[
                { name: 'startDate', label: 'Từ ngày', date: true },
                { name: 'endDate', label: 'Đến ngày', date: true },
                { name: 'userId', label: 'ID người dùng' },
                { name: 'subId', label: 'Mã sub ID' },
                {
                    name: 'type',
                    label: 'Tất cả sàn',
                    options: platforms.slice(1).map((label, index) => [String(index + 1), label]),
                },
            ]}
            fields={[
                ['Thời gian', time],
                ['Tạo bởi', person],
                ['Sàn', (row) => platforms[Number(row.type)] ?? '—'],
                ['Sub ID', (row) => row.sub_id],
                ['Affiliate link', (row) => <span className="break-all">{row.affiliate_link}</span>],
                ['Sản phẩm', (row) => row.product_info?.productName ?? row.origin_link],
            ]}
        />
    );
}

export function Tools() {
    const { action, busy, holder } = useAction();
    const [result, setResult] = useState('');
    return (
        <Card title="Thay liên kết Shopee trong văn bản">
            {holder}
            <Form
                layout="vertical"
                onFinish={(data) =>
                    action<{ text: string }>('/admin/link/replace', 'POST', data, (output) => setResult(output.text))
                }
            >
                <Form.Item name="text" label="Nội dung gốc" rules={[{ required: true }]}>
                    <Input.TextArea rows={6} />
                </Form.Item>
                <Button htmlType="submit" type="primary" loading={busy}>
                    Chuyển đổi
                </Button>
            </Form>
            {result && (
                <div className="mt-5 space-y-2">
                    <Input.TextArea aria-label="Nội dung chuyển đổi" readOnly value={result} rows={6} />
                    <Button
                        onClick={() => {
                            void navigator.clipboard
                                .writeText(result)
                                .then(() => message.success('Đã sao chép.'))
                                .catch(() => message.error('Không thể sao chép.'));
                        }}
                    >
                        Sao chép kết quả
                    </Button>
                </div>
            )}
        </Card>
    );
}

type GiftConfig = {
    enabled: boolean;
    first_checkin_points: number;
    exchange_options: { points: number; amount_vnd: number }[];
};
type Group = {
    enabled: boolean;
    start_time?: string;
    end_time?: string;
    users: { id: number; name: string; early_bird_count?: number; last_early_bird_at?: string }[];
    today_early_bird?: { name: string; points: number };
};
function CheckinGroup({ priority }: { priority: boolean }) {
    const path = `/admin/system-config/checkin-gift/${priority ? 'priority' : 'blocked'}-users`;
    const group = useApi<Group>(path);
    const { action, busy, holder } = useAction();
    return (
        <Card title={priority ? 'Nhóm ưu tiên' : 'Nhóm hạn chế'} loading={group.loading}>
            {holder}
            {group.error && <Alert type="error" title={group.error} />}
            {group.data && (
                <>
                    <Form
                        layout="vertical"
                        initialValues={{ ...group.data, user_ids: group.data.users.map((user) => user.id).join(', ') }}
                        onFinish={(values) =>
                            action(
                                path,
                                'PUT',
                                {
                                    ...values,
                                    user_ids: String(values.user_ids ?? '')
                                        .split(',')
                                        .map((value) => value.trim())
                                        .filter(Boolean)
                                        .map(Number),
                                },
                                group.reload,
                            )
                        }
                    >
                        <Form.Item name="enabled" label="Kích hoạt" valuePropName="checked">
                            <Switch />
                        </Form.Item>
                        {!priority && (
                            <div className="grid grid-cols-2 gap-3">
                                <Form.Item name="start_time" label="Bắt đầu">
                                    <Input type="time" />
                                </Form.Item>
                                <Form.Item name="end_time" label="Kết thúc">
                                    <Input type="time" />
                                </Form.Item>
                            </div>
                        )}
                        <Form.Item name="user_ids" label="ID người dùng, phân cách bằng dấu phẩy">
                            <Input />
                        </Form.Item>
                        <Button htmlType="submit" type="primary" loading={busy}>
                            Lưu nhóm
                        </Button>
                        {priority && (
                            <Button
                                className="ml-2"
                                loading={busy}
                                onClick={() =>
                                    action(
                                        '/admin/system-config/checkin-gift/trigger-auto-early-bird',
                                        'POST',
                                        undefined,
                                        group.reload,
                                    )
                                }
                            >
                                Kích hoạt Early Bird
                            </Button>
                        )}
                    </Form>
                    {group.data.today_early_bird && (
                        <Alert
                            className="mt-3"
                            title={`Hôm nay: ${group.data.today_early_bird.name} · +${group.data.today_early_bird.points} điểm`}
                        />
                    )}
                    <ul className="mt-3 space-y-1">
                        {group.data.users.map((user) => (
                            <li key={user.id}>
                                {user.name}
                                {priority &&
                                    ` · ${user.early_bird_count ?? 0} lần · ${dateText(user.last_early_bird_at)}`}
                            </li>
                        ))}
                    </ul>
                </>
            )}
        </Card>
    );
}

export function CheckinAdmin() {
    const gift = useApi<GiftConfig>('/admin/system-config/checkin-gift');
    const { action, busy, holder } = useAction();
    return (
        <div className="space-y-4">
            {holder}
            <Card title="Cấu hình điểm danh & mức quy đổi" loading={gift.loading}>
                {gift.error && <Alert type="error" title={gift.error} />}
                {gift.data && (
                    <Form
                        layout="vertical"
                        initialValues={gift.data}
                        onFinish={(values) => action('/admin/system-config/checkin-gift', 'PUT', values, gift.reload)}
                    >
                        <Form.Item name="enabled" label="Bật quà điểm danh" valuePropName="checked">
                            <Switch />
                        </Form.Item>
                        <Form.Item
                            name="first_checkin_points"
                            label="Thưởng điểm danh sớm nhất"
                            rules={[{ required: true }]}
                        >
                            <InputNumber min={0} max={100000} />
                        </Form.Item>
                        <Form.List name="exchange_options">
                            {(fields, { add, remove }) => (
                                <div className="space-y-2">
                                    {fields.map(({ key, name }) => (
                                        <div key={key} className="flex flex-wrap gap-2">
                                            <Form.Item
                                                name={[name, 'points']}
                                                label="Điểm"
                                                rules={[{ required: true }]}
                                            >
                                                <InputNumber min={1} />
                                            </Form.Item>
                                            <Form.Item
                                                name={[name, 'amount_vnd']}
                                                label="VNĐ"
                                                rules={[{ required: true }]}
                                            >
                                                <InputNumber min={0} />
                                            </Form.Item>
                                            <Button danger onClick={() => remove(name)}>
                                                Xóa
                                            </Button>
                                        </div>
                                    ))}
                                    <Button className="mr-2" onClick={() => add({ points: 1, amount_vnd: 0 })}>
                                        Thêm mức
                                    </Button>
                                    <Button type="primary" htmlType="submit" loading={busy}>
                                        Lưu cấu hình
                                    </Button>
                                </div>
                            )}
                        </Form.List>
                    </Form>
                )}
            </Card>
            <div className="grid gap-4 lg:grid-cols-2">
                <CheckinGroup priority />
                <CheckinGroup priority={false} />
            </div>
            <Listing
                path="/admin/spoint-transactions"
                pageParam="per_page"
                filters={[
                    { name: 'search', label: 'Tìm kiếm' },
                    { name: 'type', label: 'Loại' },
                    { name: 'user_id', label: 'ID người dùng' },
                ]}
                fields={[
                    ['Thành viên', person],
                    ['Loại', (row) => row.type],
                    ['S-Point', (row) => row.points],
                    ['Quy đổi', (row) => vnd.format(row.amount_vnd ?? 0)],
                    ['Mô tả', (row) => row.description],
                    ['Thời gian', time],
                ]}
            />
        </div>
    );
}
