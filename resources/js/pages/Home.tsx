import { ArrowRightOutlined } from '@ant-design/icons';
import { Head, Link } from '@inertiajs/react';
import HomeLeaderboard, { type Rankings } from '../components/HomeLeaderboard';
import PublicLayout from '../layouts/PublicLayout';

type Props = {
    leaderboard: Rankings;
    member: { name: string; image?: string | null; rank: string; completedOrders: number | null };
};

const ranks = {
    silver: { name: 'BẠC', image: '/saffi_silver.webp', target: 10, normalRate: 60, promoRate: 70 },
    gold: { name: 'VÀNG', image: '/saffi_gold.webp', target: 50, normalRate: 70, promoRate: 80 },
    obsidian: { name: 'TINH HOA', image: '/saffi_obsidian.webp', target: 50, normalRate: 80, promoRate: 90 },
};

export default function Home({ leaderboard, member }: Props) {
    const name = member.name || 'bạn';
    const rank = member.rank === 'gold' || member.rank === 'obsidian' ? ranks[member.rank] : ranks.silver;
    const completed = member.completedOrders ?? 0;
    const percent = rank === ranks.obsidian ? 100 : Math.min(100, Math.round((completed / rank.target) * 100));

    return (
        <PublicLayout>
            <Head title="Trang chủ | Saffi" />
            <div className="w-full space-y-4 sm:space-y-6">
                <div className="mb-4 grid min-w-0 gap-[16px] sm:mb-6 lg:grid-cols-[minmax(0,15fr)_minmax(0,9fr)]">
                    <section className="relative min-w-0 overflow-hidden rounded-2xl border border-orange-500/10 bg-[#fffaf3] p-4 shadow-sm sm:rounded-[1.5rem] sm:p-6 dark:bg-[#ee4d2d]/10">
                        <div
                            className="pointer-events-none absolute top-0 right-0 size-64 translate-x-1/3 -translate-y-1/2 rounded-full bg-orange-500/10 blur-[60px] dark:bg-orange-500/20"
                            aria-hidden="true"
                        />
                        <div className="relative z-10 flex h-full flex-col justify-between gap-4 sm:flex-row sm:flex-wrap sm:items-center sm:gap-6">
                            <div className="flex min-w-0 flex-1 items-center gap-3 sm:gap-4">
                                <div className="flex size-11 shrink-0 items-center justify-center overflow-hidden rounded-full border-2 border-white bg-pink-500 text-xl font-bold text-white shadow-sm sm:size-14 sm:border-4 sm:text-2xl dark:border-slate-800">
                                    {member.image ? (
                                        <img
                                            src={member.image}
                                            alt=""
                                            referrerPolicy="no-referrer"
                                            className="size-full object-cover"
                                        />
                                    ) : (
                                        name.charAt(0).toUpperCase()
                                    )}
                                </div>
                                <div className="min-w-0 flex-1">
                                    <h1 className="mb-0.5 text-base font-bold tracking-tight wrap-anywhere text-slate-800 sm:mb-1 sm:text-xl dark:text-slate-100">
                                        Xin chào, {name}!
                                    </h1>
                                    <p className="max-w-lg text-xs leading-relaxed text-slate-500 sm:text-[13px] dark:text-slate-400">
                                        Rank <strong className="text-[#ee4d2d]">{rank.name}</strong>
                                        {' · '}Hoàn <strong className="text-[#ee4d2d]">{rank.normalRate}%</strong>{' '}
                                        thưởng
                                        {' · '}
                                        <strong className="text-[#ee4d2d]">{rank.promoRate}%</strong> ngày đôi.
                                    </p>
                                </div>
                            </div>
                            <Link
                                href="/hoan-tien"
                                className="mt-1 flex h-9 w-full shrink-0 items-center justify-center gap-1.5 rounded-full bg-[#ee4d2d] px-4 text-[11px] font-bold tracking-wider text-white shadow-md shadow-orange-500/20 hover:bg-[#d63b1d] sm:mt-0 sm:h-10 sm:w-auto sm:text-[12px] sm:tracking-widest"
                            >
                                MUA SẮM HOÀN TIỀN NGAY <ArrowRightOutlined aria-hidden="true" className="text-sm" />
                            </Link>
                        </div>
                    </section>

                    <section className="flex items-center gap-4 rounded-2xl border border-slate-100 bg-white p-4 shadow-sm sm:gap-5 sm:rounded-[1.5rem] sm:p-6 dark:border-slate-800 dark:bg-slate-900">
                        <div
                            className="relative size-[76px] shrink-0 rounded-full sm:size-[100px]"
                            style={{ background: `conic-gradient(#ee4d2d ${percent}%, transparent ${percent}%)` }}
                            role="progressbar"
                            aria-label="Tiến độ xếp hạng"
                            aria-valuenow={percent}
                        >
                            <div className="absolute inset-0 rounded-full border border-slate-100 dark:border-slate-800" />
                            <div className="absolute inset-2 flex items-center justify-center overflow-hidden rounded-full border-2 border-white bg-white sm:inset-[10px] dark:border-slate-900 dark:bg-slate-900">
                                <img
                                    src={rank.image}
                                    alt={rank.name}
                                    className="size-10 object-contain transition-transform duration-500 hover:scale-110 sm:size-14"
                                />
                            </div>
                        </div>
                        <div className="min-w-0 flex-1">
                            <p className="text-[10px] font-extrabold tracking-widest text-slate-400 sm:text-[11px]">
                                XẾP HẠNG
                            </p>
                            <h2 className="my-0.5 text-xl leading-none font-extrabold tracking-tight text-slate-800 sm:my-1 sm:text-[26px] dark:text-slate-100">
                                {rank.name}
                            </h2>
                            <p className="mt-0.5 text-xs font-medium text-slate-500 sm:mt-1 sm:text-[13px]">
                                Đơn hàng:{' '}
                                <strong className="text-slate-800 dark:text-slate-200">
                                    {completed} / {rank.target}
                                </strong>
                            </p>
                        </div>
                    </section>
                </div>
                <HomeLeaderboard rankings={leaderboard} />
            </div>
        </PublicLayout>
    );
}
