import {
    AppstoreOutlined,
    BookOutlined,
    CloseOutlined,
    BankOutlined,
    DollarOutlined,
    GiftOutlined,
    HomeOutlined,
    LogoutOutlined,
    QuestionCircleOutlined,
    ShareAltOutlined,
    ShoppingCartOutlined,
    UserOutlined,
    WalletOutlined,
} from '@ant-design/icons';
import { Link, router, usePage } from '@inertiajs/react';
import { Avatar, Button, ConfigProvider, Drawer, Dropdown, Tag, Tooltip } from 'antd';
import viVN from 'antd/locale/vi_VN';
import { useState, type ReactNode } from 'react';
import MemberFooter from '../components/MemberFooter';
import useApi from '../lib/useApi';

type Props = { children: ReactNode; name?: string; logo?: string };
type Account = { name: string; email: string; image?: string; rank: string };
type Destination = { href: string; label: string; icon: ReactNode; iconColor?: string };

const home = { href: '/', label: 'Trang chủ', icon: <HomeOutlined /> };
const gifts = { href: '/qua-tang', label: 'Quà tặng', icon: <GiftOutlined /> };
const cashback = { href: '/hoan-tien', label: 'Hoàn tiền', icon: <DollarOutlined /> };
const orders = { href: '/don-hang', label: 'Đơn hàng', icon: <ShoppingCartOutlined /> };
const finance = {
    href: '/tai-chinh',
    label: 'Rút tiền',
    icon: <BankOutlined />,
    iconColor: 'bg-blue-100 text-blue-500 dark:bg-blue-950/50',
};
const referral = {
    href: '/gioi-thieu',
    label: 'Giới thiệu',
    icon: <ShareAltOutlined />,
    iconColor: 'bg-amber-100 text-amber-500 dark:bg-amber-950/50',
};
const profile = {
    href: '/ho-so',
    label: 'Hồ sơ',
    icon: <UserOutlined />,
    iconColor: 'bg-purple-100 text-indigo-500 dark:bg-purple-950/50',
};
const guide = {
    href: '/huong-dan',
    label: 'Hướng dẫn',
    icon: <BookOutlined />,
    iconColor: 'bg-emerald-100 text-emerald-500 dark:bg-emerald-950/50',
};
const support = {
    href: '/ho-tro',
    label: 'Hỗ trợ',
    icon: <QuestionCircleOutlined />,
    iconColor: 'bg-rose-100 text-rose-500 dark:bg-rose-950/50',
};

export function rankName(rank: string) {
    return { silver: 'Bạc', gold: 'Vàng', obsidian: 'Tinh Hoa' }[rank] ?? rank;
}

export default function PublicLayout({ children, name, logo }: Props) {
    const { props, url } = usePage<{
        siteBranding?: { site_name: string; logo_light: string; contact_email?: string; contact_zalo?: string };
        navigationAccount?: Account | null;
        navigationGiftsEnabled?: boolean;
    }>();
    const [moreOpen, setMoreOpen] = useState(false);
    const account = props.navigationAccount;
    const giftsEnabled = props.navigationGiftsEnabled ?? true;
    const title = name ?? props.siteBranding?.site_name ?? 'Saffi';
    const image = logo ?? props.siteBranding?.logo_light ?? '/saffi_logo.webp';
    const current = url.split('?')[0];
    const desktop: Destination[] = [
        home,
        ...(giftsEnabled ? [gifts] : []),
        cashback,
        orders,
        finance,
        referral,
        guide,
        support,
    ];
    const more = [referral, ...(giftsEnabled ? [{ ...finance, label: 'Ví & Rút tiền' }] : []), profile, guide, support];
    const mobile = [
        home,
        giftsEnabled ? gifts : { ...finance, label: 'Ví', icon: <WalletOutlined /> },
        cashback,
        orders,
    ];
    const moreActive = more.some(({ href }) => href === current);
    const email = props.siteBranding?.contact_email;
    const zalo = props.siteBranding?.contact_zalo;
    const checkin = useApi<{ checked_in_today: boolean }>(
        account && giftsEnabled && current !== gifts.href ? '/spoint/status' : null,
    );
    const showGiftDot = checkin.data?.checked_in_today === false;
    const rankImage = account?.rank === 'gold' || account?.rank === 'obsidian' ? account.rank : 'silver';

    return (
        <ConfigProvider
            locale={viVN}
            theme={{
                token: {
                    colorPrimary: '#ee4d2d',
                    borderRadius: 8,
                    borderRadiusLG: 12,
                    fontFamily: 'Roboto, system-ui, sans-serif',
                },
            }}
        >
            <div className="member-layout flex min-h-screen min-w-0 flex-col bg-slate-50 text-slate-900 dark:bg-slate-950 dark:text-slate-100">
                <header className="sticky top-0 z-50 border-b border-slate-200/80 bg-white/85 shadow-[0_1px_2px_rgba(0,0,0,0.03)] backdrop-blur-md dark:border-slate-800 dark:bg-slate-900/85">
                    <div className="mx-auto flex h-16 max-w-[1280px] items-center justify-between gap-4 px-4">
                        <Link href="/" aria-label={title} className="flex shrink-0 items-center gap-1.5">
                            <img className="h-9 w-auto max-w-28 object-contain" src={image} alt={title} />
                            <Tag
                                color="orange"
                                variant="filled"
                                className="m-0 border-0 px-1.5 py-0.5 text-[8px] font-extrabold tracking-widest sm:text-[9px]"
                            >
                                SMART SHOPPING
                            </Tag>
                        </Link>
                        <nav
                            aria-label="Điều hướng chính"
                            className="hidden h-full min-w-0 flex-1 items-center text-slate-500 lg:flex lg:pl-2 xl:pl-4"
                        >
                            {desktop.map(({ href, label, icon }) => (
                                <Tooltip
                                    key={href}
                                    title={href === referral.href ? 'Giới thiệu nhận thưởng' : label}
                                    placement="bottom"
                                    color="black"
                                >
                                    <Link
                                        href={href}
                                        aria-label={label}
                                        aria-current={current === href ? 'page' : undefined}
                                        className="group flex h-full items-center px-1.5 xl:px-3"
                                    >
                                        <span
                                            className={`relative flex size-11 items-center justify-center rounded-full text-xl transition-colors ${current === href ? 'bg-orange-100 text-[#ee4d2d] dark:bg-orange-950/50' : 'group-hover:bg-slate-100 group-hover:text-[#ee4d2d] dark:group-hover:bg-slate-800'}`}
                                        >
                                            <span
                                                className={`inline-flex items-center transition-transform group-hover:scale-110 ${href === cashback.href && current !== href ? 'member-cashback-icon text-[#ee4d2d] drop-shadow-[0_0_8px_rgba(238,77,45,0.4)]' : ''}`}
                                            >
                                                {icon}
                                            </span>
                                            {href === gifts.href && showGiftDot && (
                                                <GiftDot className="top-1 right-1" />
                                            )}
                                        </span>
                                    </Link>
                                </Tooltip>
                            ))}
                        </nav>
                        {account ? (
                            <div className="flex min-w-0 items-center gap-3">
                                <div className="hidden shrink-0 md:block">
                                    <Tag
                                        className="m-0 rounded-full border-0 px-2 py-1 font-bold shadow-sm"
                                        color={
                                            account.rank === 'gold'
                                                ? 'gold'
                                                : account.rank === 'obsidian'
                                                  ? 'purple'
                                                  : 'default'
                                        }
                                    >
                                        <span className="inline-flex items-center gap-1 whitespace-nowrap align-middle">
                                            <img
                                                src={`/saffi_${rankImage}.webp`}
                                                alt=""
                                                className="size-3.5 shrink-0 object-contain"
                                            />
                                            <span>{rankName(account.rank)}</span>
                                        </span>
                                    </Tag>
                                </div>
                                <Dropdown
                                    trigger={['click']}
                                    placement="bottomRight"
                                    menu={{
                                        items: [
                                            {
                                                key: 'account',
                                                type: 'group',
                                                label: (
                                                    <div className="max-w-56">
                                                        <strong className="block truncate !font-bold text-slate-800 dark:text-slate-100">
                                                            {account.name}
                                                        </strong>
                                                        <span className="block truncate text-xs">{account.email}</span>
                                                    </div>
                                                ),
                                            },
                                            {
                                                key: profile.href,
                                                icon: profile.icon,
                                                label: <Link href={profile.href}>Hồ sơ cá nhân</Link>,
                                            },
                                            {
                                                key: referral.href,
                                                icon: referral.icon,
                                                label: <Link href={referral.href}>Mời bạn nhận thưởng</Link>,
                                            },
                                            {
                                                key: finance.href,
                                                icon: finance.icon,
                                                label: <Link href={finance.href}>Rút tiền</Link>,
                                            },
                                            { type: 'divider' },
                                            {
                                                key: 'logout',
                                                icon: <LogoutOutlined />,
                                                label: 'Đăng xuất',
                                                danger: true,
                                                onClick: () => router.post('/dang-xuat'),
                                            },
                                        ],
                                    }}
                                >
                                    <button
                                        type="button"
                                        aria-label="Menu tài khoản"
                                        className="flex min-w-0 cursor-pointer items-center gap-2 rounded-full border border-slate-200 bg-white p-1.5 text-slate-700 shadow-sm hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                                    >
                                        <span className="hidden max-w-36 truncate pl-2 text-xs font-bold sm:block">
                                            {account.name}
                                        </span>
                                        <Avatar
                                            size={32}
                                            src={account.image}
                                            className="shrink-0 bg-indigo-500 font-bold"
                                        >
                                            {account.name.charAt(0).toUpperCase()}
                                        </Avatar>
                                    </button>
                                </Dropdown>
                            </div>
                        ) : (
                            <Button type="primary" onClick={() => router.visit('/dang-nhap')}>
                                Đăng nhập
                            </Button>
                        )}
                    </div>
                </header>

                <main className="mx-auto w-full min-w-0 max-w-[1280px] flex-1 px-3 pt-3 pb-2 sm:px-6 sm:py-6 lg:px-8">
                    {children}
                </main>

                <MemberFooter
                    title={title}
                    image={image}
                    email={email}
                    zalo={zalo}
                    links={[cashback, orders, finance, guide]}
                />

                <nav
                    aria-label="Điều hướng di động"
                    className="fixed inset-x-0 bottom-0 z-40 border-t border-slate-200 bg-white/95 pb-[env(safe-area-inset-bottom)] shadow-[0_-4px_25px_rgba(0,0,0,0.08)] backdrop-blur-md dark:border-slate-800 dark:bg-slate-900/95 lg:hidden"
                >
                    <div className="grid h-[60px] grid-cols-5 px-1">
                        {mobile.map(({ href, label, icon }) => (
                            <Link
                                key={href}
                                href={href}
                                aria-current={current === href ? 'page' : undefined}
                                className={`relative flex min-w-0 flex-col items-center justify-center gap-1 text-[9.5px] font-extrabold ${current === href ? 'text-[#ee4d2d]' : 'text-slate-500 dark:text-slate-400'}`}
                            >
                                <span
                                    className={
                                        href === cashback.href
                                            ? 'absolute -top-3 flex size-12 items-center justify-center rounded-full border-2 border-white bg-gradient-to-tr from-[#ee4d2d] via-orange-500 to-rose-500 text-xl text-white shadow-lg shadow-rose-500/35 transition-transform active:scale-95 dark:border-slate-900'
                                            : `relative text-xl leading-none ${current === href ? 'scale-110' : ''}`
                                    }
                                >
                                    {icon}
                                    {href === gifts.href && showGiftDot && <GiftDot className="-top-1 -right-1.5" />}
                                </span>
                                <span className={href === cashback.href ? 'mt-6' : undefined}>{label}</span>
                            </Link>
                        ))}
                        <button
                            type="button"
                            aria-expanded={moreOpen}
                            aria-haspopup="dialog"
                            onClick={() => setMoreOpen(true)}
                            className={`flex cursor-pointer flex-col items-center justify-center gap-1 text-[9.5px] font-extrabold ${moreActive ? 'text-[#ee4d2d]' : 'text-slate-500 dark:text-slate-400'}`}
                        >
                            <span className="relative text-xl leading-none">
                                <AppstoreOutlined className={moreActive ? 'scale-110' : ''} />
                                {moreActive && (
                                    <span
                                        className="absolute -top-0.5 -right-1 size-2 rounded-full bg-[#ee4d2d]"
                                        aria-hidden="true"
                                    />
                                )}
                            </span>
                            Thêm
                        </button>
                    </div>
                </nav>

                <Drawer
                    aria-label="Danh mục mở rộng"
                    closable={false}
                    placement="bottom"
                    size="auto"
                    open={moreOpen}
                    onClose={() => setMoreOpen(false)}
                    styles={{ body: { padding: 0 }, section: { borderRadius: '24px 24px 0 0', overflow: 'hidden' } }}
                >
                    <div className="rounded-t-3xl border-t border-slate-200 bg-white px-4 pt-4 pb-[calc(16px+env(safe-area-inset-bottom))] dark:border-slate-800 dark:bg-slate-900">
                        <div className="mb-5 flex items-center justify-between border-b border-slate-100 pb-4 dark:border-slate-800">
                            <div className="flex items-center gap-2">
                                <AppstoreOutlined className="text-lg text-[#ee4d2d]" />
                                <h2 className="text-base font-black text-slate-800 dark:text-slate-100">
                                    Danh Mục Mở Rộng
                                </h2>
                            </div>
                            <button
                                type="button"
                                aria-label="Đóng danh mục"
                                onClick={() => setMoreOpen(false)}
                                className="flex size-8 cursor-pointer items-center justify-center rounded-full bg-slate-100 text-sm text-slate-500 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700"
                            >
                                <CloseOutlined />
                            </button>
                        </div>
                        <div className="grid grid-cols-4 gap-2 py-2 min-[390px]:gap-4">
                            {more.map(({ href, label, icon, iconColor }) => (
                                <Link
                                    key={href}
                                    href={href}
                                    onClick={() => setMoreOpen(false)}
                                    aria-current={current === href ? 'page' : undefined}
                                    className={`group flex min-w-0 flex-col items-center gap-2 rounded-2xl border px-1 py-3 text-center text-xs font-bold transition-colors min-[390px]:p-3 ${current === href ? 'border-[#ee4d2d] bg-orange-50 text-[#ee4d2d] dark:bg-orange-950/40' : 'border-transparent bg-slate-50 text-slate-700 hover:bg-orange-50 dark:bg-slate-800/60 dark:text-slate-200 dark:hover:bg-orange-950/30'}`}
                                >
                                    <span
                                        className={`flex size-11 shrink-0 items-center justify-center rounded-xl text-xl transition-transform group-hover:scale-110 ${iconColor}`}
                                    >
                                        {icon}
                                    </span>
                                    <span className="wrap-anywhere">{label}</span>
                                </Link>
                            ))}
                        </div>
                    </div>
                </Drawer>
            </div>
        </ConfigProvider>
    );
}

function GiftDot({ className }: { className: string }) {
    return (
        <span
            className={`absolute size-2.5 animate-pulse rounded-full border-2 border-white bg-rose-500 motion-reduce:animate-none dark:border-slate-900 ${className}`}
            aria-label="Chưa điểm danh hôm nay"
        />
    );
}
