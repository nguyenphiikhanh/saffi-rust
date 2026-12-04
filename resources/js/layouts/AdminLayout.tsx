import {
    DashboardOutlined,
    GiftOutlined,
    HistoryOutlined,
    LineChartOutlined,
    LinkOutlined,
    LogoutOutlined,
    MenuFoldOutlined,
    MenuUnfoldOutlined,
    PushpinOutlined,
    SettingOutlined,
    ShoppingCartOutlined,
    TeamOutlined,
    ToolOutlined,
    UserOutlined,
    WalletOutlined,
} from '@ant-design/icons';
import { Link, router, usePage } from '@inertiajs/react';
import { Avatar, Button, ConfigProvider, Drawer, Grid, Menu } from 'antd';
import type { MenuProps } from 'antd';
import viVN from 'antd/locale/vi_VN';
import { useLayoutEffect, useState, type ReactNode } from 'react';

const items: MenuProps['items'] = [
    { key: '/admin', icon: <DashboardOutlined />, label: 'Tổng quan' },
    { key: '/admin/analytics', icon: <LineChartOutlined />, label: 'Thống kê' },
    { key: '/admin/orders', icon: <ShoppingCartOutlined />, label: 'Đơn hàng' },
    { key: '/admin/withdrawals', icon: <WalletOutlined />, label: 'Rút tiền' },
    { key: '/admin/checkin-gifts', icon: <GiftOutlined />, label: 'Quà điểm danh' },
    {
        key: 'users',
        icon: <TeamOutlined />,
        label: 'Người dùng',
        children: [
            { key: '/admin/users', icon: <UserOutlined />, label: 'Tất cả' },
            { key: '/admin/blacklist', icon: <PushpinOutlined />, label: 'Danh sách ghim' },
        ],
    },
    { key: '/admin/transaction-history', icon: <HistoryOutlined />, label: 'Lịch sử giao dịch' },
    { key: '/admin/link-history', icon: <LinkOutlined />, label: 'Lịch sử tạo Link' },
    { key: '/admin/tools', icon: <ToolOutlined />, label: 'Công cụ' },
    { key: '/admin/settings', icon: <SettingOutlined />, label: 'Cấu hình hệ thống' },
    { type: 'divider' },
    { key: 'logout', icon: <LogoutOutlined />, label: 'Đăng xuất', danger: true },
];

const sidebarStorageKey = 'saffi_admin_sidebar_collapsed';

type Props = { section: string; accountName: string; children: ReactNode };

export default function AdminLayout({ section, accountName, children }: Props) {
    const { siteBranding, navigationAccount } = usePage<{
        siteBranding?: { site_name: string; favicon: string };
        navigationAccount?: { image?: string };
    }>().props;
    const screens = Grid.useBreakpoint();
    const [desktopCollapsed, setDesktopCollapsed] = useState<boolean>();
    const [mobileOpen, setMobileOpen] = useState(false);
    const peopleSection = section === '/admin/users' || section === '/admin/blacklist';
    const [openKeys, setOpenKeys] = useState<string[]>();
    const collapsed = desktopCollapsed ?? screens.lg === false;
    const settings = section.startsWith('/admin/settings');
    const name = siteBranding?.site_name ?? 'Saffi';

    useLayoutEffect(() => {
        try {
            const saved = window.localStorage.getItem(sidebarStorageKey);
            if (saved === 'true' || saved === 'false') setDesktopCollapsed(saved === 'true');
        } catch {
            // Use the responsive default when browser storage is unavailable.
        }
    }, []);

    function toggleSidebar() {
        const next = !collapsed;
        setDesktopCollapsed(next);
        try {
            window.localStorage.setItem(sidebarStorageKey, String(next));
        } catch {
            // The sidebar still works for the current page.
        }
    }

    const select: MenuProps['onClick'] = ({ key }) => {
        setMobileOpen(false);
        if (key === 'logout') {
            router.post('/dang-xuat');
        } else {
            if (key === '/admin/users' || key === '/admin/blacklist') setOpenKeys(['users']);
            router.visit(key, { preserveState: true });
        }
    };

    function brand(compact: boolean) {
        return (
            <Link
                href="/admin"
                preserveState
                onClick={() => setMobileOpen(false)}
                aria-label={`${name} Workspace`}
                className="flex min-w-0 items-center gap-2"
            >
                <span className="flex size-9 shrink-0 items-center justify-center overflow-hidden rounded-full bg-slate-900/5 p-1 dark:bg-white/10">
                    <img
                        src={siteBranding?.favicon || '/saficon.webp'}
                        alt=""
                        className="size-full rounded-full object-contain"
                    />
                </span>
                <span
                    aria-hidden={compact}
                    className={`min-w-0 overflow-hidden whitespace-nowrap transition-opacity duration-150 motion-reduce:transition-none ${compact ? 'opacity-0' : 'opacity-100 delay-75'}`}
                >
                    <strong className="block truncate text-[15px] leading-tight">{name}</strong>
                    <span className="block truncate text-[9px] font-bold tracking-widest text-slate-500 uppercase">
                        Workspace
                    </span>
                </span>
            </Link>
        );
    }

    function menu(compact: boolean) {
        return (
            <Menu
                aria-label="Quản trị"
                mode="inline"
                inlineCollapsed={compact}
                selectedKeys={[settings ? '/admin/settings' : section]}
                openKeys={compact ? undefined : (openKeys ?? (peopleSection ? ['users'] : []))}
                onOpenChange={compact ? undefined : setOpenKeys}
                items={items}
                onClick={select}
                className="border-0! bg-transparent! py-4"
            />
        );
    }

    return (
        <ConfigProvider
            locale={viVN}
            theme={{
                token: { colorPrimary: '#ee4d2d', borderRadius: 8, fontFamily: 'Roboto, system-ui, sans-serif' },
                components: { Menu: { itemSelectedBg: '#fff1e8', itemSelectedColor: '#ee4d2d' } },
            }}
        >
            <div className="flex h-dvh min-w-0 overflow-hidden bg-slate-50 text-slate-900 dark:bg-slate-950 dark:text-slate-100">
                <aside
                    className={`hidden shrink-0 overflow-x-hidden overflow-y-auto border-r border-slate-200 bg-white transition-[width] duration-250 ease-in-out motion-reduce:transition-none md:block dark:border-slate-800 dark:bg-slate-950 ${collapsed ? 'w-20' : 'w-60'}`}
                >
                    <div className="flex h-16 items-center border-b border-slate-200 px-4 *:w-full dark:border-slate-800">
                        {brand(collapsed)}
                    </div>
                    <nav aria-label="Điều hướng quản trị">{menu(collapsed)}</nav>
                </aside>

                <div className="flex min-w-0 flex-1 flex-col">
                    <header className="flex h-16 shrink-0 items-center justify-between gap-4 border-b border-slate-200 bg-white px-4 sm:px-6 dark:border-slate-800 dark:bg-slate-950">
                        <div className="flex items-center gap-4">
                            <div className="md:hidden">
                                <Button
                                    type="text"
                                    aria-label="Mở menu quản trị"
                                    aria-expanded={mobileOpen}
                                    icon={<MenuUnfoldOutlined />}
                                    onClick={() => setMobileOpen(true)}
                                />
                            </div>
                            <div className="hidden md:block">
                                <Button
                                    type="text"
                                    aria-label={collapsed ? 'Mở rộng sidebar' : 'Thu gọn sidebar'}
                                    aria-expanded={!collapsed}
                                    icon={collapsed ? <MenuUnfoldOutlined /> : <MenuFoldOutlined />}
                                    onClick={toggleSidebar}
                                />
                            </div>
                            <span className="text-sm font-bold tracking-tight">Admin Console</span>
                        </div>
                        <div
                            className="relative rounded-xl bg-linear-to-br from-red-600 to-amber-400 p-0.5"
                            title={accountName}
                        >
                            <Avatar
                                shape="square"
                                size={36}
                                src={navigationAccount?.image}
                                className="bg-slate-900! font-black text-amber-400!"
                            >
                                {accountName.charAt(0).toUpperCase() || 'A'}
                            </Avatar>
                            <span className="absolute -right-1 -bottom-1 rounded-md border border-white bg-linear-to-r from-red-600 to-amber-500 px-1 text-[8px] leading-tight font-black text-white">
                                ADM
                            </span>
                        </div>
                    </header>

                    <main scroll-region="" className="min-w-0 flex-1 overflow-auto p-4 sm:p-6 lg:p-8">
                        <div className={`mx-auto min-w-0 ${settings ? 'max-w-[1700px]' : 'max-w-[1400px]'}`}>
                            {children}
                        </div>
                    </main>
                </div>

                <Drawer
                    title={brand(false)}
                    open={mobileOpen && !screens.md}
                    onClose={() => setMobileOpen(false)}
                    placement="left"
                    size={240}
                    styles={{ body: { padding: 0 } }}
                >
                    <nav aria-label="Điều hướng quản trị trên mobile">{menu(false)}</nav>
                </Drawer>
            </div>
        </ConfigProvider>
    );
}
