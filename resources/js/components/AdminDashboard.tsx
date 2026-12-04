import {
    BankOutlined,
    DollarOutlined,
    DownOutlined,
    GiftOutlined,
    HistoryOutlined,
    ShareAltOutlined,
    StarOutlined,
} from '@ant-design/icons';
import { Alert, Button, Card, DatePicker, Empty, Radio, Skeleton, Spin, Tag } from 'antd';
import { useEffect, useState } from 'react';
import { dateText, errorText, sessionApi, type PageData } from '../lib/sessionApi';
import useApi from '../lib/useApi';

type Rank = { userId: number; name: string; image?: string; totalOrders: number; totalCommission: string };
type Ranking = { allTime: Rank[]; monthly: Rank[]; targetMonth: string };
type Transaction = {
    id: number;
    type: string;
    status: string;
    amount: number;
    created_at: string;
    description?: string;
    wallet?: { user?: { name?: string } };
};

const money = new Intl.NumberFormat('vi-VN');
const signedMoney = new Intl.NumberFormat('vi-VN', { signDisplay: 'exceptZero' });
const rankStyles = [
    {
        row: 'border-amber-200 bg-amber-50 dark:border-amber-700/50 dark:bg-amber-900/20',
        number: 'text-amber-500',
        avatar: 'border-amber-400',
    },
    {
        row: 'border-slate-200 bg-slate-50 dark:border-slate-700 dark:bg-slate-800/40',
        number: 'text-slate-400',
        avatar: 'border-slate-300',
    },
    {
        row: 'border-orange-200/60 bg-orange-50 dark:border-orange-800/50 dark:bg-orange-900/10',
        number: 'text-orange-500',
        avatar: 'border-orange-400',
    },
];

export default function AdminDashboard() {
    return (
        <div className="flex min-w-0 flex-col gap-6 pb-12">
            <header>
                <h1 className="text-xl font-bold tracking-tight text-slate-800 dark:text-slate-100">
                    Tổng quan hệ thống
                </h1>
                <p className="mt-1 text-[13px] text-slate-500 dark:text-slate-400">
                    Xin chào, chúc bạn một ngày làm việc hiệu quả.
                </p>
            </header>
            <div className="grid min-w-0 gap-6 lg:grid-cols-2">
                <Leaderboard />
                <RecentTransactions />
            </div>
        </div>
    );
}

function Leaderboard() {
    const [period, setPeriod] = useState<'allTime' | 'monthly'>('allTime');
    const [month, setMonth] = useState('');
    const board = useApi<Ranking>(`/stat/leaderboard${month ? `?month=${month}` : ''}`);
    const rows = board.data?.[period] ?? [];

    return (
        <Card
            variant="borderless"
            className="min-w-0 rounded-2xl shadow-sm"
            classNames={{ header: 'flex-wrap gap-x-2 gap-y-2 py-3!', extra: 'ml-0! sm:ml-auto!' }}
            title={
                <span className="flex items-center gap-2 font-extrabold">
                    <StarOutlined className="text-lg text-amber-500" /> Bảng Xếp Hạng
                </span>
            }
            extra={
                <div className="flex flex-wrap items-center gap-2">
                    <span hidden={period !== 'monthly'}>
                        <DatePicker
                            picker="month"
                            format="YYYY-MM"
                            size="small"
                            allowClear={false}
                            placeholder={board.data?.targetMonth ?? 'Chọn tháng'}
                            aria-label="Tháng xếp hạng"
                            onChange={(_, value) => {
                                if (typeof value === 'string' && value) setMonth(value);
                            }}
                        />
                    </span>
                    <Radio.Group
                        size="small"
                        optionType="button"
                        buttonStyle="solid"
                        value={period}
                        options={[
                            { label: 'Tất Cả', value: 'allTime' },
                            { label: 'Tháng Này', value: 'monthly' },
                        ]}
                        onChange={(event) => setPeriod(event.target.value === 'monthly' ? 'monthly' : 'allTime')}
                    />
                </div>
            }
        >
            {board.error ? (
                <Alert type="error" showIcon title={board.error} />
            ) : board.loading ? (
                <div className="space-y-3">
                    {Array.from({ length: 5 }, (_, index) => (
                        <Skeleton.Button key={index} active block size="large" />
                    ))}
                </div>
            ) : !rows.length ? (
                <Empty
                    image={Empty.PRESENTED_IMAGE_SIMPLE}
                    description="Chưa có dữ liệu thống kê trong khoảng thời gian này"
                />
            ) : (
                <ol className="space-y-3">
                    {rows.map((user, index) => {
                        const style = rankStyles[index];
                        const name = user.name || 'Ẩn danh';
                        return (
                            <li
                                key={user.userId}
                                className={`flex min-w-0 items-center justify-between gap-2 rounded-xl border p-2.5 transition-all hover:-translate-y-0.5 hover:shadow-md sm:p-4 ${style?.row ?? 'border-transparent bg-white hover:border-slate-200 dark:bg-transparent dark:hover:border-slate-700'}`}
                            >
                                <div className="flex min-w-0 items-center gap-2 sm:gap-4">
                                    <span
                                        className={`w-5 shrink-0 text-center text-xl font-black sm:w-8 sm:text-2xl ${style?.number ?? 'text-slate-300 dark:text-slate-600'}`}
                                    >
                                        {index + 1}
                                    </span>
                                    <span
                                        className={`flex size-9 shrink-0 items-center justify-center overflow-hidden rounded-full border-2 bg-slate-100 text-lg font-black text-slate-400 uppercase sm:size-12 dark:bg-slate-800 ${style?.avatar ?? 'border-white dark:border-slate-700'}`}
                                    >
                                        {user.image ? (
                                            <img src={user.image} alt="" className="size-full object-cover" />
                                        ) : (
                                            name.charAt(0)
                                        )}
                                    </span>
                                    <div className="min-w-0">
                                        <p className="truncate text-sm font-extrabold sm:text-base" title={name}>
                                            {name}
                                        </p>
                                        <p className="mt-0.5 text-xs text-slate-500">{user.totalOrders} đơn hàng</p>
                                    </div>
                                </div>
                                <span
                                    className={`flex shrink-0 items-center gap-1.5 text-xs font-black whitespace-nowrap sm:text-base ${index < 3 ? 'text-emerald-600 dark:text-emerald-400' : 'text-slate-700 dark:text-slate-300'}`}
                                >
                                    {money.format(BigInt(user.totalCommission))}đ{' '}
                                    <DollarOutlined className="hidden text-[18px] opacity-40 sm:inline-flex" />
                                </span>
                            </li>
                        );
                    })}
                </ol>
            )}
        </Card>
    );
}

const transactionTypes: Record<string, { icon: React.ReactNode; color: string; detail: string }> = {
    withdrawal: { icon: <DollarOutlined />, color: 'text-rose-500', detail: 'đã thực hiện rút tiền' },
    point: { icon: <GiftOutlined />, color: 'text-amber-500', detail: 'đã đổi thưởng S-Point' },
    referral_commission: {
        icon: <ShareAltOutlined />,
        color: 'text-orange-500',
        detail: 'nhận hoa hồng giới thiệu (5%)',
    },
};

function relativeTime(value: string) {
    const minutes = Math.floor((Date.now() - new Date(value).getTime()) / 60000);
    if (!Number.isFinite(minutes) || minutes > 90 * 1440) return dateText(value);
    if (minutes < 1) return 'Vừa xong';
    if (minutes < 60) return `${minutes} phút trước`;
    if (minutes < 1440) return `${Math.floor(minutes / 60)} giờ trước`;
    return `${Math.floor(minutes / 1440)} ngày trước`;
}

const historyPageSize = 20;

function RecentTransactions() {
    const [request, setRequest] = useState({ page: 1 });
    const [history, setHistory] = useState<{ page: number; total: number; rows: Transaction[] }>({
        page: 0,
        total: 0,
        rows: [],
    });
    const [error, setError] = useState('');
    const [loading, setLoading] = useState(true);

    useEffect(() => {
        const abort = new AbortController();
        void sessionApi<PageData<Transaction>>(
            `/admin/history-transaction?page=${request.page}&limit=${historyPageSize}`,
            'GET',
            undefined,
            abort.signal,
        )
            .then((result) => {
                if (abort.signal.aborted) return;
                setHistory((previous) => ({
                    page: result.current_page,
                    total: result.total,
                    rows: [...previous.rows, ...result.data],
                }));
            })
            .catch((reason: unknown) => {
                if (!abort.signal.aborted) setError(errorText(reason));
            })
            .finally(() => {
                if (!abort.signal.aborted) setLoading(false);
            });
        return () => abort.abort();
    }, [request]);

    function loadMore() {
        setError('');
        setLoading(true);
        setRequest({ page: history.page + 1 });
    }

    return (
        <Card
            variant="borderless"
            className="min-w-0 rounded-2xl shadow-sm"
            title={
                <span className="flex items-center gap-2 font-extrabold">
                    <span className="flex text-lg text-indigo-500">
                        <HistoryOutlined />
                    </span>{' '}
                    Giao dịch gần đây
                </span>
            }
        >
            <div className="max-h-[500px] space-y-4 overflow-y-auto pr-2">
                {error && (
                    <Alert
                        type="error"
                        showIcon
                        title={error}
                        action={
                            <Button size="small" onClick={loadMore}>
                                Thử lại
                            </Button>
                        }
                    />
                )}
                {loading && !history.rows.length ? (
                    <div className="py-8 text-center">
                        <Spin />
                    </div>
                ) : (
                    !error &&
                    !history.rows.length && (
                        <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description="Chưa có giao dịch nào" />
                    )
                )}
                <ul className="space-y-4">
                    {history.rows.map((item) => {
                        const kind = transactionTypes[item.type];
                        const appearance =
                            kind ??
                            (item.type === 'commission'
                                ? { icon: <BankOutlined />, color: 'text-emerald-500' }
                                : { icon: <DollarOutlined />, color: 'text-rose-500' });
                        const person = (
                            <strong className="text-orange-600 dark:text-orange-400">
                                {item.wallet?.user?.name || 'Người dùng'}
                            </strong>
                        );
                        const status =
                            item.status === 'success' || item.status === 'completed'
                                ? ['success', 'THÀNH CÔNG']
                                : item.status === 'pending'
                                  ? ['warning', 'ĐANG XỬ LÝ']
                                  : ['error', 'ĐÃ HỦY'];
                        return (
                            <li
                                key={item.id}
                                className="flex min-w-0 items-center justify-between gap-2 border-b border-slate-100 pb-4 last:border-0 last:pb-0 dark:border-slate-800"
                            >
                                <div className="flex min-w-0 items-center gap-2 sm:gap-3">
                                    <span
                                        className={`flex size-9 shrink-0 items-center justify-center rounded-full border border-slate-100 bg-slate-50 text-base sm:size-10 dark:border-slate-700 dark:bg-slate-800 ${appearance.color}`}
                                    >
                                        {appearance.icon}
                                    </span>
                                    <div className="min-w-0">
                                        <p className="text-sm font-semibold wrap-anywhere">
                                            {kind ? (
                                                <>
                                                    {person} {kind.detail}
                                                </>
                                            ) : (
                                                <>Hoàn tiền cho {person}</>
                                            )}
                                        </p>
                                        <p className="mt-0.5 truncate text-[11px] font-medium text-slate-400">
                                            {relativeTime(item.created_at)}
                                            {item.description && ` • ${item.description}`}
                                        </p>
                                    </div>
                                </div>
                                <div className="shrink-0 text-right">
                                    <p
                                        className={`text-sm font-black ${item.amount > 0 ? 'text-emerald-600 dark:text-emerald-400' : 'text-slate-700 dark:text-slate-200'}`}
                                    >
                                        {signedMoney.format(item.amount)}đ
                                    </p>
                                    <Tag color={status[0]} className="mt-1 mr-0! text-[10px]! leading-[14px]!">
                                        {status[1]}
                                    </Tag>
                                </div>
                            </li>
                        );
                    })}
                </ul>
                {history.page * historyPageSize < history.total && !error && (
                    <Button
                        type="text"
                        block
                        loading={loading}
                        onClick={loadMore}
                        icon={<DownOutlined />}
                        className="h-10! rounded-xl! bg-slate-50! font-bold! text-orange-600!"
                    >
                        Xem thêm
                    </Button>
                )}
            </div>
        </Card>
    );
}
