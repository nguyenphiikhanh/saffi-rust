import {
    CloseOutlined,
    CopyOutlined,
    DeleteOutlined,
    FilterOutlined,
    ReloadOutlined,
    RightOutlined,
    UserOutlined,
} from '@ant-design/icons';
import {
    Alert,
    Button,
    Card,
    DatePicker,
    Drawer,
    Input,
    Modal,
    Pagination,
    Select,
    Space,
    Table,
    Tag,
    message,
} from 'antd';
import type { TableColumnsType } from 'antd';
import { useState, type ComponentProps } from 'react';
import { dateText, type PageData } from '../lib/sessionApi';
import useApi from '../lib/useApi';
import { MemberAvatar } from './AdminMemberDisplay';
import MemberPicker, { type Member } from './AdminMemberPicker';

type LinkRecord = {
    id: number;
    user_id: number;
    user?: Member | null;
    type: number;
    created_at?: string | null;
    affiliate_link?: string | null;
    sub_id?: string | null;
    product_info?: { productName?: string; title?: string; name?: string } | null;
};

type DateRange = ComponentProps<typeof DatePicker.RangePicker>['value'];
const platforms = [
    { value: 1, label: 'Shopee', color: 'orange' },
    { value: 2, label: 'TikTok', color: 'default' },
    { value: 3, label: 'Lazada', color: 'blue' },
    { value: 4, label: 'ShopeeFood', color: 'red' },
];
const platformInfo = (value: number) =>
    platforms.find((platform) => platform.value === value) ?? { label: 'Khác', color: 'purple' };
const date = new Intl.DateTimeFormat('vi-VN', { timeZone: 'Asia/Ho_Chi_Minh' });
const time = new Intl.DateTimeFormat('vi-VN', { timeZone: 'Asia/Ho_Chi_Minh', timeStyle: 'medium' });
const truncate = (value: string, max: number) => (value.length > max ? `${value.slice(0, max)}...` : value);

export default function AdminLinkHistory() {
    const [page, setPage] = useState(1);
    const [limit, setLimit] = useState(20);
    const [range, setRange] = useState<DateRange>(null);
    const [platform, setPlatform] = useState(0);
    const [member, setMember] = useState<Member>();
    const [picker, setPicker] = useState(false);
    const [subId, setSubId] = useState('');
    const [input, setInput] = useState('');
    const [expanded, setExpanded] = useState(false);
    const [selected, setSelected] = useState<LinkRecord>();
    const [drawerOpen, setDrawerOpen] = useState(false);
    const [notice, holder] = message.useMessage();

    const query = new URLSearchParams({ page: String(page), limit: String(limit) });
    if (range?.[0] && range[1]) {
        query.set('startDate', range[0].format('YYYY-MM-DD'));
        query.set('endDate', range[1].format('YYYY-MM-DD'));
    }
    if (member) query.set('userId', String(member.id));
    if (subId) query.set('subId', subId);
    if (platform) query.set('type', String(platform));
    const links = useApi<PageData<LinkRecord>>(`/admin/link-history?${query}`);
    const total = links.data?.total ?? 0;
    const totalPages = Math.max(1, Math.ceil(total / limit));
    const selectedPlatform = selected && platformInfo(selected.type);
    const json = JSON.stringify(selected?.product_info ?? {}, null, 2);

    function showDetails(record: LinkRecord) {
        setSelected(record);
        setDrawerOpen(true);
    }

    async function copy(text: string) {
        try {
            await navigator.clipboard.writeText(text);
            void notice.success('Đã sao chép.');
        } catch {
            void notice.error('Không thể sao chép.');
        }
    }

    const columns: TableColumnsType<LinkRecord> = [
        {
            title: 'Thời Gian',
            key: 'time',
            width: 150,
            render: (_, record) => {
                const saved = record.created_at ? new Date(record.created_at) : null;
                if (!saved || Number.isNaN(saved.valueOf())) return '—';
                return (
                    <div>
                        <div className="text-xs font-bold text-slate-700 dark:text-slate-300">{date.format(saved)}</div>
                        <div className="text-[10px] font-medium text-slate-400">{time.format(saved)}</div>
                    </div>
                );
            },
        },
        {
            title: 'Tạo Bởi',
            key: 'user',
            width: 220,
            render: (_, record) => (
                <div className="flex items-center gap-3">
                    <MemberAvatar user={record.user ?? {}} size={32} />
                    <div className="flex min-w-0 flex-col">
                        <span className="max-w-35 truncate text-xs font-bold text-slate-800 dark:text-slate-200">
                            {record.user?.name || 'Ẩn danh'}
                        </span>
                        <span className="mt-0.5 max-w-35 truncate text-[11px] font-medium text-slate-500">
                            {record.user?.email || record.user_id}
                        </span>
                    </div>
                </div>
            ),
        },
        {
            title: 'Nền Tảng',
            key: 'platform',
            align: 'center',
            width: 120,
            render: (_, record) => {
                const brand = platformInfo(record.type);
                return (
                    <Tag className="m-0!" color={brand.color}>
                        {brand.label}
                    </Tag>
                );
            },
        },
        {
            title: 'Affiliate Link',
            key: 'link',
            width: 220,
            render: (_, record) =>
                record.affiliate_link ? (
                    <span title={record.affiliate_link} className="text-[13px] text-slate-700 dark:text-slate-300">
                        {truncate(record.affiliate_link, 30)}
                    </span>
                ) : (
                    <span className="text-slate-400 italic">Không có</span>
                ),
        },
        {
            title: 'Sản Phẩm',
            key: 'product',
            width: 300,
            render: (_, record) => {
                const product = record.product_info;
                const name = product?.productName || product?.title || product?.name;
                const preview = product
                    ? `{ "productName": ${JSON.stringify(truncate(typeof name === 'string' ? name : 'Unknown Product', 50))} }`
                    : '{}';
                return (
                    <div className="max-w-70 truncate rounded-md border border-slate-200 bg-slate-50 px-2 py-1.5 font-mono text-[11px] text-emerald-600 dark:border-slate-800 dark:bg-[#0D1117] dark:text-emerald-400">
                        {preview}
                    </div>
                );
            },
        },
        {
            title: '',
            key: 'details',
            align: 'center',
            width: 50,
            render: (_, record) => (
                <Button
                    type="text"
                    size="small"
                    icon={<RightOutlined />}
                    className="text-slate-400!"
                    aria-label="Xem thông tin sản phẩm"
                    onClick={(event) => {
                        event.stopPropagation();
                        showDetails(record);
                    }}
                />
            ),
        },
    ];

    return (
        <div className="flex min-w-0 flex-col gap-6 pb-12">
            {holder}
            <header>
                <h1 className="text-lg font-bold tracking-tight text-slate-800 dark:text-slate-100">
                    Lịch sử chuyển đổi Link
                </h1>
                <p className="mt-1 text-[13px] text-slate-500 dark:text-slate-400">
                    Lưu vết và đối soát lịch sử tạo link affiliate của người dùng.
                </p>
            </header>
            <Card variant="borderless" className="min-w-0 rounded-2xl! shadow-sm" classNames={{ body: 'p-0!' }}>
                <div className="border-b border-slate-100 p-4 dark:border-slate-800">
                    <div className="flex flex-wrap items-center justify-between gap-3">
                        <div className="flex min-w-0 flex-wrap items-center gap-3">
                            <Space.Compact className="max-w-full">
                                <Button
                                    icon={<UserOutlined />}
                                    type={member ? 'primary' : 'default'}
                                    ghost={Boolean(member)}
                                    className="min-w-0 text-xs font-medium"
                                    onClick={() => setPicker(true)}
                                >
                                    <span className="max-w-40 truncate">
                                        {member?.name || member?.email || 'Tìm theo người dùng'}
                                    </span>
                                </Button>
                                {member && (
                                    <Button
                                        type="primary"
                                        ghost
                                        icon={<CloseOutlined />}
                                        aria-label="Xóa lựa chọn người dùng"
                                        onClick={() => {
                                            setMember(undefined);
                                            setPage(1);
                                        }}
                                    />
                                )}
                            </Space.Compact>
                            <Select
                                aria-label="Số liên kết mỗi trang"
                                className="w-30"
                                value={limit}
                                options={[10, 20, 50, 100].map((value) => ({ value, label: `${value} / trang` }))}
                                onChange={(value) => {
                                    setLimit(value);
                                    setPage(1);
                                }}
                            />
                            <Input.Search
                                aria-label="Tìm theo SubID"
                                placeholder="Tìm theo SubID..."
                                enterButton
                                allowClear
                                className="w-[250px]! max-w-full"
                                value={input}
                                onChange={(event) => setInput(event.target.value)}
                                onSearch={(value) => {
                                    setSubId(value.trim());
                                    setPage(1);
                                }}
                            />
                            <Button
                                icon={<FilterOutlined />}
                                aria-expanded={expanded}
                                aria-controls="link-history-filters"
                                onClick={() => setExpanded((open) => !open)}
                            >
                                {expanded ? 'Thu gọn' : 'Mở rộng'}
                            </Button>
                            {(range || member || subId || platform > 0) && (
                                <Button
                                    type="text"
                                    danger
                                    icon={<DeleteOutlined />}
                                    onClick={() => {
                                        setRange(null);
                                        setMember(undefined);
                                        setSubId('');
                                        setInput('');
                                        setPlatform(0);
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
                            loading={links.loading}
                            icon={<ReloadOutlined />}
                            onClick={links.reload}
                        >
                            Làm mới
                        </Button>
                    </div>
                    <div
                        id="link-history-filters"
                        inert={!expanded}
                        className={`grid transition-[grid-template-rows,opacity] duration-200 ease-out motion-reduce:transition-none ${expanded ? 'grid-rows-[1fr] opacity-100' : 'grid-rows-[0fr] opacity-0'}`}
                    >
                        <div className="min-w-0 overflow-hidden">
                            <div className="mt-3 flex flex-wrap items-center gap-3 border-t border-dashed border-slate-200 pt-3 dark:border-slate-800">
                                <span className="text-xs font-semibold text-slate-500 uppercase">Nền tảng:</span>
                                <Select
                                    aria-label="Nền tảng"
                                    size="small"
                                    className="w-[140px]"
                                    value={platform}
                                    options={[{ value: 0, label: 'Tất cả' }, ...platforms]}
                                    onChange={(value) => {
                                        setPlatform(value);
                                        setPage(1);
                                    }}
                                />
                                <span className="mx-2 hidden h-4 w-px bg-slate-200 sm:block dark:bg-slate-700" />
                                <span className="text-xs font-semibold text-slate-500 uppercase">Lọc theo ngày:</span>
                                <DatePicker.RangePicker
                                    size="small"
                                    className="w-[250px] max-w-full"
                                    format="DD/MM/YYYY"
                                    placeholder={['Từ ngày', 'Đến ngày']}
                                    value={range}
                                    onChange={(value) => {
                                        setRange(value);
                                        setPage(1);
                                    }}
                                />
                            </div>
                        </div>
                    </div>
                </div>
                {links.error && <Alert type="error" showIcon title={links.error} className="m-4" />}
                <Table
                    rowKey="id"
                    columns={columns}
                    dataSource={links.data?.data ?? []}
                    loading={links.loading}
                    pagination={false}
                    scroll={{ x: 'max-content' }}
                    onRow={(record) => ({ className: 'cursor-pointer', onClick: () => showDetails(record) })}
                />
                <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 px-4 py-3 dark:border-slate-800">
                    <span className="text-xs font-medium text-slate-500">
                        {links.data ? `Trang ${page} / ${totalPages}` : `Trang ${page}`}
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
                size={450}
                styles={{ section: { maxWidth: '100vw' } }}
                closable={false}
                open={drawerOpen}
                onClose={() => setDrawerOpen(false)}
                afterOpenChange={(visible) => {
                    if (!visible) setSelected(undefined);
                }}
                extra={
                    <Button
                        type="text"
                        icon={<CloseOutlined />}
                        aria-label="Đóng thông tin sản phẩm"
                        onClick={() => setDrawerOpen(false)}
                    />
                }
                title={
                    selected &&
                    selectedPlatform && (
                        <div>
                            <Tag color={selectedPlatform.color} className="mb-2">
                                {selectedPlatform.label} Link
                            </Tag>
                            <h2 className="text-base font-bold text-slate-800 dark:text-slate-100">
                                Thông tin sản phẩm
                            </h2>
                            <p className="mt-1 text-xs font-medium text-slate-500">
                                Lưu lúc: {dateText(selected.created_at)}
                            </p>
                        </div>
                    )
                }
            >
                {selected && (
                    <div className="flex flex-col gap-4">
                        {selected.sub_id && (
                            <section className="flex flex-col gap-2 rounded-xl border border-slate-200 bg-slate-50 p-4 dark:border-slate-700 dark:bg-[#0D1117]">
                                <div className="flex items-center justify-between gap-2">
                                    <h3 className="text-xs font-bold tracking-widest text-slate-500 uppercase">
                                        Sub ID
                                    </h3>
                                    <Button
                                        type="text"
                                        size="small"
                                        icon={<CopyOutlined />}
                                        aria-label="Sao chép Sub ID"
                                        className="font-semibold text-slate-500!"
                                        onClick={() => void copy(selected.sub_id ?? '')}
                                    >
                                        Copy
                                    </Button>
                                </div>
                                <div className="rounded-lg border border-slate-100 bg-white p-2.5 font-mono text-[13px] wrap-anywhere text-slate-800 dark:border-slate-800 dark:bg-[#161B22] dark:text-slate-200">
                                    {selected.sub_id}
                                </div>
                            </section>
                        )}
                        <section className="overflow-hidden rounded-xl border border-slate-700 bg-[#0D1117]">
                            <div className="flex items-center justify-between gap-2 border-b border-slate-700 bg-[#161B22] px-4 py-2">
                                <h3 className="text-xs font-bold tracking-widest text-slate-400 uppercase">
                                    JSON Response
                                </h3>
                                <Button
                                    type="text"
                                    size="small"
                                    icon={<CopyOutlined />}
                                    aria-label="Sao chép JSON"
                                    className="font-semibold text-slate-400! hover:text-white!"
                                    onClick={() => void copy(json)}
                                >
                                    Copy
                                </Button>
                            </div>
                            <pre className="overflow-x-auto p-4 font-mono text-[13px] leading-relaxed text-emerald-400">
                                {json}
                            </pre>
                        </section>
                    </div>
                )}
            </Drawer>
            <Modal
                title="Tìm kiếm thành viên"
                open={picker}
                footer={null}
                destroyOnHidden
                onCancel={() => setPicker(false)}
            >
                <MemberPicker
                    onSelect={(user) => {
                        setMember(user);
                        setPage(1);
                        setPicker(false);
                    }}
                />
            </Modal>
        </div>
    );
}
