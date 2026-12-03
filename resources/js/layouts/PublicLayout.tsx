import { Link } from '@inertiajs/react';
import { ConfigProvider } from 'antd';
import type { ReactNode } from 'react';

type Props = {
    children: ReactNode;
    name?: string;
    logo?: string;
};

export default function PublicLayout({ children, name = 'Saffi', logo = '/saffi_logo.webp' }: Props) {
    return (
        <ConfigProvider theme={{ token: { colorPrimary: '#ee4d2d', borderRadius: 12 } }}>
            <div className="min-h-screen bg-slate-50 text-slate-900">
                <header className="border-b border-slate-200 bg-white">
                    <nav
                        aria-label="Điều hướng chính"
                        className="mx-auto flex max-w-5xl flex-wrap items-center justify-between gap-4 px-5 py-4"
                    >
                        <Link href="/" aria-label={name}>
                            <img className="h-9 w-auto" src={logo} alt={name} />
                        </Link>
                        <div className="flex items-center gap-5 text-sm font-medium">
                            <Link href="/gioi-thieu">Giới thiệu</Link>
                            <Link href="/huong-dan">Hướng dẫn</Link>
                            <Link href="/ho-tro">Hỗ trợ</Link>
                            <Link href="/gioi-thieu">Giới thiệu</Link>
                        </div>
                    </nav>
                </header>
                <main className="mx-auto max-w-5xl px-5 py-10">{children}</main>
            </div>
        </ConfigProvider>
    );
}
