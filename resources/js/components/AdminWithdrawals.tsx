import { CloseOutlined, ReloadOutlined } from '@ant-design/icons';
import {
    Alert,
    Button,
    Card,
    Descriptions,
    Drawer,
    Input,
    Pagination,
    Select,
    Skeleton,
    Statistic,
    Table,
    Tag,
} from 'antd';
import type { TableColumnsType } from 'antd';
import { useRef, useState } from 'react';
import { dateText, errorText, sessionApi, type PageData } from '../lib/sessionApi';
import useApi from '../lib/useApi';

type Withdrawal = {
    id: number;
    reference_id: string;
    amount: number;
    status: string;
    created_at?: string;
    description?: string;
    reject_reason?: string;
    qr_code_url?: string;
    wallet?: { user?: { name?: string; email?: string } };
};

const statusOptions = [
    { label: 'Tất cả trạng thái', value: '' },
    { label: 'Chờ xử lý', value: 'pending' },
    { label: 'Đã hoàn thành', value: 'success' },
    { label: 'Đã hủy', value: 'rejected' },
];
const number = new Intl.NumberFormat('vi-VN');
const money = (value: number) => `${number.format(Math.abs(value))}đ`;

function statusTag(status: string) {
    if (status === 'pending') return <Tag color="warning">Chờ duyệt</Tag>;
    if (['completed', 'success', 'approved'].includes(status)) return <Tag color="success">Thành công</Tag>;
    return <Tag color="error">Đã hủy</Tag>;
}

export default function AdminWithdrawals() {
    const [page, setPage] = useState(1);
    const [limit, setLimit] = useState(20);
    const [search, setSearch] = useState('');
    const [input, setInput] = useState('');
    const [status, setStatus] = useState('');
    const [selected, setSelected] = useState<Withdrawal>();

    const query = new URLSearchParams({ page: String(page), limit: String(limit) });
    if (search) query.set('search', search);
    if (status) query.set('status', status);
    const withdrawals = useApi<PageData<Withdrawal>>(`/wallet/withdrawals?${query}`);
    const rows = withdrawals.data?.data ?? [];
    const pending = rows.filter((row) => row.status === 'pending');
    const total = withdrawals.data?.total ?? 0;
    const columns: TableColumnsType<Withdrawal> = [
        {
            title: 'Mã GD',
            width: 150,
            render: (_, row) => (
                <button
                    type="button"
                    className="cursor-pointer text-left text-xs font-bold text-slate-700 dark:text-slate-200"
                    onClick={(event) => {
                        event.stopPropagation();
                        setSelected(row);
                    }}
                >
                    #{row.reference_id}
                </button>
            ),
        },
        {
            title: 'Người Dùng',
            width: 200,
            render: (_, row) => (
                <div className="flex flex-col">
                    <span className="text-xs font-bold text-slate-700 dark:text-slate-200">
                        {row.wallet?.user?.name || 'Ẩn danh'}
                    </span>
                    <span className="mt-0.5 max-w-[150px] truncate text-[11px] font-medium text-slate-500">
                        {row.wallet?.user?.email || 'N/A'}
                    </span>
                </div>
            ),
        },
        {
            title: 'Thời Gian',
            width: 170,
            render: (_, row) => <span className="text-xs font-medium text-slate-500">{dateText(row.created_at)}</span>,
        },
        {
            title: 'Số Tiền',
            align: 'right',
            width: 140,
            render: (_, row) => (
                <span className="text-[13px] font-bold text-rose-500">
                    {row.amount ? '-' : ''}
                    {money(row.amount)}
                </span>
            ),
        },
        {
            title: 'Trạng Thái',
            align: 'center',
            width: 130,
            render: (_, row) => statusTag(row.status),
        },
    ];

    return (
        <div className="flex min-w-0 flex-col gap-6 pb-12">
            <header>
                <h1 className="text-lg font-bold tracking-tight text-slate-800 dark:text-slate-100">
                    Yêu Cầu Rút Tiền
                </h1>
                <p className="mt-1 text-[13px] text-slate-500 dark:text-slate-400">
                    Quản lý và duyệt các lệnh rút tiền từ người dùng.
                </p>
            </header>
            <div className="grid gap-4 sm:grid-cols-3">
                {[
                    { title: 'Tổng Lệnh', value: rows.length },
                    { title: 'Chờ Xử Lý', value: pending.length, color: '#f59e0b' },
                    {
                        title: 'Tổng Tiền (Chờ)',
                        value: money(pending.reduce((sum, row) => sum + Math.abs(row.amount), 0)),
                        color: '#f43f5e',
                    },
                ].map(({ title, value, color }) => (
                    <Card key={title} size="small" variant="borderless" className="rounded-xl! shadow-sm">
                        {withdrawals.loading ? (
                            <Skeleton.Button active block />
                        ) : (
                            <Statistic title={title} value={value} valueStyle={{ color }} />
                        )}
                    </Card>
                ))}
            </div>
            <Card variant="borderless" className="min-w-0 rounded-2xl! shadow-sm" classNames={{ body: 'p-0!' }}>
                <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 p-4 dark:border-slate-800">
                    <div className="flex min-w-0 flex-wrap items-center gap-3">
                        <Input.Search
                            aria-label="Tìm kiếm mã GD"
                            placeholder="Tìm kiếm mã GD"
                            enterButton="Tìm"
                            className="w-[220px]! max-w-full"
                            value={input}
                            onChange={(event) => setInput(event.target.value)}
                            onSearch={(value) => {
                                setSearch(value.trim());
                                setPage(1);
                            }}
                        />
                        <Select
                            aria-label="Trạng thái"
                            className="w-45 max-w-full"
                            value={status}
                            options={statusOptions}
                            onChange={(value) => {
                                setStatus(value);
                                setPage(1);
                            }}
                        />
                        <Select
                            aria-label="Số lệnh mỗi trang"
                            className="w-30"
                            value={limit}
                            options={[10, 20, 50, 100].map((value) => ({ value, label: `${value} / trang` }))}
                            onChange={(value) => {
                                setLimit(value);
                                setPage(1);
                            }}
                        />
                        {(input || search || status) && (
                            <Button
                                type="text"
                                danger
                                icon={<CloseOutlined />}
                                onClick={() => {
                                    setInput('');
                                    setSearch('');
                                    setStatus('');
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
                        loading={withdrawals.loading}
                        onClick={withdrawals.reload}
                    >
                        Làm mới
                    </Button>
                </div>
                {withdrawals.error && <Alert className="m-4" type="error" showIcon title={withdrawals.error} />}
                <Table
                    rowKey="id"
                    columns={columns}
                    dataSource={rows}
                    loading={withdrawals.loading}
                    pagination={false}
                    scroll={{ x: 'max-content' }}
                    onRow={(row) => ({ className: 'cursor-pointer', onClick: () => setSelected(row) })}
                />
                {total > limit && (
                    <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 px-4 py-3 dark:border-slate-800">
                        <span className="text-xs font-medium text-slate-500">
                            Trang {page} / {Math.ceil(total / limit)}
                        </span>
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
            {selected && (
                <WithdrawalDetails
                    key={selected.id}
                    item={selected}
                    onClose={() => setSelected(undefined)}
                    onUpdated={() => {
                        if (page > 1 && rows.length === 1 && status) setPage(page - 1);
                        withdrawals.reload();
                        setSelected(undefined);
                    }}
                />
            )}
        </div>
    );
}

function WithdrawalDetails({
    item,
    onClose,
    onUpdated,
}: {
    item: Withdrawal;
    onClose: () => void;
    onUpdated: () => void;
}) {
    const [rejecting, setRejecting] = useState(false);
    const [reason, setReason] = useState('');
    const [error, setError] = useState('');
    const [busy, setBusy] = useState(false);
    const [open, setOpen] = useState(true);
    const submitting = useRef(false);
    const rejectReason = item.reject_reason || 'Không có lý do cụ thể';

    async function update(status: 'success' | 'rejected') {
        if (submitting.current) return;
        if (status === 'rejected' && !reason.trim()) {
            setError('Vui lòng nhập lý do từ chối');
            return;
        }
        submitting.current = true;
        setBusy(true);
        setError('');
        try {
            await sessionApi(`/wallet/withdrawals/${item.id}/status`, 'PUT', {
                status,
                ...(status === 'rejected' ? { rejectReason: reason.trim() } : {}),
            });
            onUpdated();
        } catch (failure) {
            setError(errorText(failure));
        } finally {
            submitting.current = false;
            setBusy(false);
        }
    }

    return (
        <Drawer
            open={open}
            onClose={() => {
                if (!submitting.current) setOpen(false);
            }}
            afterOpenChange={(visible) => {
                if (!visible) onClose();
            }}
            placement="right"
            size={450}
            styles={{ section: { maxWidth: '100vw' } }}
            closable={false}
            title={
                <div>
                    <h2 className="text-base font-bold text-slate-800 dark:text-slate-100">Chi Tiết Rút Tiền</h2>
                    <p className="mt-0.5 text-[11px] font-medium text-slate-500">{item.reference_id}</p>
                </div>
            }
            extra={
                <Button
                    type="text"
                    icon={<CloseOutlined />}
                    aria-label="Đóng chi tiết rút tiền"
                    disabled={busy}
                    onClick={() => setOpen(false)}
                />
            }
            footer={
                item.status === 'rejected' ? (
                    <Alert type="error" showIcon title={`Lý do từ chối: ${rejectReason}`} />
                ) : (
                    item.status === 'pending' && (
                        <div className="flex flex-col gap-3">
                            {rejecting && (
                                <div className="flex flex-col gap-1.5">
                                    <label
                                        htmlFor="withdrawal-reason"
                                        className="text-[11px] font-bold text-slate-700 dark:text-slate-300"
                                    >
                                        Lý do từ chối <span className="text-rose-500">*</span>
                                    </label>
                                    <Input.TextArea
                                        id="withdrawal-reason"
                                        rows={2}
                                        maxLength={100}
                                        disabled={busy}
                                        placeholder="Nhập lý do từ chối..."
                                        className="text-xs font-medium"
                                        value={reason}
                                        onChange={(event) => setReason(event.target.value)}
                                    />
                                    <div className="flex justify-between gap-2 text-[10px]">
                                        <span role={error ? 'alert' : undefined} className="font-medium text-rose-500">
                                            {error}
                                        </span>
                                        <span className="shrink-0 text-slate-400">{reason.length}/100</span>
                                    </div>
                                </div>
                            )}
                            {!rejecting && error && <Alert type="error" showIcon title={error} />}
                            <div className="flex flex-wrap justify-end gap-2">
                                {rejecting ? (
                                    <>
                                        <Button
                                            disabled={busy}
                                            onClick={() => {
                                                setError('');
                                                setRejecting(false);
                                            }}
                                        >
                                            Hủy
                                        </Button>
                                        <Button
                                            type="primary"
                                            danger
                                            loading={busy}
                                            onClick={() => void update('rejected')}
                                        >
                                            Xác nhận từ chối
                                        </Button>
                                    </>
                                ) : (
                                    <>
                                        <Button
                                            danger
                                            disabled={busy}
                                            className="font-semibold"
                                            onClick={() => {
                                                setError('');
                                                setRejecting(true);
                                            }}
                                        >
                                            Từ Chối
                                        </Button>
                                        <Button
                                            type="primary"
                                            loading={busy}
                                            className="font-semibold"
                                            onClick={() => void update('success')}
                                        >
                                            Duyệt Lệnh
                                        </Button>
                                    </>
                                )}
                            </div>
                        </div>
                    )
                )
            }
        >
            <div className="flex flex-col gap-6">
                {item.qr_code_url?.startsWith('https://img.vietqr.io/') && (
                    <Card size="small" variant="borderless" className="bg-slate-50! text-center dark:bg-slate-900/50!">
                        <h3 className="mb-4 text-[10px] font-bold tracking-wider text-slate-500 uppercase">
                            Quét QR chuyển khoản
                        </h3>
                        <div className="inline-block rounded-lg border border-slate-200 bg-white p-2 shadow-sm">
                            <img src={item.qr_code_url} alt="Mã VietQR" className="size-40 object-contain" />
                        </div>
                        <p className="mx-auto mt-4 max-w-[250px] text-[11px] text-slate-500">
                            Sử dụng App Ngân hàng để quét mã QR.
                        </p>
                    </Card>
                )}
                <Descriptions
                    column={1}
                    bordered
                    size="small"
                    items={[
                        { key: 'status', label: 'Trạng Thái', children: statusTag(item.status) },
                        {
                            key: 'amount',
                            label: 'Số Tiền',
                            children: <strong className="text-rose-500">{money(item.amount)}</strong>,
                        },
                        {
                            key: 'name',
                            label: 'Khách Hàng',
                            children: <strong>{item.wallet?.user?.name || 'Ẩn danh'}</strong>,
                        },
                        {
                            key: 'email',
                            label: 'Email',
                            children: <span className="wrap-anywhere">{item.wallet?.user?.email || 'N/A'}</span>,
                        },
                        {
                            key: 'description',
                            label: 'Mô Tả',
                            children: (
                                <span className="font-medium wrap-anywhere">
                                    {item.description || 'Không có mô tả'}
                                </span>
                            ),
                        },
                        ...(item.status === 'rejected'
                            ? [
                                  {
                                      key: 'reason',
                                      label: 'Lý Do Hủy',
                                      children: (
                                          <span className="font-medium wrap-anywhere text-rose-500">
                                              {rejectReason}
                                          </span>
                                      ),
                                  },
                              ]
                            : []),
                    ]}
                />
            </div>
        </Drawer>
    );
}
