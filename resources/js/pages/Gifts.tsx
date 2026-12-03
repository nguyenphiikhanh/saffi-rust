import { Head } from '@inertiajs/react';
import { Alert, Button, Card, Form, InputNumber, Statistic, Table, Tabs, Tag, message } from 'antd';
import { useEffect, useRef, useState } from 'react';
import PublicLayout from '../layouts/PublicLayout';
import { dateText, errorText, sessionApi, vnd } from '../lib/sessionApi';
import type { PageData } from '../lib/sessionApi';
import useApi from '../lib/useApi';

type Status = {
    spoint_balance: number;
    spoint_total: number;
    spoint_streak: number;
    checked_in_today: boolean;
    first_checkin_points: number;
    turnstile_site_key?: string;
    early_birds_today: { id: number; user?: { name: string }; early_bird_points: number }[];
    exchange_options: { points: number; amount_vnd: number }[];
};
type Ledger = { id: number; description: string; points: number; amount_vnd: number; created_at: string };
type Ranked = { id: number; name: string; spoint_total: number };
type Turnstile = {
    render(
        element: HTMLElement,
        options: {
            sitekey: string;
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
    const [tab, setTab] = useState('history');
    const [page, setPage] = useState(1);
    const [token, setToken] = useState('');
    const [captchaError, setCaptchaError] = useState(false);
    const [busy, setBusy] = useState(false);
    const [notice, holder] = message.useMessage();
    const status = useApi<Status>('/spoint/status');
    const board = useApi<Ranked[]>('/spoint/leaderboard');
    const history = useApi<PageData<Ledger>>(tab === 'ranking' ? null : `/spoint/${tab}?page=${page}`);
    const siteKey = status.data?.turnstile_site_key;
    const target = useRef<HTMLDivElement>(null);
    const widget = useRef<string | null>(null);

    useEffect(() => {
        if (!siteKey || status.data?.checked_in_today) return;
        let active = true;
        function render() {
            const api = captcha();
            if (!active || !api || !target.current) return;
            widget.current = api.render(target.current, {
                sitekey: siteKey!,
                callback: setToken,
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
            if (page === 1) history.reload();
            else setPage(1);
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

    return (
        <PublicLayout>
            <Head title="Điểm danh nhận quà | Saffi" />
            {holder}
            <div className="mx-auto max-w-6xl space-y-5">
                {status.error && <Alert type="error" title={status.error} />}
                <Card className="border-orange-100 bg-orange-50" title="Điểm danh nhận quà" loading={status.loading}>
                    <div className="mb-4 grid grid-cols-2 gap-3">
                        <Statistic title="S-Point khả dụng" value={status.data?.spoint_balance ?? 0} />
                        <Statistic title="Chuỗi điểm danh" value={status.data?.spoint_streak ?? 0} suffix="/ 5" />
                    </div>
                    <p className="mb-3">
                        Điểm danh đầu tiên trong ngày nhận thêm {status.data?.first_checkin_points ?? 0} S-Point.
                    </p>
                    {status.data?.early_birds_today.map((bird) => (
                        <Tag key={bird.id} color="gold">
                            {bird.user?.name} · +{bird.early_bird_points} S-Point
                        </Tag>
                    ))}
                    <div ref={target} className="my-2" />
                    {captchaError && <Alert type="error" title="Không tải được xác thực Turnstile." />}
                    <Button
                        type="primary"
                        loading={busy}
                        disabled={!status.data || status.data.checked_in_today || Boolean(siteKey && !token)}
                        onClick={() =>
                            void action('/spoint/checkin', { turnstile_token: token }, 'Điểm danh thành công!')
                        }
                    >
                        {status.data?.checked_in_today ? 'Đã điểm danh hôm nay' : 'Điểm danh ngay'}
                    </Button>
                </Card>
                <div className="grid min-w-0 items-start gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(0,2fr)]">
                    <Card className="min-w-0" title="Đổi S-Point sang tiền hoàn" loading={status.loading}>
                        <div className="mb-3 flex flex-wrap gap-2">
                            {status.data?.exchange_options.map((option, index) => (
                                <Tag key={index}>
                                    {option.points} điểm · {vnd.format(option.amount_vnd)}
                                </Tag>
                            ))}
                        </div>
                        <Form
                            layout="vertical"
                            onFinish={(values) => action('/spoint/exchange', values, 'Đã quy đổi S-Point vào ví.')}
                        >
                            <Form.Item
                                label="S-Point"
                                name="points"
                                rules={[
                                    {
                                        required: true,
                                        type: 'number',
                                        min: status.data?.exchange_options[0]?.points ?? 6,
                                    },
                                ]}
                            >
                                <InputNumber precision={0} min={status.data?.exchange_options[0]?.points ?? 6} />
                            </Form.Item>
                            <Button htmlType="submit" type="primary" loading={busy} disabled={!status.data}>
                                Quy đổi
                            </Button>
                        </Form>
                    </Card>
                    <Card className="min-w-0">
                        <Tabs
                            activeKey={tab}
                            onChange={(key) => {
                                setTab(key);
                                setPage(1);
                            }}
                            items={[
                                { key: 'history', label: 'Lịch sử tích điểm' },
                                { key: 'exchanges', label: 'Lịch sử quy đổi' },
                                { key: 'ranking', label: 'Bảng xếp hạng' },
                            ]}
                        />
                        {tab === 'ranking' ? (
                            <Table<Ranked>
                                rowKey="id"
                                pagination={false}
                                dataSource={board.data ?? []}
                                loading={board.loading}
                                columns={[
                                    { title: 'Thành viên', dataIndex: 'name' },
                                    { title: 'Tổng S-Point', dataIndex: 'spoint_total' },
                                ]}
                            />
                        ) : (
                            <Table<Ledger>
                                rowKey="id"
                                loading={history.loading}
                                dataSource={history.data?.data ?? []}
                                scroll={{ x: 520 }}
                                pagination={{
                                    current: page,
                                    total: history.data?.total ?? 0,
                                    pageSize: 15,
                                    showSizeChanger: false,
                                    onChange: setPage,
                                }}
                                columns={[
                                    { title: 'Giao dịch', dataIndex: 'description' },
                                    { title: 'Điểm', dataIndex: 'points' },
                                    {
                                        title: 'Số tiền',
                                        render: (_, item) => (item.amount_vnd ? vnd.format(item.amount_vnd) : '—'),
                                    },
                                    { title: 'Thời gian', render: (_, item) => dateText(item.created_at) },
                                ]}
                            />
                        )}
                        {(tab === 'ranking' ? board.error : history.error) && (
                            <Alert type="error" title={tab === 'ranking' ? board.error : history.error} />
                        )}
                    </Card>
                </div>
            </div>
        </PublicLayout>
    );
}
