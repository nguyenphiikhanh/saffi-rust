import { ReloadOutlined } from '@ant-design/icons';
import { Alert, Button, Card, Checkbox, Descriptions, Drawer, Input, Pagination, Select, Table, Tag } from 'antd';
import type { TableColumnsType } from 'antd';
import { useState } from 'react';
import { MemberAvatar, MemberRank } from './AdminMemberDisplay';
import type { Member } from './AdminMemberPicker';
import type { PageData } from '../lib/sessionApi';
import useApi from '../lib/useApi';

type User = Member & {
    role: string;
    referrer?: { name: string; email: string };
    rank: string;
    created_at?: string | null;
    completed_orders_count: number;
    orders_to_next_rank: number;
    wallet?: { availableBalance?: number | null } | null;
};

const rankOptions = [
    { value: '', label: 'Tất cả cấp bậc' },
    { value: 'silver', label: 'Hạng Bạc' },
    { value: 'gold', label: 'Hạng Vàng' },
    { value: 'obsidian', label: 'Hạng Tinh hoa' },
];
const sortOptions = [
    { value: 'newest', label: 'Mới nhất' },
    { value: 'oldest', label: 'Cũ nhất' },
    { value: 'balance', label: 'Số dư cao nhất' },
    { value: 'balance_asc', label: 'Số dư thấp nhất' },
];
const limitOptions = [10, 20, 50, 100].map((value) => ({ value, label: `${value} / trang` }));
const number = new Intl.NumberFormat('vi-VN');
const date = new Intl.DateTimeFormat('vi-VN', {
    timeZone: 'Asia/Ho_Chi_Minh',
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
});
const month = new Intl.DateTimeFormat('vi-VN', { timeZone: 'Asia/Ho_Chi_Minh', month: 'numeric', year: 'numeric' });
const balance = (user: User) => `${number.format(user.wallet?.availableBalance ?? 0)}đ`;

function joinDate(value: User['created_at']) {
    const joined = value ? new Date(value) : null;
    return joined && !Number.isNaN(joined.valueOf()) ? date.format(joined) : 'N/A';
}

function isNewUser(value: User['created_at']) {
    const joined = value ? new Date(value) : null;
    return joined && !Number.isNaN(joined.valueOf()) && month.format(joined) === month.format(new Date());
}

export default function AdminUsers() {
    const [rank, setRank] = useState('');
    const [limit, setLimit] = useState(10);
    const [sort, setSort] = useState('balance');
    const [referred, setReferred] = useState(false);
    const [input, setInput] = useState('');
    const [search, setSearch] = useState('');
    const [page, setPage] = useState(1);
    const [selected, setSelected] = useState<User>();
    const [drawerOpen, setDrawerOpen] = useState(false);

    const query = new URLSearchParams({ page: String(page), limit: String(limit), search });
    if (sort !== 'balance') query.set('sort', sort);
    if (referred) query.set('referred', 'true');
    if (rank) query.set('rank', rank);
    const users = useApi<PageData<User>>(`/user/list?${query}`);
    const total = users.data?.total ?? 0;

    function showDetails(user: User) {
        setSelected(user);
        setDrawerOpen(true);
    }

    function applySearch(value: string) {
        setPage(1);
        setSearch(value.trim());
    }

    const columns: TableColumnsType<User> = [
        {
            title: 'Thành viên',
            key: 'name',
            width: 260,
            render: (_, user) => (
                <div className="flex items-center gap-3 py-1">
                    <MemberAvatar user={user} size={36} />
                    <div className="min-w-0">
                        <div className="flex items-center gap-1.5">
                            <button
                                type="button"
                                className="cursor-pointer text-left text-xs font-bold text-slate-800 dark:text-slate-200"
                                onClick={(event) => {
                                    event.stopPropagation();
                                    showDetails(user);
                                }}
                            >
                                {user.name || 'User'}
                            </button>
                            {isNewUser(user.created_at) && (
                                <Tag color="green" className="px-1! text-[8px]! leading-4!">
                                    Mới
                                </Tag>
                            )}
                        </div>
                        <span
                            className="mt-0.5 block max-w-[200px] truncate text-[10px] text-slate-400 select-all"
                            title={user.email}
                        >
                            {user.email}
                        </span>
                    </div>
                </div>
            ),
        },
        {
            title: 'Vai trò',
            key: 'role',
            width: 110,
            align: 'center',
            render: (_, user) => (
                <Tag className="m-0!" color={user.role === 'admin' ? 'orange' : 'default'}>
                    {user.role === 'admin' ? 'Admin' : 'Member'}
                </Tag>
            ),
        },
        {
            title: 'Cấp bậc',
            key: 'rank',
            width: 140,
            align: 'center',
            render: (_, user) => <MemberRank rank={user.rank} />,
        },
        {
            title: 'Số dư',
            key: 'balance',
            width: 140,
            align: 'right',
            render: (_, user) => (
                <span className="text-xs font-black text-emerald-600 dark:text-emerald-400">{balance(user)}</span>
            ),
        },
        {
            title: 'Đơn hàng',
            key: 'orders',
            width: 110,
            align: 'center',
            render: (_, user) => (
                <span className="text-xs font-bold text-slate-700 dark:text-slate-300">
                    {user.completed_orders_count ?? 0}
                </span>
            ),
        },
        {
            title: 'Tham gia',
            key: 'joined',
            width: 120,
            align: 'right',
            render: (_, user) => (
                <span className="text-xs font-medium text-slate-400 dark:text-slate-500">
                    {joinDate(user.created_at)}
                </span>
            ),
        },
    ];

    return (
        <div className="flex min-w-0 flex-col gap-6 pb-12">
            <header>
                <h1 className="text-lg font-bold tracking-tight text-slate-800 dark:text-slate-100">
                    Quản lý Thành Viên
                </h1>
                <p className="mt-1 text-[13px] text-slate-500 dark:text-slate-400">
                    Danh sách thành viên đăng ký sử dụng nền tảng Saffi.
                </p>
            </header>
            {users.error && <Alert type="error" showIcon title={users.error} />}
            <Card variant="borderless" className="min-w-0 rounded-2xl! shadow-sm" classNames={{ body: 'p-0!' }}>
                <div className="flex flex-col gap-4 border-b border-slate-100 p-4 lg:flex-row lg:items-center lg:justify-between dark:border-slate-800">
                    <div className="flex min-w-0 flex-wrap items-center gap-3">
                        <Select
                            aria-label="Cấp bậc"
                            className="w-[150px]"
                            value={rank}
                            options={rankOptions}
                            onChange={(value) => {
                                setRank(value);
                                applySearch(input);
                            }}
                        />
                        <Select
                            aria-label="Số thành viên mỗi trang"
                            className="w-30"
                            value={limit}
                            options={limitOptions}
                            onChange={(value) => {
                                setLimit(value);
                                applySearch(input);
                            }}
                        />
                        <Select
                            aria-label="Sắp xếp thành viên"
                            className="w-40"
                            value={sort}
                            options={sortOptions}
                            onChange={(value) => {
                                setSort(value);
                                applySearch(input);
                            }}
                        />
                        <Checkbox
                            checked={referred}
                            onChange={(event) => {
                                setReferred(event.target.checked);
                                applySearch(input);
                            }}
                        >
                            Được giới thiệu
                        </Checkbox>
                        <Input.Search
                            aria-label="Tìm tên hoặc email"
                            placeholder="Tìm tên, email..."
                            className="w-60! max-w-full"
                            value={input}
                            onChange={(event) => setInput(event.target.value)}
                            onSearch={applySearch}
                            enterButton
                        />
                    </div>
                    <Button
                        className="self-start font-medium lg:self-auto"
                        type="primary"
                        ghost
                        icon={<ReloadOutlined />}
                        loading={users.loading}
                        onClick={() => {
                            applySearch(input);
                            users.reload();
                        }}
                    >
                        Làm mới
                    </Button>
                </div>
                <Table
                    rowKey="id"
                    columns={columns}
                    dataSource={users.data?.data ?? []}
                    loading={users.loading}
                    pagination={false}
                    scroll={{ x: 'max-content' }}
                    onRow={(user) => ({ className: 'cursor-pointer', onClick: () => showDetails(user) })}
                />
                {total > limit && (
                    <div className="flex justify-end border-t border-slate-100 px-4 py-3 dark:border-slate-800">
                        <Pagination
                            current={page}
                            total={total}
                            pageSize={limit}
                            showSizeChanger={false}
                            showLessItems
                            onChange={setPage}
                        />
                    </div>
                )}
            </Card>
            <Drawer
                open={drawerOpen}
                onClose={() => setDrawerOpen(false)}
                afterOpenChange={(visible) => {
                    if (!visible) setSelected(undefined);
                }}
                title="Hồ sơ người dùng"
                placement="right"
                size={400}
                styles={{ section: { maxWidth: '100vw' } }}
                footer={
                    selected && (
                        <p className="text-xs font-medium text-slate-400">
                            Vai trò:{' '}
                            <strong className="uppercase">{selected.role === 'admin' ? 'Admin' : 'Member'}</strong>
                        </p>
                    )
                }
            >
                {selected && (
                    <div className="flex flex-col gap-6">
                        <p className="-mt-4 text-[11px] font-medium text-slate-500 select-all">UID: {selected.id}</p>
                        <div className="flex flex-col items-center gap-3 text-center">
                            <MemberAvatar user={selected} size={80} />
                            <div className="min-w-0">
                                <h2 className="text-lg font-bold wrap-anywhere text-slate-800 dark:text-slate-100">
                                    {selected.name || 'User'}
                                </h2>
                                <p className="text-sm wrap-anywhere text-slate-500 select-all">{selected.email}</p>
                                {isNewUser(selected.created_at) && (
                                    <Tag color="green" className="mt-2">
                                        Người dùng mới
                                    </Tag>
                                )}
                            </div>
                        </div>
                        {selected.referrer && (
                            <p className="text-sm wrap-anywhere text-slate-500">
                                Giới thiệu bởi{' '}
                                <strong className="text-slate-800 dark:text-slate-200">
                                    {selected.referrer.name} ({selected.referrer.email})
                                </strong>
                            </p>
                        )}
                        <Descriptions
                            column={1}
                            bordered
                            size="small"
                            items={[
                                {
                                    key: 'rank',
                                    label: 'Cấp bậc',
                                    children: <MemberRank rank={selected.rank} detailed />,
                                },
                                {
                                    key: 'balance',
                                    label: 'Số dư',
                                    children: (
                                        <strong className="text-emerald-600 dark:text-emerald-400">
                                            {balance(selected)}
                                        </strong>
                                    ),
                                },
                                {
                                    key: 'joined',
                                    label: 'Tham gia',
                                    children: <strong className="text-xs">{joinDate(selected.created_at)}</strong>,
                                },
                                {
                                    key: 'count',
                                    label: 'Đơn thành công',
                                    children: (
                                        <strong className="text-xs">{selected.completed_orders_count ?? 0}</strong>
                                    ),
                                },
                                {
                                    key: 'next',
                                    label: 'Thăng hạng',
                                    children: (
                                        <span className="text-xs">
                                            {selected.orders_to_next_rank > 0
                                                ? `Cần thêm ${selected.orders_to_next_rank} đơn`
                                                : 'Đã đạt cấp tối đa'}
                                        </span>
                                    ),
                                },
                            ]}
                        />
                    </div>
                )}
            </Drawer>
        </div>
    );
}
