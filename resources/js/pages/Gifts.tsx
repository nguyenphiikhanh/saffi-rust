import {
    CheckCircleFilled,
    CheckCircleOutlined,
    CrownOutlined,
    DollarCircleFilled,
    DollarOutlined,
    FireOutlined,
    GiftFilled,
    GiftOutlined,
    LockOutlined,
    LoadingOutlined,
    ShoppingOutlined,
    StarFilled,
    ThunderboltFilled,
    ThunderboltOutlined,
    TrophyOutlined,
} from '@ant-design/icons';
import { Head } from '@inertiajs/react';
import { Alert, Button, Card, Empty, Modal, Pagination, Spin, Tabs, Tag, message } from 'antd';
import { useEffect, useRef, useState } from 'react';
import PublicLayout from '../layouts/PublicLayout';
import { dateText, errorText, sessionApi, vnd } from '../lib/sessionApi';
import type { PageData } from '../lib/sessionApi';
import useApi from '../lib/useApi';

type ExchangeOption = { points: number; amount_vnd: number };
type EarlyBird = { id: number; early_bird_rank: number; early_bird_points: number; user?: { name?: string } };
type Status = {
    spoint_balance: number;
    spoint_total: number;
    spoint_streak: number;
    checked_in_today: boolean;
    first_checkin_points: number;
    early_birds_today: EarlyBird[];
    turnstile_site_key?: string;
    exchange_options: ExchangeOption[];
};
type Ledger = { id: number; type: string; description: string; points: number; amount_vnd: number; created_at: string };
type Ranked = { id: number; name: string; spoint_total: number; spoint_balance?: number };
type Turnstile = {
    render(
        element: HTMLElement,
        options: {
            sitekey: string;
            size: 'invisible';
            theme: 'light';
            callback: (value: string) => void;
            'expired-callback': () => void;
            'error-callback': () => void;
        },
    ): string;
    remove(id: string): void;
    reset(id: string): void;
};

function captcha() {
    return (window as Window & { turnstile?: Turnstile }).turnstile;
}

export default function Gifts() {
    const [tab, setTab] = useState<'history' | 'exchanges'>('history');
    const [page, setPage] = useState(1);
    const [token, setToken] = useState('');
    const [captchaError, setCaptchaError] = useState(false);
    const [busy, setBusy] = useState(false);
    const [selectedPoints, setSelectedPoints] = useState<number | null>(null);
    const [notice, holder] = message.useMessage();
    const status = useApi<Status>('/spoint/status');
    const board = useApi<Ranked[]>('/spoint/leaderboard');
    const history = useApi<PageData<Ledger>>(`/spoint/${tab}?page=${page}`);
    const siteKey = status.data?.turnstile_site_key;
    const options = status.data?.exchange_options ?? [];
    const target = useRef<HTMLDivElement>(null);
    const widget = useRef<string | null>(null);

    useEffect(() => {
        setSelectedPoints((current) =>
            options.some((option) => option.points === current) ? current : (options[0]?.points ?? null),
        );
    }, [status.data?.exchange_options]);

    useEffect(() => {
        if (!siteKey || status.data?.checked_in_today) return;
        let active = true;
        function render() {
            const api = captcha();
            if (!active || !api || !target.current) return;
            setCaptchaError(false);
            widget.current = api.render(target.current, {
                sitekey: siteKey!,
                size: 'invisible',
                theme: 'light',
                callback: (value) => {
                    setCaptchaError(false);
                    setToken(value);
                },
                'expired-callback': () => setToken(''),
                'error-callback': () => setCaptchaError(true),
            });
        }
        if (captcha()) render();
        else {
            const script = document.createElement('script');
            script.src = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit';
            script.async = true;
            script.onload = render;
            script.onerror = () => {
                if (active) setCaptchaError(true);
            };
            document.head.append(script);
            return () => {
                active = false;
                script.remove();
                if (widget.current !== null) captcha()?.remove(widget.current);
                widget.current = null;
            };
        }
        return () => {
            active = false;
            if (widget.current !== null) captcha()?.remove(widget.current);
            widget.current = null;
        };
    }, [siteKey, status.data?.checked_in_today]);

    async function action(path: string, body: unknown, label: string) {
        setBusy(true);
        try {
            await sessionApi(path, 'POST', body);
            void notice.success(label);
            status.reload();
            board.reload();
            setPage(1);
            setTab(path === '/spoint/checkin' ? 'history' : 'exchanges');
        } catch (error) {
            void notice.error(errorText(error));
            if (path === '/spoint/checkin' && widget.current !== null) {
                setToken('');
                captcha()?.reset(widget.current);
            }
        } finally {
            setBusy(false);
        }
    }

    function exchangeAmount(points: number | null) {
        if (!points || options.length === 0) return 0;
        const exact = options.find((option) => option.points === points);
        if (exact) return exact.amount_vnd;
        const tier = options
            .filter((option) => option.points <= points)
            .reduce<ExchangeOption | undefined>(
                (best, option) => (!best || option.points > best.points ? option : best),
                undefined,
            );
        return tier ? Math.round((points / tier.points) * tier.amount_vnd) : 0;
    }

    function confirmExchange() {
        if (!selectedPoints || !status.data) return;
        Modal.confirm({
            title: 'Xác nhận quy đổi S-Point',
            content: `Bạn có chắc muốn dùng ${selectedPoints} S-Point để nhận ${vnd.format(exchangeAmount(selectedPoints))} vào ví?`,
            okText: 'Đổi ngay',
            cancelText: 'Hủy',
            okButtonProps: { style: { backgroundColor: '#ee4d2d', borderColor: '#ee4d2d' } },
            onOk: () => action('/spoint/exchange', { points: selectedPoints }, 'Đã quy đổi S-Point vào ví.'),
        });
    }

    return (
        <PublicLayout>
            <Head title="Điểm danh nhận quà | Saffi" />
            {holder}
            <div className="mx-auto w-full max-w-6xl space-y-6 pb-24 sm:pb-12">
                {status.error && <Alert type="error" showIcon className="rounded-2xl" title={status.error} />}

                <section className="relative isolate overflow-hidden rounded-3xl bg-gradient-to-br from-orange-500 via-rose-500 to-amber-500 p-4 text-white shadow-xl sm:p-6 lg:p-8">
                    <div className="relative z-10 grid items-center gap-4 sm:gap-6 lg:grid-cols-12">
                        <div className="space-y-3 text-left sm:space-y-4 lg:col-span-7">
                            <div className="flex flex-wrap items-center justify-between gap-2">
                                <div className="inline-flex items-center gap-1.5 rounded-full bg-white/20 px-3 py-1 text-[11px] font-black uppercase tracking-wider backdrop-blur-md sm:text-xs">
                                    <GiftOutlined /> Điểm danh nhận S-Point
                                </div>
                                <div className="inline-flex items-center gap-2 rounded-full border border-white/25 bg-white/20 px-3 py-1 text-xs font-black backdrop-blur-md lg:hidden">
                                    <img src="/saffi_gold.webp" alt="" className="size-4 object-contain" />
                                    <span>{status.data?.spoint_balance ?? 0} S-Point</span>
                                </div>
                            </div>
                            <h1 className="m-0 text-xl font-black leading-tight tracking-tight text-white drop-shadow-md sm:text-3xl lg:text-4xl">
                                Tích{' '}
                                <span className="bg-gradient-to-r from-amber-200 via-yellow-300 to-amber-100 bg-clip-text text-transparent">
                                    S-Point
                                </span>
                                , Soi Quà Thật 🎉
                            </h1>
                            <p className="m-0 text-xs font-medium leading-relaxed text-orange-100/90 sm:text-sm">
                                Điểm danh mỗi ngày để tích lũy S-Point. Dùng S-Point để quy đổi thành tiền trong ví
                                Saffi.
                            </p>
                            <div className="hidden items-center gap-3 pt-1 lg:flex">
                                <div className="flex items-center gap-3 rounded-2xl border border-white/20 bg-white/15 px-4 py-2.5 shadow-inner backdrop-blur-md">
                                    <div className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-amber-400/90 p-1 shadow">
                                        <img
                                            src="/saffi_gold.webp"
                                            alt="Saffi Gold"
                                            className="size-full object-contain transition-transform hover:scale-110"
                                        />
                                    </div>
                                    <div>
                                        <div className="text-[10px] font-extrabold uppercase tracking-wider text-orange-200">
                                            Bạn đang có
                                        </div>
                                        <div className="mt-0.5 flex items-center gap-1.5">
                                            <span className="text-2xl font-black leading-none text-white">
                                                {status.data?.spoint_balance ?? 0}
                                            </span>
                                            <span className="text-sm font-extrabold leading-none text-orange-100">
                                                S-Point
                                            </span>
                                        </div>
                                    </div>
                                </div>
                                <Tag className="m-0 rounded-full border border-white/20 bg-white/15 px-3 py-1 font-bold text-white">
                                    Chuỗi hiện tại: {status.data?.spoint_streak ?? 0} ngày
                                </Tag>
                            </div>
                        </div>

                        <div className="w-full lg:col-span-5">
                            <div className="w-full rounded-2xl border border-white/20 bg-white/10 p-3.5 text-center shadow-lg backdrop-blur-xl sm:rounded-3xl sm:p-5">
                                <div className="mb-2 flex items-center justify-center gap-1.5 text-[11px] font-black uppercase tracking-widest text-orange-100 sm:mb-3 sm:text-xs">
                                    <FireOutlined className="text-sm text-amber-300" />
                                    <span>Chuỗi điểm danh:</span>
                                    <span className="text-xs font-black text-amber-300 sm:text-sm">
                                        {status.data?.spoint_streak ?? 0}/5 ngày
                                    </span>
                                </div>
                                <div className="mb-3 grid grid-cols-5 gap-1 sm:gap-1.5">
                                    {Array.from({ length: 5 }, (_, index) => index + 1).map((day) => {
                                        const streak = status.data?.spoint_streak ?? 0;
                                        const complete = day <= streak;
                                        return (
                                            <div
                                                key={day}
                                                className={`flex min-h-[52px] flex-col items-center justify-between rounded-xl border p-1.5 transition-all sm:min-h-[64px] sm:p-2 ${complete ? 'border-emerald-300/50 bg-emerald-400/20 text-emerald-100' : day === 5 ? 'border-amber-300/60 bg-amber-300/15 text-amber-100' : 'border-white/15 bg-white/10 text-white/70'}`}
                                            >
                                                <span className="text-[8px] font-extrabold uppercase tracking-tighter sm:text-[9px]">
                                                    Ngày {day}
                                                </span>
                                                <span className="my-0.5 flex items-center justify-center">
                                                    {complete ? (
                                                        <CheckCircleFilled className="text-xs text-emerald-300 sm:text-base" />
                                                    ) : day === 5 ? (
                                                        <StarFilled className="animate-pulse text-xs text-amber-300 sm:text-base" />
                                                    ) : (
                                                        <LockOutlined className="text-[10px] text-white/40 sm:text-xs" />
                                                    )}
                                                </span>
                                                <span
                                                    className={`text-[8px] font-black leading-none sm:text-[10px] ${day === 5 ? 'text-amber-300' : ''}`}
                                                >
                                                    {day === 5 ? '+2 SP' : '+1 SP'}
                                                </span>
                                            </div>
                                        );
                                    })}
                                </div>

                                {!status.data?.checked_in_today ? (
                                    <>
                                        {siteKey && <div ref={target} className="hidden" />}
                                        {status.data && !siteKey && (
                                            <Alert
                                                className="my-3 text-left"
                                                type="warning"
                                                showIcon
                                                title="Turnstile chưa được cấu hình. Hãy kiểm tra TURNSTILE_SITE_KEY trong .env."
                                            />
                                        )}
                                        {captchaError && (
                                            <Alert
                                                type="error"
                                                showIcon
                                                className="mb-2 text-left"
                                                title="Không tải được xác thực Turnstile."
                                            />
                                        )}
                                        <Button
                                            type="primary"
                                            block
                                            loading={busy}
                                            disabled={!status.data || Boolean(siteKey && !token)}
                                            onClick={() =>
                                                void action(
                                                    '/spoint/checkin',
                                                    { turnstile_token: token },
                                                    'Điểm danh thành công!',
                                                )
                                            }
                                            className="!h-10 rounded-xl !border-0 !bg-amber-400 !font-black !text-slate-900 !shadow-lg !shadow-amber-400/30 hover:!bg-amber-300 sm:!h-12 sm:!rounded-2xl"
                                        >
                                            {!busy &&
                                                (siteKey && !token ? (
                                                    <LoadingOutlined className="mr-2 animate-spin" />
                                                ) : (
                                                    <ThunderboltOutlined className="mr-2" />
                                                ))}
                                            {busy
                                                ? 'Đang điểm danh…'
                                                : siteKey && !token
                                                  ? 'Chờ xác thực…'
                                                  : 'Điểm danh ngay'}
                                        </Button>
                                        <p className="mb-0 mt-2 text-[9px] leading-tight text-orange-100/90 sm:text-[10px]">
                                            Điểm danh liên tiếp 5 ngày để nhận thêm thưởng chuỗi +2 S-Point!
                                        </p>
                                    </>
                                ) : (
                                    <div className="space-y-2">
                                        <div>
                                            <Button
                                                type="primary"
                                                block
                                                disabled
                                                icon={<CheckCircleOutlined />}
                                                className="!h-10 !cursor-default !rounded-xl !border-0 !bg-emerald-500 !font-black !text-white !opacity-100 !shadow-lg !shadow-emerald-500/20 sm:!h-12 sm:!rounded-2xl"
                                            >
                                                Đã điểm danh hôm nay
                                            </Button>
                                            <p className="mb-0 mt-1.5 text-[10px] leading-tight text-orange-100/90 sm:text-[11px]">
                                                Bạn đã điểm danh hôm nay, hãy quay lại vào ngày mai nhé.
                                            </p>
                                        </div>
                                        <p className="m-0 rounded-xl border border-white/20 bg-white/15 p-2 text-[11px] font-bold leading-snug text-orange-100 backdrop-blur-md sm:p-2.5 sm:text-xs">
                                            🛍️ Đừng quên mua sắm qua Saffi để hoàn thêm tiền nhé!
                                        </p>
                                        <Button
                                            type="primary"
                                            block
                                            href="/hoan-tien"
                                            className="!mt-4 !h-10 !border-0 !bg-gradient-to-r !from-amber-400 !to-yellow-300 !font-black !text-slate-950 hover:!from-amber-300 hover:!to-yellow-200 sm:!h-12 sm:!rounded-2xl"
                                        >
                                            <ShoppingOutlined className="mr-2" /> MUA SẮM HOÀN TIỀN NGAY
                                        </Button>
                                    </div>
                                )}
                            </div>
                        </div>
                    </div>
                    <div
                        aria-hidden="true"
                        className="pointer-events-none absolute -bottom-10 -right-10 size-56 rounded-full bg-white/10 blur-3xl"
                    />
                </section>

                <section className="relative flex flex-col items-start justify-between gap-3.5 overflow-hidden rounded-2xl border border-amber-300/80 bg-gradient-to-r from-amber-500/10 via-orange-500/10 to-amber-500/5 p-3.5 shadow-sm dark:border-amber-700/60 dark:from-amber-950/40 dark:to-orange-950/30 sm:p-4 md:flex-row md:items-center">
                    <div className="flex items-center gap-3">
                        <div className="flex size-10 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-amber-400 to-orange-500 text-xl font-black text-slate-950 shadow-md shadow-amber-500/20">
                            <ThunderboltFilled />
                        </div>
                        <div className="space-y-1">
                            <div className="flex flex-wrap items-center gap-2">
                                <span className="text-xs font-black uppercase tracking-wide text-slate-900 dark:text-amber-100 sm:text-sm">
                                    Thưởng điểm danh sớm mỗi ngày{' '}
                                </span>
                                <span className="rounded-full border border-amber-400/40 bg-amber-400/20 px-2 py-0.5 text-[10px] font-extrabold uppercase text-amber-900 dark:text-amber-300">
                                    Điểm danh sớm nhất
                                </span>
                            </div>
                            <div className="inline-flex items-center gap-1.5 rounded-lg border border-rose-400/30 bg-rose-500/10 px-2.5 py-0.5 text-xs font-bold text-slate-700 dark:text-slate-200">
                                <span>🥇 Hạng 1:</span>
                                <span className="font-black text-rose-600 dark:text-rose-400">
                                    +{status.data?.first_checkin_points ?? 0} S-Point
                                </span>
                            </div>
                        </div>
                    </div>
                    {!!status.data?.early_birds_today?.length && (
                        <div className="flex shrink-0 items-center gap-2 rounded-xl border border-amber-200/80 bg-white/70 px-3 py-1.5 shadow-sm backdrop-blur-md dark:border-slate-800 dark:bg-slate-900/80">
                            <span className="mr-0.5 text-[10px] font-black uppercase tracking-wider text-slate-500 dark:text-slate-400">
                                Hôm nay:
                            </span>
                            {status.data.early_birds_today.map((winner) => (
                                <div
                                    key={winner.id}
                                    title={`Điểm danh sớm nhất: ${winner.user?.name || 'Thành viên'}`}
                                    className="flex items-center gap-1.5 rounded-lg border border-slate-200/80 bg-slate-50 px-2 py-0.5 shadow-sm dark:border-slate-700/80 dark:bg-slate-800"
                                >
                                    <span className="flex size-4 shrink-0 items-center justify-center rounded-full bg-gradient-to-r from-amber-400 to-yellow-500 text-[9px] font-black text-white">
                                        1
                                    </span>
                                    <span className="max-w-[100px] truncate text-xs font-bold text-slate-800 dark:text-slate-200">
                                        {winner.user?.name || 'Thành viên'}
                                    </span>
                                </div>
                            ))}
                        </div>
                    )}
                </section>

                <div className="grid min-w-0 items-start gap-6 lg:grid-cols-12">
                    <div className="min-w-0 lg:col-span-5">
                        <Card
                            className="h-full rounded-3xl border border-slate-200/80 bg-white shadow-sm dark:border-slate-800 dark:bg-slate-900"
                            loading={board.loading}
                            title={
                                <div className="flex items-center justify-between gap-2">
                                    <div className="flex items-center gap-2 text-base font-black text-slate-800 dark:text-slate-100">
                                        <TrophyOutlined className="text-lg text-amber-500" /> Top S-Point
                                    </div>
                                    <Tag color="orange" className="m-0 rounded-md text-[10px] font-bold">
                                        TỔNG TÍCH LŨY
                                    </Tag>
                                </div>
                            }
                        >
                            {board.data?.length ? (
                                <div className="space-y-2.5">
                                    {board.data.slice(0, 10).map((item, index) => (
                                        <div
                                            key={item.id}
                                            className={`flex items-center justify-between rounded-2xl border p-2.5 transition-all ${leaderRowClass(index)}`}
                                        >
                                            <div className="flex min-w-0 items-center gap-2.5">
                                                <span
                                                    className={`flex size-8 shrink-0 items-center justify-center rounded-xl border text-sm ${leaderIconClass(index)}`}
                                                >
                                                    {index === 0 ? (
                                                        <CrownOutlined />
                                                    ) : index < 3 ? (
                                                        <StarFilled />
                                                    ) : (
                                                        <ThunderboltOutlined />
                                                    )}
                                                </span>
                                                <span className="truncate text-xs font-extrabold text-slate-800 dark:text-slate-100">
                                                    {item.name}
                                                </span>
                                            </div>
                                            <span
                                                className={`shrink-0 text-right font-black ${index < 3 ? 'text-sm text-[#ee4d2d]' : 'text-xs text-slate-700 dark:text-slate-300'}`}
                                            >
                                                {item.spoint_total ?? item.spoint_balance ?? 0}{' '}
                                                <span className="text-[9px] font-bold">S-Point</span>
                                            </span>
                                        </div>
                                    ))}
                                </div>
                            ) : (
                                <div className="py-8 text-center">
                                    <Empty
                                        image={Empty.PRESENTED_IMAGE_SIMPLE}
                                        description={
                                            <span className="text-xs font-medium text-slate-400">
                                                Chưa có dữ liệu xếp hạng S-Point
                                            </span>
                                        }
                                    />
                                </div>
                            )}
                            {board.error && <Alert className="mt-3" type="error" showIcon title={board.error} />}
                        </Card>
                    </div>

                    <div className="min-w-0 lg:col-span-7">
                        <Card
                            className="h-full rounded-3xl border border-slate-200/80 bg-white shadow-sm dark:border-slate-800 dark:bg-slate-900"
                            loading={status.loading}
                            title={
                                <div className="flex flex-wrap items-center justify-between gap-2">
                                    <div className="flex items-center gap-2 text-base font-black text-slate-800 dark:text-slate-100">
                                        <DollarOutlined className="text-lg text-orange-500" /> Quy đổi S-Point
                                    </div>
                                    <div className="flex items-center gap-1.5 text-xs font-bold">
                                        <span className="text-slate-400">Khả dụng:</span>
                                        <span className="rounded-full border border-orange-200 bg-orange-50 px-2.5 py-0.5 font-extrabold text-[#ee4d2d] dark:border-orange-900/60 dark:bg-orange-950/40 dark:text-orange-400">
                                            {status.data?.spoint_balance ?? 0} S-Point
                                        </span>
                                    </div>
                                </div>
                            }
                        >
                            <div className="space-y-4">
                                <div className="rounded-2xl border border-slate-200/70 bg-slate-50 p-3 dark:border-slate-700/60 dark:bg-slate-800/60">
                                    <p className="m-0 text-xs font-medium leading-relaxed text-slate-600 dark:text-slate-300">
                                        💡{' '}
                                        <strong className="text-slate-800 dark:text-slate-100">
                                            Tỷ lệ quy đổi linh hoạt:
                                        </strong>{' '}
                                        {options.length > 0
                                            ? `Mốc từ ${options[0].points} S-Point = ${vnd.format(options[0].amount_vnd)}`
                                            : 'Chưa có mức quy đổi được cấu hình.'}
                                        {options.length > 0 && (
                                            <span className="block font-bold text-orange-600 dark:text-orange-400 sm:inline">
                                                {' '}
                                                (Đổi nhiều S-Point hơn để nhận ưu đãi lớn hơn)
                                            </span>
                                        )}
                                    </p>
                                </div>

                                <div>
                                    <div className="mb-2 flex items-center justify-between text-xs font-extrabold text-slate-600 dark:text-slate-400">
                                        <span>Chọn mốc quy đổi:</span>
                                    </div>
                                    {options.length > 0 ? (
                                        <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                                            {options.map((option) => {
                                                const active = selectedPoints === option.points;
                                                return (
                                                    <button
                                                        key={option.points}
                                                        type="button"
                                                        onClick={() => setSelectedPoints(option.points)}
                                                        aria-pressed={active}
                                                        className={`flex min-h-[66px] flex-col items-center justify-center gap-0.5 rounded-2xl border px-2 py-2.5 text-center text-xs font-bold transition-all ${active ? 'scale-[1.02] border-[#ee4d2d] bg-gradient-to-r from-orange-500 to-[#ee4d2d] text-white shadow-sm' : 'border-slate-200 bg-slate-50/50 text-slate-700 hover:border-orange-400 hover:bg-orange-50/30 dark:border-slate-700 dark:bg-slate-800/40 dark:text-slate-300'}`}
                                                    >
                                                        <span className="text-sm font-black">
                                                            {option.points} S-Point
                                                        </span>
                                                        <span className="text-[10px] font-medium opacity-90">
                                                            {vnd.format(option.amount_vnd)}
                                                        </span>
                                                    </button>
                                                );
                                            })}
                                        </div>
                                    ) : (
                                        <Empty
                                            image={Empty.PRESENTED_IMAGE_SIMPLE}
                                            description="Chưa có mức quy đổi."
                                        />
                                    )}
                                </div>

                                <div className="flex items-center justify-between gap-2 rounded-2xl border border-orange-200/80 bg-gradient-to-r from-orange-500/10 via-amber-500/10 to-rose-500/10 p-4 dark:border-orange-900/60 dark:from-orange-950/40 dark:to-rose-950/40">
                                    <div>
                                        <div className="text-xs font-bold text-slate-600 dark:text-slate-300">
                                            Số tiền nhận vào ví:
                                        </div>
                                        <div className="text-[10px] font-medium text-slate-400">
                                            Cộng trực tiếp vào tài khoản
                                        </div>
                                    </div>
                                    <div className="shrink-0 text-right text-lg font-black text-[#ee4d2d] sm:text-xl">
                                        +{vnd.format(exchangeAmount(selectedPoints))}
                                    </div>
                                </div>

                                <Button
                                    type="primary"
                                    size="large"
                                    block
                                    loading={busy}
                                    disabled={
                                        !selectedPoints || !status.data || selectedPoints > status.data.spoint_balance
                                    }
                                    onClick={confirmExchange}
                                    className="!h-11 !rounded-2xl !border-0 !bg-gradient-to-r !from-orange-500 !to-[#ee4d2d] !font-black !text-sm !shadow-md hover:!from-orange-600 hover:!to-red-600"
                                >
                                    <DollarOutlined className="mr-2" /> XÁC NHẬN ĐỔI S-POINT
                                </Button>
                            </div>
                        </Card>
                    </div>
                </div>

                <Card className="rounded-3xl border border-slate-200/80 bg-white shadow-sm dark:border-slate-800 dark:bg-slate-900">
                    <Tabs
                        activeKey={tab}
                        onChange={(key) => {
                            setTab(key as 'history' | 'exchanges');
                            setPage(1);
                        }}
                        items={[
                            { key: 'history', label: <span className="font-extrabold">📜 Lịch Sử S-Point</span> },
                            { key: 'exchanges', label: <span className="font-extrabold">💸 Lịch Sử Quy Đổi</span> },
                        ]}
                        className="gift-history-tabs"
                    />
                    <Spin spinning={history.loading}>
                        {history.data?.data.length ? (
                            <div className="space-y-2.5 py-2">
                                {history.data.data.map((record) =>
                                    tab === 'exchanges' ? (
                                        <div
                                            key={record.id}
                                            className="flex items-center justify-between gap-3 rounded-2xl border border-slate-100 bg-slate-50/60 p-3.5 shadow-sm transition-all hover:border-emerald-200 hover:bg-white dark:border-slate-800/80 dark:bg-slate-800/40 dark:hover:border-slate-700 dark:hover:bg-slate-800 sm:p-4"
                                        >
                                            <div className="flex min-w-0 items-center gap-3">
                                                <div className="flex size-10 shrink-0 items-center justify-center rounded-2xl border border-emerald-300/40 bg-gradient-to-br from-emerald-400/20 to-teal-500/20 text-lg text-emerald-600 dark:text-emerald-400">
                                                    <DollarCircleFilled />
                                                </div>
                                                <div className="min-w-0 space-y-0.5">
                                                    <div className="flex flex-wrap items-center gap-2">
                                                        <span className="truncate text-xs font-extrabold text-slate-800 dark:text-slate-100 sm:text-sm">
                                                            Đổi S-Point
                                                        </span>
                                                        <span className="rounded-md border border-rose-500/20 bg-rose-500/10 px-2 py-0.5 text-[10px] font-black uppercase text-rose-600 dark:text-rose-400">
                                                            -{Math.abs(record.points)} S-Point
                                                        </span>
                                                    </div>
                                                    <div className="truncate text-[11px] font-medium text-slate-400">
                                                        Cộng vào số dư ví
                                                    </div>
                                                    <div className="text-[10px] font-medium text-slate-400">
                                                        {dateText(record.created_at)}
                                                    </div>
                                                </div>
                                            </div>
                                            <div className="shrink-0 space-y-1 text-right">
                                                <div className="text-sm font-black leading-none text-emerald-600 dark:text-emerald-400 sm:text-base">
                                                    +{vnd.format(record.amount_vnd || 0)} VNĐ
                                                </div>
                                                <Tag
                                                    color="success"
                                                    className="m-0 rounded-md border-0 bg-emerald-500/10 text-[10px] font-extrabold text-emerald-600 dark:text-emerald-400"
                                                >
                                                    Thành công
                                                </Tag>
                                            </div>
                                        </div>
                                    ) : (
                                        <div
                                            key={record.id}
                                            className="flex items-center justify-between gap-3 rounded-2xl border border-slate-100 bg-slate-50/60 p-3.5 shadow-sm transition-all hover:border-orange-200 hover:bg-white dark:border-slate-800/80 dark:bg-slate-800/40 dark:hover:border-slate-700 dark:hover:bg-slate-800 sm:p-4"
                                        >
                                            <div className="flex min-w-0 items-center gap-3">
                                                <div
                                                    className={`flex size-10 shrink-0 items-center justify-center rounded-2xl border text-lg ${record.type === 'early_bird' ? 'border-amber-300/40 bg-gradient-to-br from-amber-400/20 to-orange-500/20 text-amber-600 dark:text-amber-400' : record.type === 'checkin' ? 'border-emerald-300/40 bg-gradient-to-br from-emerald-400/20 to-teal-500/20 text-emerald-600 dark:text-emerald-400' : 'border-orange-300/40 bg-gradient-to-br from-orange-400/20 to-rose-500/20 text-orange-600 dark:text-orange-400'}`}
                                                >
                                                    {record.type === 'early_bird' ? (
                                                        <ThunderboltFilled />
                                                    ) : record.type === 'checkin' ? (
                                                        <CheckCircleFilled />
                                                    ) : (
                                                        <GiftFilled />
                                                    )}
                                                </div>
                                                <div className="min-w-0 space-y-0.5">
                                                    <div className="flex flex-wrap items-center gap-2">
                                                        <span className="truncate text-xs font-extrabold text-slate-800 dark:text-slate-100 sm:text-sm">
                                                            {ledgerTitle(record.type)}
                                                        </span>
                                                        {record.type === 'early_bird' && (
                                                            <span className="rounded-md border border-amber-400/30 bg-amber-400/20 px-2 py-0.5 text-[10px] font-black uppercase text-amber-800 dark:text-amber-300">
                                                                Hạng 1
                                                            </span>
                                                        )}
                                                    </div>
                                                    <div className="truncate text-[11px] font-medium text-slate-400">
                                                        {record.description || 'Thưởng tích lũy điểm danh'}
                                                    </div>
                                                    <div className="text-[10px] font-medium text-slate-400">
                                                        {dateText(record.created_at)}
                                                    </div>
                                                </div>
                                            </div>
                                            <div className="shrink-0 text-right">
                                                <div className="text-sm font-black leading-none text-emerald-600 dark:text-emerald-400 sm:text-base">
                                                    +{record.points}
                                                </div>
                                                <div className="mt-0.5 text-[10px] font-bold text-slate-400">
                                                    S-Point
                                                </div>
                                            </div>
                                        </div>
                                    ),
                                )}
                                {(history.data.total ?? 0) > 15 && (
                                    <div className="flex justify-end pt-3">
                                        <Pagination
                                            current={page}
                                            total={history.data.total}
                                            pageSize={15}
                                            size="small"
                                            showSizeChanger={false}
                                            onChange={setPage}
                                        />
                                    </div>
                                )}
                            </div>
                        ) : (
                            <Empty
                                image={Empty.PRESENTED_IMAGE_SIMPLE}
                                description={
                                    <span className="text-xs font-medium text-slate-400">
                                        {tab === 'exchanges'
                                            ? 'Bạn chưa có lịch sử quy đổi S-Point'
                                            : 'Chưa có lịch sử nhận điểm S-Point'}
                                    </span>
                                }
                                className="py-12"
                            />
                        )}
                    </Spin>
                    {history.error && <Alert className="mt-3" type="error" showIcon title={history.error} />}
                </Card>
            </div>
        </PublicLayout>
    );
}

function ledgerTitle(type: string) {
    if (type === 'early_bird') return '⚡ Thưởng điểm danh sớm nhất';
    if (type === 'checkin') return '📅 Điểm danh hàng ngày';
    if (type === 'referral_first_order') return '🎁 Thưởng giới thiệu đơn đầu';
    return '🎁 Thưởng S-Point';
}

function leaderRowClass(index: number) {
    if (index === 0)
        return 'border-amber-300/90 bg-gradient-to-r from-amber-500/15 via-amber-500/5 to-transparent shadow-sm dark:border-amber-700/80';
    if (index === 1)
        return 'border-slate-300 bg-gradient-to-r from-slate-300/25 via-slate-200/10 to-transparent dark:border-slate-700/80';
    if (index === 2)
        return 'border-orange-300/90 bg-gradient-to-r from-orange-500/15 via-orange-500/5 to-transparent dark:border-orange-700/80';
    return 'border-slate-100 bg-slate-50/50 hover:border-slate-200 dark:border-slate-800/60 dark:bg-slate-800/30 dark:hover:border-slate-700';
}

function leaderIconClass(index: number) {
    if (index === 0) return 'border-amber-400/40 bg-amber-500/20 text-amber-600 dark:text-amber-400';
    if (index === 1)
        return 'border-slate-300/60 bg-slate-300/40 text-slate-700 dark:border-slate-600 dark:text-slate-200';
    if (index === 2) return 'border-orange-400/40 bg-orange-500/20 text-orange-600 dark:text-orange-400';
    return 'border-slate-200/50 bg-slate-100 text-slate-400 dark:border-slate-700/50 dark:bg-slate-800 dark:text-slate-500';
}
