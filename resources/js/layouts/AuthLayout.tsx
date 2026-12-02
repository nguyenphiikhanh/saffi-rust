import { ConfigProvider } from 'antd';
import type { ReactNode } from 'react';

type Props = {
    children: ReactNode;
};

export default function AuthLayout({ children }: Props) {
    return (
        <ConfigProvider
            theme={{
                token: {
                    colorPrimary: '#ee4d2d',
                    colorPrimaryHover: '#f05d40',
                    colorPrimaryActive: '#d94429',
                    fontFamily: 'Roboto, system-ui, -apple-system, sans-serif',
                    borderRadius: 8,
                    borderRadiusLG: 12,
                    borderRadiusSM: 6,
                },
            }}
        >
            <main className="relative flex min-h-screen w-full items-center justify-center overflow-hidden bg-slate-50 px-4 py-10 font-sans text-slate-900 dark:bg-slate-950">
                <div
                    aria-hidden="true"
                    className="pointer-events-none absolute -left-[10%] -top-[10%] z-0 h-1/2 w-1/2 rounded-full bg-orange-500/5 blur-[120px]"
                />
                <div
                    aria-hidden="true"
                    className="pointer-events-none absolute -bottom-[10%] -right-[10%] z-0 h-1/2 w-1/2 rounded-full bg-amber-500/5 blur-[120px]"
                />
                <div className="relative z-10 flex w-full justify-center">{children}</div>
            </main>
        </ConfigProvider>
    );
}
