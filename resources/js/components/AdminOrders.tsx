import {
    CloseOutlined,
    DeleteOutlined,
    FilterOutlined,
    ReloadOutlined,
    RightOutlined,
    SyncOutlined,
    UploadOutlined,
    UserOutlined,
} from '@ant-design/icons';
import {
    Alert,
    Button,
    Card,
    DatePicker,
    Descriptions,
    Drawer,
    Input,
    Modal,
    Pagination,
    Select,
    Skeleton,
    Space,
    Statistic,
    Table,
    Tag,
    Upload,
    message,
} from 'antd';
import type { TableColumnsType } from 'antd';
import { useState } from 'react';
import { dateText, errorText, sessionApi, type PageData } from '../lib/sessionApi';
import { readShopeeOrders } from '../lib/shopeeCsv';
import MemberPicker, { type Member } from './AdminMemberPicker';
import useApi from '../lib/useApi';

type Order = {
    id: number;
    order_id: string;
    type?: number;
    order_status?: string;
    user_id?: number;
    user_name?: string;
    user_email?: string;
    user_rank?: string;
    commission_rate?: number;
    product_name?: string;
    shop_name?: string;
    order_time?: string;
    click_time?: string;
    updated_at?: string;
    sub_id?: string;
    purchase_value?: number;
    actual_commission?: number;
    user_commission?: number;
};
type Action = 'tiktok' | 'lazada' | 'upload';

const statuses = [
    { value: '', label: 'Tất cả trạng thái' },
    { value: 'Pending', label: 'Chờ duyệt' },
    { value: 'Completed', label: 'Thành công' },
    { value: 'Unpaid', label: 'Chờ thanh toán' },
    { value: 'Cancelled', label: 'Đã hủy' },
];
const platforms = [
    { label: 'Shopee', icon: 'shopee' },
    { label: 'TikTok', icon: 'tiktok' },
    { label: 'Lazada', icon: 'lazada' },
    { label: 'ShopeeFood', icon: 'shopeefood' },
];
const number = new Intl.NumberFormat('vi-VN');
const shortDate = new Intl.DateTimeFormat('vi-VN', { timeZone: 'Asia/Ho_Chi_Minh' });
const statusBadge = (status?: string) => {
    if (status === 'Completed' || status === 'Thành công') return <Tag color="success">HOÀN THÀNH</Tag>;
    if (status === 'Pending' || status === 'Chờ duyệt') return <Tag color="warning">CHỜ DUYỆT</Tag>;
    if (status === 'Unpaid' || status === 'Chờ thanh toán') return <Tag>CHỜ THANH TOÁN</Tag>;
    return <Tag color="error">ĐÃ HỦY</Tag>;
};

export default function AdminOrders() {
    const [page, setPage] = useState(1);
    const [limit, setLimit] = useState(20);
    const [status, setStatus] = useState('');
    const [platform, setPlatform] = useState('');
    const [orderId, setOrderId] = useState('');
    const [input, setInput] = useState('');
    const [buyer, setBuyer] = useState<Member>();
    const [expanded, setExpanded] = useState(false);
    const [buyerModal, setBuyerModal] = useState(false);
    const [selected, setSelected] = useState<Order>();
    const [action, setAction] = useState<Action>();
    const [actionValue, setActionValue] = useState('');
    const [report, setReport] = useState<File>();
    const [busy, setBusy] = useState(false);
    const [actionError, setActionError] = useState('');
    const [notice, holder] = message.useMessage();

    const query = new URLSearchParams({ page: String(page), limit: String(limit) });
    if (status) query.set('status', status);
    if (platform) query.set('type', platform);
    if (orderId) query.set('order_id', orderId);
    if (buyer) query.set('userId', String(buyer.id));
    const orders = useApi<PageData<Order>>(`/order?${query}`);
    const rows = orders.data?.data ?? [];

    function openAction(next: Action) {
        setActionValue('');
        setReport(undefined);
        setActionError('');
        setAction(next);
    }

    async function submitAction() {
        if (busy || !action || (action === 'upload' ? !report : !actionValue.trim())) return;
        setBusy(true);
        setActionError('');
        try {
            if (action === 'upload' && report) {
                const data = readShopeeOrders(await report.text());
                if (!data.length) throw new Error('Không tìm thấy đơn hàng hợp lệ trong tệp.');
                await sessionApi('/order/import', 'POST', { data });
                void notice.success('Đã gửi yêu cầu xử lý đơn hàng.');
            } else if (action === 'tiktok') {
                await sessionApi('/order/manual-sync', 'POST', { data: { order_id: actionValue.trim() } });
                void notice.success('Đồng bộ thành công.');
            } else {
                const { queued } = await sessionApi<{ queued: number }>('/order/lazada/sync', 'POST', {
                    month: actionValue,
                });
                void notice.success(
                    queued > 0
                        ? `Đã đưa ${queued} đơn Lazada vào hàng đợi đồng bộ.`
                        : 'Tháng đã chọn không có đơn Lazada đủ dữ liệu để đồng bộ.',
                );
            }
            setAction(undefined);
            orders.reload();
        } catch (error) {
            setActionError(errorText(error));
        } finally {
            setBusy(false);
        }
    }

    const columns: TableColumnsType<Order> = [
        {
            title: 'Mã đơn',
            key: 'order_id',
            width: 130,
            render: (_, row) => {
                const brand = platforms[(row.type ?? 0) - 1];
                return (
                    <span className="flex items-center gap-2 text-xs font-bold">
                        {brand && (
                            <img
                                src={`/icon/${brand.icon}.webp`}
                                alt={brand.label}
                                className="size-4 shrink-0 object-contain"
                            />
                        )}
                        #{row.order_id}
                    </span>
                );
            },
        },
        {
            title: 'Người mua',
            key: 'buyer',
            width: 180,
            render: (_, row) =>
                row.user_id ? (
                    <div className="max-w-36">
                        <p className="truncate text-xs font-bold">{row.user_name || 'N/A'}</p>
                        <p className="truncate text-[11px] text-slate-500">{row.user_email}</p>
                    </div>
                ) : (
                    <span className="text-xs text-slate-400 italic">Không rõ</span>
                ),
        },
        {
            title: 'Sản phẩm',
            key: 'product',
            width: 220,
            render: (_, row) => (
                <p className="max-w-52 truncate text-[13px] font-semibold" title={row.product_name}>
                    {row.product_name || 'Sản phẩm từ Shopee'}
                </p>
            ),
        },
        {
            title: 'Ngày',
            key: 'time',
            width: 110,
            render: (_, row) => {
                const date = new Date(row.order_time ?? '');
                return (
                    <span className="text-xs text-slate-500">
                        {Number.isNaN(date.valueOf()) ? '—' : shortDate.format(date)}
                    </span>
                );
            },
        },
        {
            title: 'Hoa hồng Sàn',
            key: 'actual',
            width: 140,
            align: 'right',
            render: (_, row) => <strong>{number.format(row.actual_commission ?? 0)}đ</strong>,
        },
        {
            title: 'Hoa hồng User',
            key: 'customer',
            width: 140,
            align: 'right',
            render: (_, row) => (
                <strong className="text-emerald-600">{number.format(row.user_commission ?? 0)}đ</strong>
            ),
        },
        {
            title: 'Trạng thái',
            key: 'status',
            width: 135,
            align: 'center',
            render: (_, row) => statusBadge(row.order_status),
        },
        {
            title: '',
            key: 'details',
            width: 50,
            render: (_, row) => (
                <Button
                    type="text"
                    icon={<RightOutlined />}
                    aria-label={`Xem chi tiết đơn ${row.order_id}`}
                    onClick={(event) => {
                        event.stopPropagation();
                        setSelected(row);
                    }}
                />
            ),
        },
    ];

    return (
        <div className="flex min-w-0 flex-col gap-6 pb-12">
            {holder}
            <header className="flex flex-wrap items-center justify-between gap-4">
                <div>
                    <h1 className="text-lg font-bold tracking-tight">Quản lý Đơn hàng</h1>
                    <p className="mt-1 text-[13px] text-slate-500">
                        Theo dõi, đối soát và upload dữ liệu đơn hàng từ mạng Affiliate.
                    </p>
                </div>
                <div className="flex flex-wrap gap-3">
                    <Button icon={<SyncOutlined />} onClick={() => openAction('tiktok')}>
                        Đồng bộ ID
                    </Button>
                    <Button icon={<SyncOutlined />} onClick={() => openAction('lazada')}>
                        Đồng bộ đơn Lazada
                    </Button>
                    <Button type="primary" icon={<UploadOutlined />} onClick={() => openAction('upload')}>
                        Upload CSV
                    </Button>
                </div>
            </header>

            <div className="grid min-w-0 grid-cols-2 gap-4">
                <Card variant="borderless" size="small" className="shadow-sm">
                    {orders.loading ? (
                        <Skeleton.Button active block />
                    ) : (
                        <Statistic title="Tổng đơn hàng" value={rows.length} />
                    )}
                </Card>
                <Card variant="borderless" size="small" className="shadow-sm">
                    {orders.loading ? (
                        <Skeleton.Button active block />
                    ) : (
                        <Statistic
                            title="Chờ duyệt"
                            value={
                                rows.filter((row) => row.order_status === 'Pending' || row.order_status === 'Chờ duyệt')
                                    .length
                            }
                            valueStyle={{ color: '#f59e0b' }}
                        />
                    )}
                </Card>
            </div>

            <Card variant="borderless" className="min-w-0 rounded-2xl! shadow-sm" classNames={{ body: 'p-0!' }}>
                <div className="border-b border-slate-100 p-4 dark:border-slate-800">
                    <div className="flex flex-wrap justify-between gap-3">
                        <div className="flex min-w-0 flex-wrap gap-3">
                            <Select
                                aria-label="Trạng thái đơn hàng"
                                className="w-44 max-w-full"
                                value={status}
                                options={statuses}
                                onChange={(value) => {
                                    setStatus(value);
                                    setPage(1);
                                }}
                            />
                            <Select
                                aria-label="Nền tảng"
                                className="w-40 max-w-full"
                                value={platform}
                                options={[
                                    { label: 'Tất cả nền tảng', value: '' },
                                    ...platforms.map(({ label }, index) => ({ label, value: String(index + 1) })),
                                ]}
                                onChange={(value) => {
                                    setPlatform(value);
                                    setPage(1);
                                }}
                            />
                            <Select
                                aria-label="Số đơn mỗi trang"
                                className="w-28"
                                value={limit}
                                options={[20, 50, 100].map((value) => ({ value, label: `${value} / trang` }))}
                                onChange={(value) => {
                                    setLimit(value);
                                    setPage(1);
                                }}
                            />
                            <Button
                                icon={<FilterOutlined />}
                                aria-expanded={expanded}
                                aria-controls="admin-order-filters"
                                onClick={() => setExpanded((open) => !open)}
                            >
                                {expanded ? 'Thu gọn' : 'Mở rộng'}
                            </Button>
                            {(status || platform || buyer || orderId) && (
                                <Button
                                    type="text"
                                    danger
                                    icon={<DeleteOutlined />}
                                    onClick={() => {
                                        setStatus('');
                                        setPlatform('');
                                        setBuyer(undefined);
                                        setOrderId('');
                                        setInput('');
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
                            loading={orders.loading}
                            onClick={orders.reload}
                        >
                            Làm mới
                        </Button>
                    </div>
                    <div
                        id="admin-order-filters"
                        inert={!expanded}
                        className={`grid transition-[grid-template-rows,opacity] duration-200 ease-out motion-reduce:transition-none ${expanded ? 'grid-rows-[1fr] opacity-100' : 'grid-rows-[0fr] opacity-0'}`}
                    >
                        <div className="min-w-0 overflow-hidden">
                            <div className="mt-3 flex flex-wrap items-center gap-3 border-t border-dashed border-slate-200 pt-3">
                                <label
                                    htmlFor="admin-order-id"
                                    className="text-xs font-semibold text-slate-500 uppercase"
                                >
                                    Tìm theo Order ID
                                </label>
                                <Input.Search
                                    id="admin-order-id"
                                    className="w-52! max-w-full"
                                    placeholder="Nhập mã đơn hàng..."
                                    value={input}
                                    allowClear
                                    enterButton
                                    onChange={(event) => setInput(event.target.value)}
                                    onSearch={(value) => {
                                        setOrderId(value.trim());
                                        setPage(1);
                                    }}
                                />
                                <span className="text-xs font-semibold text-slate-500 uppercase">
                                    Tìm theo người dùng
                                </span>
                                <Space.Compact className="max-w-full">
                                    <Button
                                        icon={<UserOutlined />}
                                        type={buyer ? 'primary' : 'default'}
                                        ghost={Boolean(buyer)}
                                        className="min-w-0"
                                        onClick={() => setBuyerModal(true)}
                                    >
                                        <span className="max-w-40 truncate">
                                            {buyer?.name || buyer?.email || 'Tìm thành viên...'}
                                        </span>
                                    </Button>
                                    {buyer && (
                                        <Button
                                            type="primary"
                                            ghost
                                            icon={<CloseOutlined />}
                                            className="hover:text-rose-500!"
                                            aria-label="Xóa lựa chọn người dùng"
                                            onClick={() => {
                                                setBuyer(undefined);
                                                setPage(1);
                                            }}
                                        />
                                    )}
                                </Space.Compact>
                            </div>
                        </div>
                    </div>
                </div>
                {orders.error && <Alert type="error" showIcon title={orders.error} />}
                <Table
                    rowKey="id"
                    columns={columns}
                    dataSource={rows}
                    loading={orders.loading}
                    pagination={false}
                    scroll={{ x: 'max-content' }}
                    onRow={(row) => ({ onClick: () => setSelected(row), className: 'cursor-pointer' })}
                />
                <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 px-4 py-3">
                    <span className="text-xs text-slate-500">Tổng {rows.length} đơn</span>
                    <Pagination
                        current={page}
                        pageSize={limit}
                        total={orders.data?.total ?? 0}
                        showSizeChanger={false}
                        hideOnSinglePage
                        showLessItems
                        onChange={setPage}
                    />
                </div>
            </Card>

            <Modal
                open={Boolean(action)}
                title={
                    action === 'upload'
                        ? 'Nhập báo cáo đơn hàng Shopee'
                        : action === 'lazada'
                          ? 'Đồng bộ đơn Lazada'
                          : 'Đồng bộ Đơn hàng thủ công'
                }
                okText={action === 'upload' ? 'Upload' : 'Đồng bộ'}
                cancelText="Hủy"
                confirmLoading={busy}
                onCancel={() => {
                    if (!busy) setAction(undefined);
                }}
                okButtonProps={{ disabled: action === 'upload' ? !report : !actionValue.trim() }}
                onOk={() => void submitAction()}
                destroyOnHidden
            >
                <div className="flex flex-col gap-3 py-3">
                    {actionError && <Alert type="error" showIcon title={actionError} />}
                    {action === 'tiktok' && (
                        <>
                            <p className="text-sm text-slate-500">Nhập mã đơn hàng (Order ID) để đồng bộ dữ liệu.</p>
                            <p className="text-xs font-bold text-red-600">*Chỉ dành cho đơn TikTok Shop</p>
                            <Input
                                value={actionValue}
                                allowClear
                                placeholder="Nhập mã đơn TikTok Shop"
                                onChange={(event) => setActionValue(event.target.value)}
                                onPressEnter={() => void submitAction()}
                            />
                        </>
                    )}
                    {action === 'lazada' && (
                        <>
                            <label htmlFor="lazada-month" className="block">
                                Tháng đồng bộ
                            </label>
                            <DatePicker
                                id="lazada-month"
                                picker="month"
                                format="MM/YYYY"
                                className="w-full"
                                placeholder="Chọn tháng"
                                onChange={(_, formatted) =>
                                    setActionValue(
                                        typeof formatted === 'string' && formatted
                                            ? formatted.split('/').reverse().join('-')
                                            : '',
                                    )
                                }
                            />
                        </>
                    )}
                    {action === 'upload' && (
                        <Upload.Dragger
                            accept={{ format: '.csv', filter: 'native' }}
                            maxCount={1}
                            fileList={report ? [{ uid: report.name, name: report.name }] : []}
                            beforeUpload={(file) => {
                                if (!file.name.toLowerCase().endsWith('.csv')) {
                                    setReport(undefined);
                                    setActionError('Chỉ chấp nhận tệp CSV (.csv).');
                                    return Upload.LIST_IGNORE;
                                }
                                setActionError('');
                                setReport(file);
                                return false;
                            }}
                            onRemove={() => {
                                setReport(undefined);
                                setActionError('');
                            }}
                        >
                            <p className="text-xl text-[#ee4d2d]">
                                <UploadOutlined />
                            </p>
                            <p className="font-semibold">Nhấn để chọn hoặc kéo thả tệp báo cáo Shopee</p>
                            <p className="text-xs text-slate-500">Chỉ hỗ trợ tệp CSV (.csv)</p>
                        </Upload.Dragger>
                    )}
                </div>
            </Modal>

            <Modal
                title="Tìm kiếm thành viên"
                open={buyerModal}
                footer={null}
                onCancel={() => setBuyerModal(false)}
                destroyOnHidden
            >
                <MemberPicker
                    onSelect={(user) => {
                        setBuyer(user);
                        setPage(1);
                        setBuyerModal(false);
                    }}
                />
            </Modal>
            <OrderDetails order={selected} onClose={() => setSelected(undefined)} />
        </div>
    );
}

function OrderDetails({ order, onClose }: { order?: Order; onClose: () => void }) {
    return (
        <Drawer
            open={Boolean(order)}
            onClose={onClose}
            placement="right"
            size={450}
            closable={false}
            extra={
                <Button type="text" icon={<CloseOutlined />} aria-label="Đóng chi tiết đơn hàng" onClick={onClose} />
            }
            styles={{ section: { maxWidth: '100vw' } }}
            title={
                order && (
                    <div className="flex flex-col gap-1">
                        <div>{statusBadge(order.order_status)}</div>
                        <h2 className="text-base font-bold wrap-anywhere text-slate-800 dark:text-slate-100">
                            Chi tiết đơn hàng #{order.order_id}
                        </h2>
                        <p className="text-xs font-normal text-slate-500">
                            Cửa hàng: {order.shop_name || 'Shopee Store'}
                        </p>
                    </div>
                )
            }
        >
            {order && (
                <div className="flex flex-col gap-6">
                    <Card size="small" variant="borderless" className="bg-slate-50! dark:bg-slate-900/50!">
                        <h3 className="mb-2 text-[10px] font-bold tracking-wider text-slate-500 uppercase">
                            Thông tin người mua
                        </h3>
                        <div className="flex flex-wrap items-center justify-between gap-3">
                            {order.user_id ? (
                                <div className="min-w-0">
                                    <h4 className="text-sm font-bold text-slate-800 dark:text-slate-200">
                                        {order.user_name || 'Người dùng Saffi'}
                                    </h4>
                                    <p className="mt-0.5 text-[11px] font-medium wrap-anywhere text-slate-500 select-all">
                                        {order.user_email}
                                    </p>
                                </div>
                            ) : (
                                <span className="text-xs text-slate-400 italic">
                                    Không tìm thấy thông tin người dùng
                                </span>
                            )}
                            {order.user_rank && (
                                <Tag>
                                    Hạng:{' '}
                                    {order.user_rank === 'obsidian'
                                        ? 'TINH HOA'
                                        : order.user_rank === 'gold'
                                          ? 'VÀNG'
                                          : 'BẠC'}{' '}
                                    ({order.commission_rate ?? 0}%)
                                </Tag>
                            )}
                        </div>
                    </Card>
                    <section>
                        <h3 className="mb-2 text-[10px] font-bold tracking-wider text-slate-500 uppercase">
                            Thông tin sản phẩm
                        </h3>
                        <Card size="small" variant="borderless" className="bg-slate-50! dark:bg-slate-900/50!">
                            <p className="text-sm leading-relaxed font-semibold wrap-anywhere text-slate-700 dark:text-slate-200">
                                {order.product_name || 'Sản phẩm từ Shopee'}
                            </p>
                        </Card>
                    </section>
                    <section>
                        <h3 className="mb-2 text-[10px] font-bold tracking-wider text-slate-500 uppercase">
                            Chi tiết hoa hồng &amp; doanh số
                        </h3>
                        <dl className="flex flex-col gap-2 rounded-xl border border-slate-100 bg-slate-50 p-4 dark:border-slate-800 dark:bg-slate-900/50">
                            <div className="flex items-center justify-between gap-2 text-[13px]">
                                <dt className="font-medium text-slate-500">Giá trị</dt>
                                <dd className="font-bold text-slate-700 dark:text-slate-200">
                                    {number.format(order.purchase_value ?? 0)} đ
                                </dd>
                            </div>
                            <div className="flex items-center justify-between gap-2 text-[13px]">
                                <dt className="font-medium text-slate-500">Hoa hồng (Sàn)</dt>
                                <dd className="font-bold text-slate-700 dark:text-slate-200">
                                    {number.format(order.actual_commission ?? 0)} đ
                                </dd>
                            </div>
                            <div className="mt-1 flex items-center justify-between gap-2 border-t border-slate-200 pt-3 dark:border-slate-800">
                                <dt className="text-[11px] font-bold tracking-wide text-slate-500 uppercase">
                                    Hoa hồng (User)
                                </dt>
                                <dd className="text-sm font-black text-emerald-600 dark:text-emerald-400">
                                    +{number.format(order.user_commission ?? 0)} đ
                                </dd>
                            </div>
                        </dl>
                    </section>
                    <Descriptions
                        className="border-t border-slate-200 pt-4 dark:border-slate-800"
                        column={1}
                        size="small"
                        items={[
                            {
                                key: 'sub_id',
                                label: 'Sub ID',
                                children: <span className="font-medium wrap-anywhere select-all">{order.sub_id}</span>,
                            },
                            {
                                key: 'click',
                                label: 'Giờ click',
                                children: order.click_time ? dateText(order.click_time) : 'N/A',
                            },
                            {
                                key: 'order',
                                label: 'Giờ đặt',
                                children: order.order_time ? dateText(order.order_time) : 'N/A',
                            },
                            {
                                key: 'updated',
                                label: 'Cập nhật lúc',
                                children: order.updated_at ? dateText(order.updated_at) : 'N/A',
                            },
                        ]}
                    />
                </div>
            )}
        </Drawer>
    );
}
