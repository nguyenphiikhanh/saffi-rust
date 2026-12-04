import {
    CalendarOutlined,
    CheckCircleOutlined,
    CopyOutlined,
    DollarOutlined,
    FileTextOutlined,
    GiftOutlined,
    ReloadOutlined,
    ShareAltOutlined,
    ShoppingCartOutlined,
    ThunderboltOutlined,
    UsergroupAddOutlined,
} from '@ant-design/icons';
import { Head } from '@inertiajs/react';
import { Alert, Avatar, Button, Empty, Pagination, Spin, Table, Tag, message } from 'antd';
import type { TableColumnsType } from 'antd';
import { useEffect, useRef, useState } from 'react';
import PublicLayout from '../layouts/PublicLayout';
import type { PageData } from '../lib/sessionApi';
import useApi from '../lib/useApi';

type Summary = { commission_rate: number; valid_days: number };
type ReferralRow = {
    id: number;
    name: string;
    email: string | null;
    image?: string;
    registered_at: string;
    is_active: boolean;
    days_remaining: number;
    completed_orders_count: number;
};
type Props = { summary: Summary; referrals: PageData<ReferralRow>; referralLink: string };

function formatDate(value: string) {
    return value ? value.slice(0, 10).split('-').reverse().join('/') : '—';
}

function ReferralMember({ row }: { row: ReferralRow }) {
    const address = row.email ?? '';
    const at = address.lastIndexOf('@');
    const email = at > 0 ? `${address.slice(0, Math.min(3, at))}***${address.slice(at)}` : '***';
    return (
        <div className="flex min-w-0 items-center gap-2.5">
            <Avatar src={row.image} size={36} className="shrink-0 bg-orange-500 font-bold uppercase">
                {row.name?.charAt(0) || 'U'}
            </Avatar>
            <div className="min-w-0">
                <p className="truncate text-xs font-bold text-slate-800 sm:text-sm dark:text-slate-100">
                    {row.name || 'Người dùng'}
                </p>
                <p className="truncate text-[11px] text-slate-400">{email}</p>
            </div>
        </div>
    );
}

function ReferralStatus({ row }: { row: ReferralRow }) {
    return (
        <Tag
            color={row.is_active ? 'success' : 'default'}
            className="m-0! shrink-0 rounded-full! px-2! text-[10px]! font-semibold"
        >
            {row.is_active ? `Còn ${row.days_remaining} ngày` : 'Hết hạn'}
        </Tag>
    );
}

const steps = [
    {
        icon: <ShareAltOutlined />,
        color: 'bg-orange-100 text-orange-600',
        title: 'Gửi link giới thiệu',
        detail: 'Sao chép liên kết giới thiệu độc quyền của bạn và chia sẻ cho bạn bè.',
    },
    {
        icon: <UsergroupAddOutlined />,
        color: 'bg-sky-100 text-sky-600',
        title: 'Bạn bè đăng ký',
        detail: 'Người dùng mới truy cập link và đăng nhập tài khoản lần đầu.',
    },
    {
        icon: <GiftOutlined />,
        color: 'bg-rose-100 text-rose-600',
        title: 'Nhận thưởng tự động',
        detail: 'Thưởng S-Point cho đơn đầu và hoa hồng từ đơn hàng thành công.',
    },
];

export default function Referral({ summary, referrals: initialReferrals, referralLink }: Props) {
    const [notice, holder] = message.useMessage();
    const [requestedPage, setRequestedPage] = useState<number | null>(null);
    const list = useApi<PageData<ReferralRow>>(requestedPage === null ? null : `/referral/list?page=${requestedPage}`);
    const referrals = list.data ?? initialReferrals;
    const loading = list.loading;
    const [copied, setCopied] = useState(false);
    const resetCopy = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
    const { commission_rate: rate, valid_days: days } = summary;
    useEffect(() => () => clearTimeout(resetCopy.current), []);

    async function copy() {
        try {
            await navigator.clipboard.writeText(referralLink);
            setCopied(true);
            clearTimeout(resetCopy.current);
            resetCopy.current = setTimeout(() => setCopied(false), 2500);
            void notice.success('Đã sao chép liên kết giới thiệu!');
        } catch {
            void notice.error('Không thể sao chép. Hãy chọn và sao chép thủ công.');
        }
    }

    function load(page: number) {
        if (requestedPage === page) list.reload();
        else setRequestedPage(page);
    }

    const rules = [
        {
            icon: <GiftOutlined />,
            title: '1. Thưởng Đơn Đầu Tiên',
            tag: '+5 S-Point Cả Hai',
            tone: 'amber',
            detail: 'Khi bạn bè hoàn thành đơn đầu tiên, cả người giới thiệu và người được giới thiệu đều nhận 5 S-Point.',
        },
        {
            icon: <DollarOutlined />,
            title: `2. Thưởng ${rate}% Hoa Hồng`,
            tag: `Liên Tục ${days} Ngày`,
            tone: 'emerald',
            detail: `Trong ${days} ngày từ khi bạn bè tạo tài khoản, bạn nhận ${rate}% hoa hồng thực nhận từ mỗi đơn hoàn thành của họ.`,
        },
        {
            icon: <CheckCircleOutlined />,
            title: '3. Quyền Lợi Người Được Giới Thiệu',
            tag: '100% Hoa Hồng',
            tone: 'sky',
            detail: 'Người được giới thiệu vẫn giữ đủ hoa hồng cá nhân từ đơn hàng của mình.',
        },
        {
            icon: <ThunderboltOutlined />,
            title: '4. Cộng Thưởng Tự Động',
            tag: 'Cộng Vào Số Dư Ví',
            tone: 'rose',
            detail: 'Hoa hồng giới thiệu được tự động cộng vào số dư ví khi đơn hàng hoàn tất.',
        },
    ];
    const themes: Record<string, string> = {
        amber: 'border-amber-200/60 from-amber-50/80 text-amber-600 dark:border-amber-900/40',
        emerald: 'border-emerald-200/60 from-emerald-50/80 text-emerald-600 dark:border-emerald-900/40',
        sky: 'border-sky-200/60 from-sky-50/80 text-sky-600 dark:border-sky-900/40',
        rose: 'border-rose-200/60 from-rose-50/80 text-rose-600 dark:border-rose-900/40',
    };
    const pagination = {
        current: referrals.current_page,
        pageSize: referrals.per_page,
        total: referrals.total,
        showSizeChanger: false,
        onChange: load,
    };
    const columns: TableColumnsType<ReferralRow> = [
        {
            title: 'STT',
            key: 'position',
            width: 62,
            render: (_, __, index) => (referrals.current_page - 1) * referrals.per_page + index + 1,
        },
        { title: 'Thành viên', key: 'member', render: (_, row) => <ReferralMember row={row} /> },
        {
            title: 'Ngày đăng ký',
            dataIndex: 'registered_at',
            render: (date: string) => (
                <span className="whitespace-nowrap">
                    <CalendarOutlined className="mr-2 text-slate-400" />
                    {formatDate(date)}
                </span>
            ),
        },
        { title: 'Thời hạn', key: 'expiry', render: (_, row) => <ReferralStatus row={row} /> },
        {
            title: 'Đơn hoàn thành',
            key: 'orders',
            align: 'right',
            render: (_, row) => (
                <span className="whitespace-nowrap font-bold text-orange-600">
                    <ShoppingCartOutlined className="mr-1" />
                    {row.completed_orders_count} đơn
                </span>
            ),
        },
    ];

    return (
        <PublicLayout>
            <Head title="Giới thiệu nhận thưởng | Saffi" />
            {holder}
            <div className="mx-auto min-w-0 max-w-6xl space-y-4 pb-12 sm:space-y-6">
                <section className="relative overflow-hidden rounded-2xl bg-linear-to-r from-orange-600 via-amber-500 to-rose-500 p-4 text-white shadow-lg shadow-orange-500/15 sm:rounded-3xl sm:p-8">
                    <div
                        aria-hidden="true"
                        className="pointer-events-none absolute -top-12 -right-12 size-64 rounded-full bg-white/10 blur-2xl"
                    />
                    <div
                        aria-hidden="true"
                        className="pointer-events-none absolute right-1/3 -bottom-16 size-48 rounded-full bg-amber-400/20 blur-xl"
                    />
                    <div className="relative grid min-w-0 items-center gap-5 sm:gap-6 lg:grid-cols-[minmax(0,7fr)_minmax(0,5fr)]">
                        <div className="space-y-2.5 sm:space-y-3.5">
                            <span className="inline-flex items-center gap-1.5 rounded-full border border-white/30 bg-white/20 px-3 py-1 text-[11px] font-black tracking-wider uppercase">
                                <GiftOutlined /> Chương Trình Giới Thiệu
                            </span>
                            <h1 className="text-lg leading-snug font-black tracking-tight text-white sm:text-3xl">
                                Giới Thiệu Ngay -{' '}
                                <span className="underline decoration-amber-300 decoration-wavy decoration-2">
                                    Nhận Quà Liền Tay
                                </span>
                            </h1>
                            <p className="text-xs leading-relaxed font-medium text-white/95 sm:text-sm">
                                Chia sẻ liên kết giới thiệu tới bạn bè để nhận ngay các phần thưởng độc quyền:
                            </p>
                            <div className="flex flex-wrap gap-2 pt-1 text-xs font-bold text-amber-200">
                                <span className="rounded-lg border border-white/20 bg-black/20 px-2.5 py-1">
                                    🎁 +5 S-Point cho đơn hàng đầu tiên
                                </span>
                                <span className="rounded-lg border border-white/20 bg-black/20 px-2.5 py-1">
                                    💰 {rate}% Hoa hồng trong {days} ngày
                                </span>
                            </div>
                        </div>
                        <div className="min-w-0 space-y-3 rounded-xl border border-white/25 bg-white/15 p-4 shadow-inner backdrop-blur-md sm:rounded-2xl sm:p-5">
                            <h2 className="text-[11px] font-bold tracking-wider text-amber-100 uppercase sm:text-xs">
                                Liên kết giới thiệu của bạn
                            </h2>
                            <div className="rounded-xl border border-white/20 bg-black/30 p-3 text-center font-mono text-xs leading-relaxed font-bold tracking-tight break-all text-amber-300 select-all sm:text-sm">
                                {referralLink}
                            </div>
                            <Button
                                block
                                size="large"
                                icon={<CopyOutlined />}
                                onClick={() => void copy()}
                                className="h-11! rounded-xl! border-0! bg-white! text-xs! font-black! text-orange-600! shadow-md hover:bg-amber-50! sm:text-sm!"
                            >
                                {copied ? 'Đã sao chép Link!' : 'Sao chép Link giới thiệu'}
                            </Button>
                        </div>
                    </div>
                </section>

                <section className="space-y-3 sm:space-y-4">
                    <h2 className="flex items-center gap-2 text-xs font-black tracking-wider uppercase sm:text-sm">
                        <span className="size-2 rounded-full bg-orange-500" aria-hidden="true" />
                        Quy Trình Giới Thiệu Đơn Giản
                    </h2>
                    <ol className="grid gap-3.5 sm:gap-5 md:grid-cols-3">
                        {steps.map(({ icon, color, title, detail }, index) => (
                            <li
                                key={title}
                                className="space-y-3 rounded-2xl border border-slate-200/80 bg-white p-4 shadow-xs sm:p-5 dark:border-slate-800 dark:bg-slate-900"
                            >
                                <div className="flex items-center justify-between">
                                    <span
                                        className={`flex size-10 items-center justify-center rounded-xl text-lg ${color}`}
                                    >
                                        {icon}
                                    </span>
                                    <span className="text-lg font-black text-slate-400">0{index + 1}</span>
                                </div>
                                <h3 className="text-sm font-black">{title}</h3>
                                <p className="text-xs leading-relaxed text-slate-500 dark:text-slate-400">{detail}</p>
                            </li>
                        ))}
                    </ol>
                </section>

                <section className="space-y-4 rounded-2xl border border-slate-200/80 bg-white p-4 shadow-sm sm:p-5 dark:border-slate-800 dark:bg-slate-900">
                    <div className="flex items-center gap-3">
                        <span className="flex size-10 shrink-0 items-center justify-center rounded-2xl bg-linear-to-tr from-orange-500 to-amber-500 text-lg text-white">
                            <FileTextOutlined />
                        </span>
                        <div>
                            <h2 className="text-base font-black tracking-tight sm:text-xl">
                                Thể Lệ &amp; Quyền Lợi Chương Trình
                            </h2>
                            <p className="text-xs text-slate-500">
                                Chi tiết quy tắc tính thưởng hoa hồng và điểm S-Point.
                            </p>
                        </div>
                    </div>
                    <div className="grid gap-3.5 sm:gap-5 md:grid-cols-2">
                        {rules.map(({ icon, title, tag, tone, detail }) => (
                            <article
                                key={title}
                                className={`space-y-2.5 rounded-2xl border bg-linear-to-br to-white p-4 sm:p-5 dark:from-slate-900 dark:to-slate-900 ${themes[tone]}`}
                            >
                                <div className="flex flex-wrap items-center justify-between gap-2">
                                    <h3 className="flex items-center gap-2 text-xs font-black sm:text-sm">
                                        {icon}
                                        {title}
                                    </h3>
                                    <Tag
                                        color={
                                            tone === 'amber'
                                                ? 'gold'
                                                : tone === 'emerald'
                                                  ? 'green'
                                                  : tone === 'sky'
                                                    ? 'blue'
                                                    : 'magenta'
                                        }
                                        className="m-0! rounded-full!"
                                    >
                                        {tag}
                                    </Tag>
                                </div>
                                <p className="text-xs leading-relaxed text-slate-600 sm:text-sm dark:text-slate-300">
                                    {detail}
                                </p>
                            </article>
                        ))}
                    </div>
                </section>

                <section className="space-y-3 rounded-xl border border-slate-200/80 bg-white p-3.5 shadow-sm sm:space-y-4 sm:rounded-2xl sm:p-5 dark:border-slate-800 dark:bg-slate-900">
                    <div className="flex items-center justify-between gap-3 border-b border-slate-100 pb-3 dark:border-slate-800">
                        <div>
                            <h2 className="text-sm leading-tight font-bold sm:text-lg">
                                Danh Sách Bạn Bè Đã Giới Thiệu
                            </h2>
                            <p className="text-[11px] text-slate-400 sm:text-xs">
                                Danh sách các thành viên đăng ký qua mã của bạn
                            </p>
                        </div>
                        <Button
                            loading={loading}
                            icon={<ReloadOutlined />}
                            onClick={() => load(referrals.current_page)}
                            className="shrink-0"
                        >
                            Làm mới
                        </Button>
                    </div>
                    {list.error && <Alert type="error" showIcon title={list.error} />}
                    <div className="space-y-3 md:hidden">
                        <Spin spinning={loading}>
                            {referrals.data.length ? (
                                <ul className="space-y-3">
                                    {referrals.data.map((row) => (
                                        <li
                                            key={row.id}
                                            className="space-y-2.5 rounded-xl border border-slate-200/60 bg-slate-50 p-3.5 dark:border-slate-700/60 dark:bg-slate-800/60"
                                        >
                                            <div className="flex items-center justify-between gap-2">
                                                <ReferralMember row={row} />
                                                <ReferralStatus row={row} />
                                            </div>
                                            <div className="flex flex-wrap justify-between gap-2 border-t border-slate-200/50 pt-2 text-[11px] text-slate-500 dark:border-slate-700/50">
                                                <span>
                                                    Ngày ĐK: <strong>{formatDate(row.registered_at)}</strong>
                                                </span>
                                                <span>
                                                    Đơn hàng:{' '}
                                                    <strong className="text-orange-600">
                                                        {row.completed_orders_count}
                                                    </strong>
                                                </span>
                                            </div>
                                        </li>
                                    ))}
                                </ul>
                            ) : (
                                <Empty className="my-8!" description="Chưa có người dùng nào được giới thiệu" />
                            )}
                        </Spin>
                        <Pagination {...pagination} size="small" hideOnSinglePage className="justify-center" />
                    </div>
                    <div className="hidden min-w-0 md:block">
                        <Table
                            rowKey="id"
                            columns={columns}
                            dataSource={referrals.data}
                            loading={loading}
                            pagination={pagination}
                            locale={{ emptyText: <Empty description="Chưa có người dùng nào được giới thiệu" /> }}
                        />
                    </div>
                </section>
            </div>
        </PublicLayout>
    );
}
