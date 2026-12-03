import { Link, router, usePage } from '@inertiajs/react';
import { Button, ConfigProvider } from 'antd';
import type { ReactNode } from 'react';

type Props = {
    children: ReactNode;
    name?: string;
    logo?: string;
};

export default function PublicLayout({ children, name, logo }: Props) {
    const { siteBranding, signedIn } = usePage<{
        siteBranding?: { site_name: string; logo_light: string };
        signedIn?: boolean;
    }>().props;
    const title = name ?? siteBranding?.site_name ?? 'Saffi';
    const image = logo ?? siteBranding?.logo_light ?? '/saffi_logo.webp';
    return (
        <ConfigProvider theme={{ token: { colorPrimary: '#ee4d2d', borderRadius: 12 } }}>
            <div className="min-h-screen bg-slate-50 text-slate-900">
                <header className="border-b border-slate-200 bg-white">
                    <nav
                        aria-label="Điều hướng chính"
                        className="mx-auto flex max-w-5xl flex-wrap items-center justify-between gap-4 px-5 py-4"
                    >
                        <Link href="/" aria-label={title}>
                            <img className="h-9 w-auto" src={image} alt={title} />
                        </Link>
                        <div className="flex flex-wrap items-center gap-x-5 gap-y-2 text-sm font-medium">
                            <Link href="/hoan-tien">Hoàn tiền</Link>
                            <Link href="/don-hang">Đơn hàng</Link>
                            <Link href="/tai-chinh">Tài chính</Link>
                            <Link href="/qua-tang">Quà tặng</Link>
                            <Link href="/ho-so">Hồ sơ</Link>
                            <Link href="/gioi-thieu">Giới thiệu</Link>
                            <Link href="/huong-dan">Hướng dẫn</Link>
                            <Link href="/ho-tro">Hỗ trợ</Link>
                            {signedIn ? (
                                <Button size="small" onClick={() => router.post('/dang-xuat')}>
                                    Đăng xuất
                                </Button>
                            ) : (
                                <Link href="/dang-nhap">Đăng nhập</Link>
                            )}
                            <Link href="/hoan-tien">Hoàn tiền</Link>
                            <Link href="/don-hang">Đơn hàng</Link>
                            <Link href="/tai-chinh">Tài chính</Link>
                            <Link href="/qua-tang">Quà tặng</Link>
                            <Link href="/ho-so">Hồ sơ</Link>
                            <Link href="/gioi-thieu">Giới thiệu</Link>
                        </div>
                    </nav>
                </header>
                <main className="mx-auto max-w-5xl px-5 py-10">{children}</main>
            </div>
        </ConfigProvider>
    );
}
