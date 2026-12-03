import { Head, router } from '@inertiajs/react';
import { Avatar, Button, Card, Table, Tag, message } from 'antd';
import type { TableColumnsType } from 'antd';
import PublicLayout from '../layouts/PublicLayout';

type Summary = {
    commission_rate: number;
    valid_days: number;
};

type ReferralRow = {
    id: number;
    name: string;
    email: string;
    image?: string;
    registered_at: string;
    expires_at: string;
    is_active: boolean;
    days_remaining: number;
    completed_orders_count: number;
};

type Props = {
    summary: Summary;
    referrals: { data: ReferralRow[]; current_page: number; per_page: number; total: number };
    referralLink: string;
};

function formatDate(value: string) {
    return value.slice(0, 10).split('-').reverse().join('/');
}

export default function Referral({ summary, referrals, referralLink }: Props) {
    const [notice, holder] = message.useMessage();

    async function copy(value: string, label: string) {
        try {
            await navigator.clipboard.writeText(value);
            void notice.success(`Đã sao chép ${label}!`);
        } catch {
            void notice.error('Không thể sao chép. Hãy chọn và sao chép thủ công.');
        }
    }

    const columns: TableColumnsType<ReferralRow> = [
        {
            title: 'STT',
            key: 'position',
            width: 65,
            render: (_value, _row, index) => (referrals.current_page - 1) * referrals.per_page + index + 1,
        },
        {
            title: 'Thành viên',
            key: 'member',
            render: (_value, row) => (
                <div className="flex items-center gap-3">
                    <Avatar src={row.image}>{row.name.charAt(0)}</Avatar>
                    <div>
                        <div className="font-semibold">{row.name}</div>
                        <div className="text-xs text-slate-500">{row.email}</div>
                    </div>
                </div>
            ),
        },
        {
            title: 'Ngày đăng ký',
            dataIndex: 'registered_at',
            render: (date: string) => formatDate(date),
        },
        {
            title: 'Thời hạn',
            key: 'expiry',
            render: (_value, row) => (
                <div title={formatDate(row.expires_at)}>
                    <Tag color={row.is_active ? 'green' : 'default'}>
                        {row.is_active ? `Còn ${row.days_remaining} ngày` : 'Hết hạn'}
                    </Tag>
                </div>
            ),
        },
        { title: 'Đơn hoàn thành', dataIndex: 'completed_orders_count', align: 'right' },
    ];

    return (
        <PublicLayout>
            <Head title="Giới thiệu nhận thưởng | Saffi" />
            {holder}
            <div className="mx-auto min-w-0 max-w-6xl space-y-4 sm:space-y-6">
                <section className="grid gap-6 rounded-3xl bg-gradient-to-br from-[#ee4d2d] to-orange-600 p-6 text-white sm:p-8 lg:grid-cols-2">
                    <div className="space-y-3">
                        <h1 className="text-3xl font-black sm:text-4xl">Giới Thiệu Ngay · Nhận Quà Liền Tay</h1>
                        <p>Chia sẻ liên kết với bạn bè để nhận thưởng khi họ mua sắm qua Saffi.</p>
                        <div className="flex flex-wrap gap-2">
                            <span className="rounded-lg bg-black/20 px-3 py-1">+5 S-Point cho đơn đầu tiên</span>
                            <span className="rounded-lg bg-black/20 px-3 py-1">
                                {summary.commission_rate}% hoa hồng trong {summary.valid_days} ngày
                            </span>
                        </div>
                    </div>
                    <div className="space-y-3 rounded-2xl bg-white/15 p-4">
                        <h2 className="font-semibold">Liên kết giới thiệu của bạn</h2>
                        <div className="select-all break-all rounded-xl bg-black/20 p-3 font-mono text-sm">
                            {referralLink}
                        </div>
                        <Button block onClick={() => void copy(referralLink, 'liên kết giới thiệu')}>
                            Sao chép liên kết giới thiệu
                        </Button>
                    </div>
                </section>

                <section aria-labelledby="how-referrals-work" className="space-y-3">
                    <h2 id="how-referrals-work" className="text-xl font-bold">
                        Cách giới thiệu nhận thưởng
                    </h2>
                    <div className="grid gap-3 md:grid-cols-3">
                        <Card title="1. Chia sẻ liên kết">Gửi liên kết giới thiệu cho bạn bè.</Card>
                        <Card title="2. Bạn bè đăng ký">Bạn bè mở liên kết, tạo tài khoản và mua sắm qua Saffi.</Card>
                        <Card title="3. Nhận thưởng">Đơn hàng đầu tiên hoàn thành sẽ được xét thưởng S-Point.</Card>
                    </div>
                </section>

                <Card title="Quy tắc nhận thưởng">
                    <ul className="list-disc space-y-2 pl-5">
                        <li>Bạn và người được giới thiệu nhận 5 S-Point khi đơn hàng đầu tiên hoàn thành.</li>
                        <li>
                            Trong {summary.valid_days} ngày, bạn nhận {summary.commission_rate}% hoa hồng thực nhận từ
                            đơn hoàn thành của người được giới thiệu.
                        </li>
                        <li>Người được giới thiệu vẫn nhận đủ hoa hồng cá nhân.</li>
                        <li>Hoa hồng giới thiệu được cộng vào ví khi đơn hàng được xác nhận hoàn thành.</li>
                    </ul>
                </Card>

                <Card title="Danh sách người được giới thiệu">
                    <Table
                        rowKey="id"
                        columns={columns}
                        dataSource={referrals.data}
                        scroll={{ x: 640 }}
                        locale={{ emptyText: 'Bạn chưa giới thiệu thành viên nào.' }}
                        pagination={{
                            current: referrals.current_page,
                            pageSize: referrals.per_page,
                            total: referrals.total,
                            showSizeChanger: false,
                            onChange: (page) => router.get('/gioi-thieu', { page }, { preserveScroll: true }),
                        }}
                    />
                </Card>
            </div>
        </PublicLayout>
    );
}
