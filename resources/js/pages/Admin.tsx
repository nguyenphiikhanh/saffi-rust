import { Head, Link, router } from '@inertiajs/react';
import { Button, ConfigProvider } from 'antd';
import {
    Analytics,
    Blacklist,
    CheckinAdmin,
    Dashboard,
    LinkHistory,
    OrderAdmin,
    Tools,
    Transactions,
    Users,
    Withdrawals,
} from '../components/AdminOperations';
import { EmailTemplates, GeneralSettings, PlatformSettings } from '../components/AdminSettings';

const pages = {
    '/admin': ['Tổng quan', Dashboard],
    '/admin/analytics': ['Thống kê', Analytics],
    '/admin/orders': ['Đơn hàng', OrderAdmin],
    '/admin/withdrawals': ['Rút tiền', Withdrawals],
    '/admin/users': ['Người dùng', Users],
    '/admin/blacklist': ['Danh sách ghim', Blacklist],
    '/admin/transaction-history': ['Lịch sử giao dịch', Transactions],
    '/admin/link-history': ['Lịch sử link', LinkHistory],
    '/admin/tools': ['Công cụ Affiliate', Tools],
    '/admin/checkin-gifts': ['Quà điểm danh', CheckinAdmin],
    '/admin/settings': ['Cài đặt chung', GeneralSettings],
    '/admin/settings/shopee': ['Shopee', () => <PlatformSettings platform="shopee" />],
    '/admin/settings/tiktok-shop': ['TikTok Shop', () => <PlatformSettings platform="tiktok" />],
    '/admin/settings/lazada': ['Lazada', () => <PlatformSettings platform="lazada" />],
    '/admin/settings/email-templates': ['Mẫu email', EmailTemplates],
} as const;

export default function Admin({ section, accountName }: { section: keyof typeof pages; accountName: string }) {
    const [title, Content] = pages[section] ?? pages['/admin'];
    return (
        <ConfigProvider theme={{ token: { colorPrimary: '#ee4d2d', borderRadius: 12 } }}>
            <Head title={`${title} | Saffi Admin`} />
            <div className="min-h-screen bg-slate-50 text-slate-900 lg:grid lg:grid-cols-[220px_minmax(0,1fr)]">
                <aside className="border-b border-slate-200 bg-white px-4 py-4 lg:border-r lg:border-b-0">
                    <Link href="/admin" className="mb-4 block text-lg font-black text-[#ee4d2d]">
                        Saffi Admin
                    </Link>
                    <nav aria-label="Quản trị" className="flex gap-2 overflow-x-auto lg:flex-col">
                        {Object.entries(pages).map(([url, [name]]) => (
                            <Link
                                key={url}
                                href={url}
                                aria-current={url === section ? 'page' : undefined}
                                className={`shrink-0 rounded-lg px-3 py-2 text-sm ${url === section ? 'bg-orange-50 font-bold text-orange-700' : 'text-slate-700 hover:bg-slate-50'}`}
                            >
                                {name}
                            </Link>
                        ))}
                    </nav>
                </aside>
                <main className="min-w-0 px-4 py-5 sm:px-7">
                    <header className="mb-5 flex flex-wrap items-center justify-between gap-3">
                        <h1 className="text-2xl font-black">{title}</h1>
                        <div className="flex items-center gap-3">
                            <span>{accountName}</span>
                            <Button onClick={() => router.post('/dang-xuat')}>Đăng xuất</Button>
                        </div>
                    </header>
                    <Content key={section} />
                </main>
            </div>
        </ConfigProvider>
    );
}
