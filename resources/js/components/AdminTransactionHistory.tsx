import { CloseOutlined, DeleteOutlined, ReloadOutlined, TeamOutlined, UserOutlined } from '@ant-design/icons';
import { usePage } from '@inertiajs/react';
import {
    Alert,
    Avatar,
    Button,
    Card,
    DatePicker,
    Empty,
    Modal,
    Pagination,
    Select,
    Skeleton,
    Statistic,
    Table,
    Tag,
} from 'antd';
import type { TableColumnsType } from 'antd';
import { useState, type ComponentProps } from 'react';
import { dateText, type PageData } from '../lib/sessionApi';
import useApi from '../lib/useApi';
import MemberPicker, { type Member } from './AdminMemberPicker';

type Overview = Member & {
    wallet?: { available_balance: number; total_paid: number } | null;
    completed_orders_count?: number;
    rank?: string;
};
type Transaction = {
    id: number;
    amount: number;
    description?: string | null;
    reference_id?: string | null;
    status: string;
    type: string;
    created_at?: string | null;
};
type DateRange = ComponentProps<typeof DatePicker.RangePicker>['value'];

const path = '/admin/history-transaction';
const pageSize = 10;
const card = 'min-w-0 rounded-2xl! shadow-sm';
const number = new Intl.NumberFormat('vi-VN');
const money = (value: number) => `${number.format(value === 0 ? 0 : value)}đ`;
const statusOptions = [
    { value: '', label: 'Tất cả trạng thái' },
    { value: 'success', label: 'Thành công' },
    { value: 'pending', label: 'Đang xử lý' },
    { value: 'rejected', label: 'Đã hủy' },
];
const types = [
    { value: 'commission', label: 'Hoa hồng đơn', badge: '⚡ Hoa hồng đơn', color: 'blue' },
    { value: 'referral_commission', label: 'HH Giới thiệu', badge: '💰 HH Giới thiệu', color: 'orange' },
    { value: 'point', label: 'Đổi S-Point', badge: '🎁 Đổi S-Point', color: 'gold' },
    { value: 'withdrawal', label: 'Rút tiền', badge: '💸 Rút tiền', color: 'purple' },
];
const rankings: Record<string, string> = { gold: 'VÀNG', obsidian: 'TINH HOA', diamond: 'KIM CƯƠNG' };

function statusTag(status: string) {
    if (status === 'success' || status === 'completed') return <Tag color="success">THÀNH CÔNG</Tag>;
    if (status === 'pending') return <Tag color="warning">ĐANG XỬ LÝ</Tag>;
    return <Tag color="error">ĐÃ HỦY</Tag>;
}

const columns: TableColumnsType<Transaction> = [
    {
        title: 'Thời gian',
        key: 'time',
        width: 150,
        render: (_, row) => (
            <span className="text-xs font-medium text-slate-500">{row.created_at ? dateText(row.created_at) : ''}</span>
        ),
    },
    {
        title: 'Nội dung / Tham chiếu',
        key: 'reference',
        width: 220,
        render: (_, row) => (
            <div className="space-y-0.5">
                {row.reference_id && (
                    <div className="text-xs font-bold text-slate-700 dark:text-slate-200">#{row.reference_id}</div>
                )}
                {row.description && (
                    <div title={row.description} className="max-w-60 truncate text-[11px] text-slate-500">
                        {row.description}
                    </div>
                )}
            </div>
        ),
    },
    {
        title: 'Loại GD',
        key: 'type',
        align: 'center',
        width: 150,
        render: (_, row) => {
            const type = types.find(({ value }) => value === row.type);
            return (
                <Tag color={type?.color} className="m-0! font-bold">
                    {type?.badge ?? row.type}
                </Tag>
            );
        },
    },
    {
        title: 'Số tiền',
        key: 'amount',
        align: 'right',
        width: 140,
        render: (_, row) => (
            <strong
                className={`text-[13px] font-black ${row.amount > 0 ? 'text-emerald-600 dark:text-emerald-400' : 'text-rose-600 dark:text-rose-400'}`}
            >
                {row.amount > 0 ? '+' : ''}
                {money(row.amount)}
            </strong>
        ),
    },
    { title: 'Trạng thái', key: 'status', align: 'center', width: 130, render: (_, row) => statusTag(row.status) },
];

export default function AdminTransactionHistory() {
    const { url } = usePage();
    const [userId, setUserId] = useState(() => {
        const id = new URLSearchParams(url.split('?')[1]).get('user') ?? '';
        return /^[1-9]\d*$/.test(id) ? id : '';
    });
    const [member, setMember] = useState<Member>();
    const [picker, setPicker] = useState(false);

    return (
        <div className="flex min-w-0 flex-col gap-6 pb-12">
            <header className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                <div>
                    <h1 className="text-lg font-bold tracking-tight text-slate-800 dark:text-slate-100">
                        Lịch sử giao dịch
                    </h1>
                    <p className="mt-1 text-[13px] text-slate-500 dark:text-slate-400">
                        Xem chi tiết lịch sử giao dịch và biến động số dư của thành viên.
                    </p>
                </div>
                <Button
                    type="primary"
                    icon={<UserOutlined />}
                    className="self-start font-semibold sm:self-auto"
                    onClick={() => setPicker(true)}
                >
                    Chọn Người Dùng
                </Button>
            </header>
            {userId ? (
                <MemberTransactions
                    key={userId}
                    userId={userId}
                    member={member}
                    onClose={() => {
                        setUserId('');
                        setMember(undefined);
                    }}
                />
            ) : (
                <Card
                    variant="borderless"
                    className={card}
                    classNames={{ body: 'grid min-h-[400px] place-items-center' }}
                >
                    <Empty
                        image={<TeamOutlined className="text-5xl text-slate-300" />}
                        description="Vui lòng chọn người dùng để xem thông tin lịch sử giao dịch"
                    >
                        <Button type="primary" className="font-semibold" onClick={() => setPicker(true)}>
                            Chọn ngay
                        </Button>
                    </Empty>
                </Card>
            )}
            <Modal
                title="Tìm kiếm thành viên"
                open={picker}
                onCancel={() => setPicker(false)}
                footer={null}
                destroyOnHidden
            >
                <MemberPicker
                    onSelect={(user) => {
                        setMember(user);
                        setUserId(String(user.id));
                        setPicker(false);
                    }}
                />
            </Modal>
        </div>
    );
}

function MemberTransactions({ userId, member, onClose }: { userId: string; member?: Member; onClose: () => void }) {
    const [range, setRange] = useState<DateRange>(null);
    const [status, setStatus] = useState('');
    const [type, setType] = useState('');
    const [page, setPage] = useState(1);
    const query = new URLSearchParams({ page: String(page), limit: String(pageSize) });
    if (status) query.set('status', status);
    if (type) query.set('type', type);
    if (range?.[0] && range[1]) {
        query.set('start_date', range[0].format('YYYY-MM-DD'));
        query.set('end_date', range[1].format('YYYY-MM-DD'));
    }
    const overview = useApi<Overview | null>(`${path}/${userId}/overview`);
    const transactions = useApi<PageData<Transaction>>(`${path}/${userId}?${query}`);
    const profile = overview.data ?? member;
    const total = transactions.data?.total ?? 0;
    const stats = [
        { title: 'Số dư khả dụng', value: money(overview.data?.wallet?.available_balance ?? 0), color: '#10b981' },
        { title: 'Số tiền đã rút', value: money(overview.data?.wallet?.total_paid ?? 0), color: '#ee4d2d' },
        { title: 'Số đơn hoàn thành', value: overview.data?.completed_orders_count ?? 0 },
        {
            title: 'Xếp hạng',
            value: rankings[overview.data?.rank?.toLowerCase() ?? ''] ?? 'BẠC',
            color: '#f59e0b',
            fontSize: 20,
        },
    ];

    return (
        <div className="flex min-w-0 flex-col gap-6">
            <Card variant="borderless" className={card}>
                <div className="flex items-center gap-4">
                    <Avatar
                        size={56}
                        src={profile?.image || undefined}
                        className="shrink-0 border border-indigo-100 bg-indigo-50! font-bold text-indigo-600! uppercase dark:bg-indigo-950!"
                    >
                        {profile?.name?.charAt(0) || 'U'}
                    </Avatar>
                    <div className="min-w-0">
                        <h2 className="text-base font-bold wrap-anywhere text-slate-800 dark:text-slate-100">
                            {profile?.name || 'Người dùng'}
                        </h2>
                        <p className="text-sm wrap-anywhere text-slate-500">{profile?.email}</p>
                    </div>
                    <Button type="text" className="ml-auto shrink-0" icon={<CloseOutlined />} onClick={onClose}>
                        Đóng
                    </Button>
                </div>
            </Card>
            {overview.error && <Alert type="error" showIcon title={overview.error} />}
            {overview.data === null && <Alert type="warning" showIcon title="Không tìm thấy người dùng." />}
            <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
                {stats.map(({ title, value, color, fontSize }) => (
                    <Card key={title} size="small" variant="borderless" className="min-w-0 rounded-xl! shadow-sm">
                        {overview.loading ? (
                            <Skeleton.Button active block />
                        ) : (
                            <Statistic
                                title={title}
                                value={overview.data ? value : '—'}
                                valueStyle={{ color, fontSize, fontWeight: fontSize ? 'bold' : undefined }}
                            />
                        )}
                    </Card>
                ))}
            </div>
            <Card variant="borderless" className={card} classNames={{ body: 'p-0!' }}>
                <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 p-4 dark:border-slate-800">
                    <div className="flex min-w-0 flex-wrap items-center gap-3">
                        <DatePicker.RangePicker
                            value={range}
                            className="w-[260px] max-w-full"
                            format="DD/MM/YYYY"
                            placeholder={['Từ ngày', 'Đến ngày']}
                            onChange={(value) => {
                                setRange(value);
                                setPage(1);
                            }}
                        />
                        <Select
                            aria-label="Trạng thái giao dịch"
                            className="w-40 max-w-full"
                            value={status}
                            options={statusOptions}
                            onChange={(value) => {
                                setStatus(value);
                                setPage(1);
                            }}
                        />
                        <Select
                            aria-label="Loại giao dịch"
                            className="w-40 max-w-full"
                            value={type}
                            options={[{ value: '', label: 'Tất cả GD' }, ...types]}
                            onChange={(value) => {
                                setType(value);
                                setPage(1);
                            }}
                        />
                        {(status || type || range) && (
                            <Button
                                type="text"
                                danger
                                icon={<DeleteOutlined />}
                                onClick={() => {
                                    setStatus('');
                                    setType('');
                                    setRange(null);
                                    setPage(1);
                                }}
                            >
                                Xóa bộ lọc
                            </Button>
                        )}
                    </div>
                    <Button
                        type="primary"
                        ghost
                        icon={<ReloadOutlined />}
                        loading={transactions.loading}
                        onClick={transactions.reload}
                    >
                        Làm mới
                    </Button>
                </div>
                {transactions.error && <Alert className="m-4" type="error" showIcon title={transactions.error} />}
                <Table
                    rowKey="id"
                    columns={columns}
                    dataSource={transactions.data?.data ?? []}
                    loading={transactions.loading}
                    pagination={false}
                    scroll={{ x: 'max-content' }}
                />
                {total > pageSize && (
                    <div className="flex justify-end border-t border-slate-100 px-4 py-3 dark:border-slate-800">
                        <Pagination
                            current={page}
                            total={total}
                            pageSize={pageSize}
                            showSizeChanger={false}
                            showLessItems
                            onChange={setPage}
                        />
                    </div>
                )}
            </Card>
        </div>
    );
}
