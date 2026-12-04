import { GlobalOutlined, InboxOutlined, MailOutlined, ShoppingCartOutlined } from '@ant-design/icons';
import { Head, Link } from '@inertiajs/react';
import { lazy, Suspense, type ReactNode } from 'react';
import { Skeleton } from 'antd';
import AdminLayout from '../layouts/AdminLayout';
import Dashboard from '../components/AdminDashboard';
import Blacklist from '../components/AdminBlacklist';
import CheckinAdmin from '../components/AdminCheckinGifts';
import LinkHistory from '../components/AdminLinkHistory';
import OrderAdmin from '../components/AdminOrders';
import Transactions from '../components/AdminTransactionHistory';
import Users from '../components/AdminUsers';
import Withdrawals from '../components/AdminWithdrawals';
import Tools from '../components/AdminTools';
import { GeneralSettings, PlatformSettings } from '../components/AdminSettings';

const EmailTemplates = lazy(() => import('../components/AdminEmailTemplates'));
const Analytics = lazy(() => import('../components/AdminAnalytics'));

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

const settingsLinks = [
    { href: '/admin/settings', label: 'Cấu hình chung', icon: <GlobalOutlined /> },
    { href: '/admin/settings/shopee', label: 'Cấu hình hoàn tiền Shopee', icon: <InboxOutlined /> },
    { href: '/admin/settings/tiktok-shop', label: 'Cấu hình hoàn tiền TikTok Shop', icon: <ShoppingCartOutlined /> },
    { href: '/admin/settings/lazada', label: 'Cấu hình hoàn tiền Lazada', icon: <InboxOutlined /> },
    { href: '/admin/settings/email-templates', label: 'Cấu hình Email', icon: <MailOutlined /> },
];

export default function Admin({ section, accountName }: { section: keyof typeof pages; accountName: string }) {
    const [title, Content] = pages[section] ?? pages['/admin'];
    return (
        <AdminLayout section={section} accountName={accountName}>
            <Head title={`${title} | Saffi Admin`} />
            {section === '/admin/analytics' ? (
                <Suspense fallback={<Skeleton active />}>
                    <Analytics />
                </Suspense>
            ) : section.startsWith('/admin/settings') ? (
                <SettingsLayout section={section}>
                    <Suspense fallback={<Skeleton active />}>
                        <Content key={section} />
                    </Suspense>
                </SettingsLayout>
            ) : (
                <>
                    {section !== '/admin' &&
                        section !== '/admin/orders' &&
                        section !== '/admin/withdrawals' &&
                        section !== '/admin/checkin-gifts' &&
                        section !== '/admin/users' &&
                        section !== '/admin/blacklist' &&
                        section !== '/admin/transaction-history' &&
                        section !== '/admin/link-history' &&
                        section !== '/admin/tools' && (
                            <h1 className="mb-5 text-2xl font-black tracking-tight">{title}</h1>
                        )}
                    <Content key={section} />
                </>
            )}
        </AdminLayout>
    );
}

function SettingsLayout({ section, children }: { section: string; children: ReactNode }) {
    return (
        <div className="pb-12">
            <header className="mb-6">
                <h1 className="text-2xl font-black tracking-tight">Cài đặt website</h1>
                <p className="mt-1 text-sm text-slate-500">Cấu hình tham số vận hành và các nền tảng hoàn tiền.</p>
            </header>
            <div className="grid min-w-0 overflow-hidden rounded-[18px] border border-slate-200 bg-white shadow-sm lg:h-[calc(100dvh-184px)] lg:min-h-[520px] lg:grid-cols-[minmax(220px,28%)_minmax(0,1fr)] xl:grid-cols-[310px_minmax(0,1fr)] dark:border-slate-800 dark:bg-slate-900">
                <nav
                    aria-label="Danh mục cài đặt"
                    className="flex min-w-0 overflow-x-auto border-b border-slate-200 bg-slate-50/55 lg:block lg:overflow-y-auto lg:border-r lg:border-b-0 dark:border-slate-800 dark:bg-slate-950/25"
                >
                    {settingsLinks.map(({ href, label, icon }) => (
                        <Link
                            key={href}
                            href={href}
                            preserveState
                            aria-current={href === section ? 'page' : undefined}
                            className={`relative flex shrink-0 items-center gap-3 px-4 py-4 text-[13px] font-bold lg:min-h-[72px] lg:px-6 ${href === section ? 'border-b-2 border-[#ee4d2d] bg-white text-[#ee4d2d] lg:border-r-[3px] lg:border-b-0 dark:bg-slate-900' : 'text-slate-500 hover:bg-white hover:text-[#ee4d2d] dark:hover:bg-slate-900'}`}
                        >
                            <span className="shrink-0 text-lg">{icon}</span>
                            <span>{label}</span>
                        </Link>
                    ))}
                </nav>
                <section className="min-h-0 min-w-0 p-4 sm:p-5 lg:overflow-y-auto lg:p-7">{children}</section>
            </div>
        </div>
    );
}
