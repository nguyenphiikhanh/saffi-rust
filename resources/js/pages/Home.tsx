import { Head } from '@inertiajs/react';
import { Card, Empty, Segmented, Tag } from 'antd';
import { useState } from 'react';
import LinkConverter, { type Platforms } from '../components/LinkConverter';
import PublicLayout from '../layouts/PublicLayout';

type Ranking = {
    userId: number;
    name: string;
    totalOrders: number;
    totalCommission: string;
};

type Period = 'allTime' | 'monthly';

type Props = {
    leaderboard: Record<Period, Ranking[]>;
    platforms: Platforms;
};

const titles = {
    allTime: ['Huyền Thoại Tích Lũy', 'Triệu Phú Saffi', 'Chuyên Gia Tiết Kiệm'],
    monthly: ['Chiến Thần Chốt Đơn', 'Bậc Thầy Săn Deal', 'Tay Đua Hoàn Tiền'],
};

const podium = [
    'border-sky-200 bg-gradient-to-r from-sky-50 to-white',
    'border-amber-200 bg-gradient-to-r from-amber-50 to-white',
    'border-orange-200 bg-gradient-to-r from-orange-50 to-white',
];

const currency = new Intl.NumberFormat('vi-VN');

export default function Home({ leaderboard, platforms }: Props) {
    const [period, setPeriod] = useState<Period>('allTime');
    const rankings = leaderboard[period];

    return (
        <PublicLayout>
            <Head title="Trang chủ | Saffi" />
            <div className="mb-7">
                <LinkConverter enabled={platforms} />
            </div>
            <Card>
                <header className="mb-4 flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-3">
                    <h1 className="text-lg font-extrabold">🏆 Bảng Xếp Hạng</h1>
                    <Segmented<Period>
                        aria-label="Thời gian xếp hạng"
                        value={period}
                        onChange={setPeriod}
                        options={[
                            { label: 'Tất Cả', value: 'allTime' },
                            { label: 'Tháng Này', value: 'monthly' },
                        ]}
                    />
                </header>
                {rankings.length === 0 ? (
                    <Empty description="Chưa có dữ liệu thống kê cho bảng xếp hạng này." />
                ) : (
                    <ol className="space-y-2">
                        {rankings.map((entry, index) => (
                            <li
                                key={entry.userId}
                                className={`flex items-center justify-between gap-3 rounded-2xl border p-3 ${podium[index] ?? 'border-slate-100'}`}
                            >
                                <div className="flex min-w-0 items-center gap-3">
                                    <span className="shrink-0 font-black text-slate-700">#{index + 1}</span>
                                    <div className="min-w-0">
                                        <h2 className="truncate font-bold">{entry.name}</h2>
                                        <div className="mt-1 flex flex-wrap gap-y-1">
                                            <Tag color="green">{entry.totalOrders} đơn hoàn thành</Tag>
                                            {titles[period][index] && <Tag color="orange">{titles[period][index]}</Tag>}
                                        </div>
                                    </div>
                                </div>
                                <span className="shrink-0 text-sm font-extrabold tabular-nums">
                                    {currency.format(BigInt(entry.totalCommission))}đ
                                </span>
                            </li>
                        ))}
                    </ol>
                )}
            </Card>
        </PublicLayout>
    );
}
