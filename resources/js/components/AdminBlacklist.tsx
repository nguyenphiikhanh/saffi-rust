import { DeleteOutlined, PlusOutlined, ReloadOutlined } from '@ant-design/icons';
import {
    Alert,
    Button,
    Card,
    Descriptions,
    Drawer,
    Modal,
    Pagination,
    Popconfirm,
    Select,
    Table,
    Tag,
    message,
} from 'antd';
import type { TableColumnsType } from 'antd';
import { useRef, useState } from 'react';
import { errorText, sessionApi, type PageData } from '../lib/sessionApi';
import useApi from '../lib/useApi';
import { MemberAvatar, MemberRank } from './AdminMemberDisplay';
import MemberPicker, { type Member } from './AdminMemberPicker';

type BlacklistedUser = {
    id: number;
    user_id: number | null;
    name: string | null;
    email: string | null;
    role: string | null;
    rank: string | null;
    image: string | null;
    blacklisted_at: string | null;
    created_at: string | null;
};
const path = '/admin/blacklist-commission';
const limits = [10, 20, 50, 100].map((value) => ({ value, label: `${value} / trang` }));
const date = new Intl.DateTimeFormat('vi-VN', { timeZone: 'Asia/Ho_Chi_Minh' });

function formatDate(value: string | null) {
    const parsed = value ? new Date(value) : null;
    return parsed && !Number.isNaN(parsed.valueOf()) ? date.format(parsed) : 'N/A';
}

function isNewUser(value: string | null) {
    if (!value) return false;
    const age = Date.now() - new Date(value).valueOf();
    return age >= 0 && age < 7 * 24 * 60 * 60 * 1000;
}

export default function AdminBlacklist() {
    const [limit, setLimit] = useState(20);
    const [page, setPage] = useState(1);
    const [picker, setPicker] = useState(false);
    const [selected, setSelected] = useState<BlacklistedUser>();
    const [drawerOpen, setDrawerOpen] = useState(false);
    const [adding, setAdding] = useState(false);
    const [removing, setRemoving] = useState<number>();
    const mutation = useRef(false);
    const [notice, holder] = message.useMessage();
    const list = useApi<PageData<BlacklistedUser>>(`${path}?page=${page}&limit=${limit}`);
    const rows = list.data?.data ?? [];
    const total = list.data?.total ?? 0;

    function showDetails(user: BlacklistedUser) {
        setSelected(user);
        setDrawerOpen(true);
    }

    async function add(user: Member) {
        if (mutation.current) return;
        mutation.current = true;
        setAdding(true);
        try {
            await sessionApi(path, 'POST', { user_id: user.id });
            void notice.success('Đã thêm người dùng vào Blacklist.');
            setPicker(false);
            list.reload();
        } catch (error) {
            void notice.error(errorText(error));
        } finally {
            mutation.current = false;
            setAdding(false);
        }
    }

    async function remove(id: number) {
        if (mutation.current) return;
        mutation.current = true;
        setRemoving(id);
        try {
            await sessionApi(`${path}/${id}`, 'DELETE');
            void notice.success('Đã xoá người dùng khỏi Blacklist.');
            if (selected?.id === id) setDrawerOpen(false);
            if (page > 1 && total === (page - 1) * limit + 1) setPage(page - 1);
            list.reload();
        } catch (error) {
            void notice.error(errorText(error));
        } finally {
            mutation.current = false;
            setRemoving(undefined);
        }
    }

    const columns: TableColumnsType<BlacklistedUser> = [
        {
            title: 'Thành viên',
            key: 'member',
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
                            title={user.email ?? undefined}
                            className="mt-0.5 block max-w-[200px] truncate text-[10px] text-slate-400 select-all"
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
            title: 'Thời gian ghim',
            key: 'pinned',
            width: 140,
            align: 'right',
            render: (_, user) => (
                <span className="text-xs font-medium text-slate-400 dark:text-slate-500">
                    {formatDate(user.blacklisted_at ?? user.created_at)}
                </span>
            ),
        },
        {
            title: 'Thao tác',
            key: 'actions',
            width: 100,
            align: 'center',
            render: (_, user) => (
                <div onClick={(event) => event.stopPropagation()}>
                    <Popconfirm
                        title="Bạn có chắc chắn muốn xoá người dùng này khỏi Blacklist?"
                        okText="Xoá"
                        cancelText="Huỷ"
                        okButtonProps={{ danger: true }}
                        onConfirm={() => remove(user.id)}
                    >
                        <Button
                            type="text"
                            size="small"
                            danger
                            icon={<DeleteOutlined />}
                            loading={removing === user.id}
                            disabled={removing !== undefined && removing !== user.id}
                        >
                            Xoá
                        </Button>
                    </Popconfirm>
                </div>
            ),
        },
    ];

    return (
        <div className="flex min-w-0 flex-col gap-6 pb-12">
            {holder}
            <header className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                <div>
                    <h1 className="text-lg font-bold tracking-tight text-slate-800 dark:text-slate-100">
                        Danh Sách Ghim (Blacklist)
                    </h1>
                    <p className="mt-1 text-[13px] text-slate-500 dark:text-slate-400">
                        Người dùng bị Shopee ghim huỷ hoa hồng, phải sử dụng Affiliate ID khác.
                    </p>
                </div>
                <Button
                    type="primary"
                    icon={<PlusOutlined />}
                    className="self-start font-semibold sm:self-auto"
                    disabled={removing !== undefined}
                    onClick={() => setPicker(true)}
                >
                    Thêm người dùng
                </Button>
            </header>
            {list.error && <Alert type="error" showIcon title={list.error} />}
            <Card variant="borderless" className="min-w-0 rounded-2xl! shadow-sm" classNames={{ body: 'p-0!' }}>
                <div className="flex flex-col justify-between gap-3 border-b border-slate-100 p-4 sm:flex-row sm:items-center dark:border-slate-800">
                    <p className="text-xs font-semibold text-slate-500">Danh sách người dùng bị ghim hoa hồng</p>
                    <div className="flex flex-wrap items-center gap-3">
                        <Select
                            aria-label="Số người dùng mỗi trang"
                            value={limit}
                            options={limits}
                            className="w-30"
                            onChange={(value) => {
                                setLimit(value);
                                setPage(1);
                            }}
                        />
                        <Button
                            type="primary"
                            ghost
                            loading={list.loading}
                            icon={<ReloadOutlined />}
                            onClick={list.reload}
                        >
                            Làm mới
                        </Button>
                    </div>
                </div>
                <Table
                    rowKey="id"
                    columns={columns}
                    dataSource={rows}
                    loading={list.loading}
                    pagination={false}
                    scroll={{ x: 'max-content' }}
                    onRow={(user) => ({ className: 'cursor-pointer', onClick: () => showDetails(user) })}
                />
                <div className="flex flex-col items-center justify-between gap-3 border-t border-slate-100 px-4 py-3 sm:flex-row dark:border-slate-800">
                    <span className="text-xs font-medium text-slate-500">
                        Tổng {rows.length} người dùng trên trang này
                    </span>
                    {total > limit && (
                        <Pagination
                            current={page}
                            total={total}
                            pageSize={limit}
                            showSizeChanger={false}
                            showLessItems
                            onChange={setPage}
                        />
                    )}
                </div>
            </Card>
            <Drawer
                placement="right"
                size={400}
                styles={{ section: { maxWidth: '100vw' } }}
                title="Hồ sơ người dùng bị ghim"
                open={drawerOpen}
                onClose={() => setDrawerOpen(false)}
                afterOpenChange={(visible) => {
                    if (!visible) setSelected(undefined);
                }}
                footer={
                    selected && (
                        <p className="text-xs font-medium text-slate-400">
                            Vai trò: <strong>{selected.role === 'admin' ? 'ADMIN' : 'MEMBER'}</strong>
                        </p>
                    )
                }
            >
                {selected && (
                    <div className="flex flex-col gap-6">
                        <p className="-mt-4 text-[11px] font-medium text-slate-500 select-all">
                            UID: {selected.user_id ?? 'N/A'}
                        </p>
                        <div className="flex flex-col items-center gap-3 text-center">
                            <MemberAvatar user={selected} size={80} />
                            <div className="min-w-0">
                                <h2 className="text-lg font-bold wrap-anywhere text-slate-800 dark:text-slate-100">
                                    {selected.name || 'User'}
                                </h2>
                                <p className="text-sm wrap-anywhere text-slate-500 select-all">{selected.email}</p>
                                <Tag color="red" className="mt-2">
                                    Đang bị ghim Blacklist
                                </Tag>
                            </div>
                        </div>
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
                                    key: 'pinned',
                                    label: 'Thời gian ghim',
                                    children: (
                                        <strong className="text-xs">
                                            {formatDate(selected.blacklisted_at ?? selected.created_at)}
                                        </strong>
                                    ),
                                },
                                {
                                    key: 'registered',
                                    label: 'Ngày đăng ký',
                                    children: <strong className="text-xs">{formatDate(selected.created_at)}</strong>,
                                },
                            ]}
                        />
                    </div>
                )}
            </Drawer>
            <Modal
                title="Thêm người dùng vào Blacklist"
                open={picker}
                footer={null}
                destroyOnHidden
                onCancel={() => {
                    if (!adding) setPicker(false);
                }}
            >
                <MemberPicker adding disabled={adding} onSelect={(user) => void add(user)} />
            </Modal>
        </div>
    );
}
