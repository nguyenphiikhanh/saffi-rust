import { ClockCircleOutlined, CustomerServiceOutlined, MailOutlined, ThunderboltOutlined } from '@ant-design/icons';
import { Link } from '@inertiajs/react';

type Props = {
    title: string;
    image: string;
    email?: string;
    zalo?: string;
    links: { href: string; label: string }[];
};

export default function MemberFooter({ title, image, email, zalo, links }: Props) {
    return (
        <footer className="bg-white pt-6 pb-[calc(80px+env(safe-area-inset-bottom))] dark:bg-slate-900 lg:pt-12 lg:pb-6">
            <div className="mx-auto max-w-[1280px] px-4">
                <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-[minmax(0,10fr)_minmax(0,6fr)_minmax(0,8fr)]">
                    <section className="min-w-0 rounded-[20px] border border-[#ee4d2d]/10 bg-[#ffede7]/40 p-5 sm:col-span-2 sm:rounded-3xl sm:p-8 dark:bg-[#ee4d2d]/5 lg:col-span-1">
                        <div className="mb-4 flex min-w-0 items-center gap-3">
                            <Link href="/" className="min-w-0 shrink-0">
                                <img
                                    src={image}
                                    alt={title}
                                    className="h-12 w-auto max-w-36 object-contain object-left"
                                />
                            </Link>
                            <div className="min-w-0">
                                <div className="text-2xl font-black tracking-tight wrap-anywhere text-slate-800 dark:text-slate-100">
                                    {title}
                                </div>
                                <div className="mt-0.5 text-[9px] font-bold tracking-[0.2em] text-slate-500 uppercase">
                                    Smart Shopping
                                </div>
                            </div>
                        </div>
                        <p className="mb-6 max-w-sm text-sm leading-relaxed font-medium text-slate-500 dark:text-slate-400">
                            Trợ lý mua sắm thông minh thế hệ mới. Hoàn tiền tự động, minh bạch và siêu tốc từ các sàn
                            TMĐT.
                        </p>
                        <div className="flex items-center gap-3">
                            {email && (
                                <a
                                    href={`mailto:${email}`}
                                    aria-label="Email hỗ trợ"
                                    className="flex size-10 items-center justify-center rounded-full bg-white text-slate-500 shadow-sm transition-transform hover:scale-110 hover:text-[#ee4d2d] dark:bg-slate-800 dark:text-slate-400"
                                >
                                    <MailOutlined />
                                </a>
                            )}
                            {zalo && /^https?:\/\//i.test(zalo) && (
                                <a
                                    href={zalo}
                                    target="_blank"
                                    rel="noreferrer"
                                    aria-label="Zalo hỗ trợ"
                                    className="flex size-10 items-center justify-center rounded-full bg-white shadow-sm transition-transform hover:scale-110 dark:bg-slate-800"
                                >
                                    <img src="/zalo-support.svg" alt="" width="40" height="40" />
                                </a>
                            )}
                        </div>
                    </section>

                    <nav
                        aria-label="Menu cuối trang"
                        className="rounded-[20px] border border-slate-100 bg-slate-50 p-5 sm:rounded-3xl sm:p-8 dark:border-slate-700 dark:bg-slate-800"
                    >
                        <h2 className="mb-6 flex items-center gap-2 text-xs font-black tracking-widest text-slate-800 uppercase dark:text-slate-200">
                            <span className="size-2 rounded-full bg-current" aria-hidden="true" />
                            Menu
                        </h2>
                        <ul className="divide-y divide-slate-200/50 dark:divide-slate-700">
                            {links.map(({ href, label }) => (
                                <li key={href} className="py-4 first:pt-0 last:pb-0">
                                    <Link
                                        href={href}
                                        className="text-[14px] font-bold text-slate-500 transition-colors hover:text-[#ee4d2d] dark:text-slate-400"
                                    >
                                        {label}
                                    </Link>
                                </li>
                            ))}
                        </ul>
                    </nav>

                    <section aria-label="Thông tin hỗ trợ" className="flex min-w-0 flex-col gap-4">
                        <a
                            href={email ? `mailto:${email}` : '/ho-tro'}
                            className="flex min-w-0 items-center gap-4 rounded-3xl border border-slate-100 bg-slate-50 p-6 transition-colors hover:border-blue-500/30 dark:border-slate-700 dark:bg-slate-800"
                        >
                            <span className="flex size-12 shrink-0 items-center justify-center rounded-xl bg-blue-50 text-xl text-blue-500 dark:bg-blue-900/30">
                                <CustomerServiceOutlined />
                            </span>
                            <span className="min-w-0">
                                <span className="mb-0.5 block text-[10px] font-bold tracking-widest text-slate-400 uppercase">
                                    Hỗ trợ 24/7
                                </span>
                                <strong className="block text-sm wrap-anywhere text-slate-800 dark:text-slate-200">
                                    {email || 'Trung tâm hỗ trợ'}
                                </strong>
                            </span>
                        </a>
                        <div className="grid flex-1 grid-cols-2 gap-4">
                            <div className="flex min-w-0 flex-col items-center justify-center rounded-3xl border border-slate-100 bg-slate-50 px-2 py-6 text-center dark:border-slate-700 dark:bg-slate-800">
                                <ClockCircleOutlined className="mb-2 text-xl text-emerald-500" />
                                <strong className="text-xs text-slate-800 dark:text-slate-200">08:00 - 22:00</strong>
                                <span className="text-[10px] font-medium text-slate-500">Hàng ngày</span>
                            </div>
                            <div className="flex min-w-0 flex-col items-center justify-center rounded-3xl border border-slate-100 bg-slate-50 px-2 py-6 text-center dark:border-slate-700 dark:bg-slate-800">
                                <ThunderboltOutlined className="mb-2 text-xl text-amber-500" />
                                <strong className="text-xs text-slate-800 dark:text-slate-200">&lt; 60 Phút</strong>
                                <span className="text-[10px] font-medium text-slate-500">Rút tiền</span>
                            </div>
                        </div>
                    </section>
                </div>
                <div className="mt-8 border-t border-slate-200 pt-6 text-center text-[11px] font-bold tracking-widest text-slate-500 uppercase sm:text-left dark:border-slate-800">
                    &copy; {new Date().getFullYear()} {title} Platform. All Rights Reserved.
                </div>
            </div>
        </footer>
    );
}
