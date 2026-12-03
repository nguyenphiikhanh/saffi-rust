import { CheckOutlined } from '@ant-design/icons';
import { useState } from 'react';
import '../../css/home-leaderboard.css';

type Period = 'allTime' | 'monthly';

type Ranking = {
    userId: number;
    name: string;
    totalOrders: number;
    totalCommission: string;
};

export type Rankings = Record<Period, Ranking[]>;

const periods = [
    { key: 'allTime', label: 'Tất Cả' },
    { key: 'monthly', label: 'Tháng Này' },
] as const;

const podium = [
    { tone: 'gold', emoji: '👑', ornament: '✨', allTime: 'Huyền Thoại Tích Lũy', monthly: 'Chiến Thần Chốt Đơn' },
    { tone: 'silver', emoji: '🥈', ornament: '🌿', allTime: 'Triệu Phú Saffi', monthly: 'Bậc Thầy Săn Deal' },
    { tone: 'bronze', emoji: '🥉', ornament: '🌿', allTime: 'Chuyên Gia Tiết Kiệm', monthly: 'Tay Đua Hoàn Tiền' },
] as const;

const currency = new Intl.NumberFormat('vi-VN');

export default function HomeLeaderboard({ rankings }: { rankings: Rankings }) {
    const [period, setPeriod] = useState<Period>('allTime');
    const entries = rankings[period];

    return (
        <section className="leaderboard-section min-w-0" aria-labelledby="home-leaderboard-title">
            <div className="leaderboard-card">
                <header className="leaderboard-header">
                    <h2 className="leaderboard-title" id="home-leaderboard-title">
                        🏆 Bảng Xếp Hạng
                    </h2>
                    <div className="leaderboard-tabs" role="group" aria-label="Thời gian xếp hạng">
                        {periods.map(({ key, label }) => (
                            <button
                                key={key}
                                type="button"
                                aria-pressed={period === key}
                                onClick={() => setPeriod(key)}
                                className={`leaderboard-tab ${period === key ? 'leaderboard-tab--active' : ''}`}
                            >
                                {label}
                            </button>
                        ))}
                    </div>
                </header>

                {entries.length ? (
                    <ol className="leaderboard-list">
                        {entries.map((entry, index) => {
                            const place = podium[index];
                            const ornament = index === 0 ? 'rank-sparkle' : 'rank-leaf';
                            return (
                                <li
                                    key={entry.userId}
                                    className={`leaderboard-row leaderboard-row--${place?.tone ?? 'normal'}`}
                                >
                                    {place && (
                                        <div className={`leaderboard-ribbon leaderboard-ribbon--${place.tone}`}>
                                            <span aria-hidden="true">{place.emoji}</span>
                                            {place[period]}
                                        </div>
                                    )}
                                    <div
                                        className={`leaderboard-row-left ${place ? 'leaderboard-row-left--ribbon' : ''}`}
                                    >
                                        <div className="leaderboard-rank-num">
                                            {place ? (
                                                <div className="rank-num">
                                                    <span className={ornament} aria-hidden="true">
                                                        {place.ornament}
                                                    </span>
                                                    <span className={`rank-num-text rank-num-text--${place.tone}`}>
                                                        #{index + 1}
                                                    </span>
                                                    <span
                                                        className={`${ornament} ${ornament}--flip`}
                                                        aria-hidden="true"
                                                    >
                                                        {place.ornament}
                                                    </span>
                                                </div>
                                            ) : (
                                                <span className="rank-num-plain">#{index + 1}</span>
                                            )}
                                        </div>
                                        <div className="leaderboard-user-info">
                                            <h3 className="leaderboard-user-name">{entry.name}</h3>
                                            <div className="mt-1 flex items-center gap-2">
                                                <span className="leaderboard-user-orders">
                                                    {entry.totalOrders} đơn hoàn thành
                                                </span>
                                            </div>
                                        </div>
                                    </div>
                                    <div className="leaderboard-commission">
                                        <div className="leaderboard-check-icon" aria-hidden="true">
                                            <CheckOutlined className="text-xs" />
                                        </div>
                                        <div className="leaderboard-commission-amount">
                                            {currency.format(BigInt(entry.totalCommission))}đ
                                        </div>
                                    </div>
                                </li>
                            );
                        })}
                    </ol>
                ) : (
                    <div className="leaderboard-empty">
                        <div className="leaderboard-empty-icon" aria-hidden="true">
                            🏃
                        </div>
                        Chưa có dữ liệu thống kê cho bảng xếp hạng này.
                    </div>
                )}
            </div>
        </section>
    );
}
