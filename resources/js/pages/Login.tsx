import { ArrowLeftOutlined, KeyOutlined } from '@ant-design/icons';
import { Head, useForm, usePage } from '@inertiajs/react';
import { Alert, Input } from 'antd';
import { useEffect, useState } from 'react';
import AuthLayout from '../layouts/AuthLayout';
import '../../css/login.css';

type Props = {
    settings: {
        site_name: string;
        contact_zalo: string;
        contact_email: string;
        logo_light: string;
    };
    google_error?: string | null;
    status?: string | null;
};

type LoginMode = 'google' | 'password';

const referralStorageKey = 'saffi_ref_code';

function readReferralCode() {
    const url = new URL(window.location.href);
    const fromLink = url.searchParams.get('ref')?.trim();
    try {
        if (fromLink) {
            window.localStorage.setItem(referralStorageKey, fromLink);
            url.searchParams.delete('ref');
            window.history.replaceState(window.history.state, '', url);
            return fromLink;
        }
        return window.localStorage.getItem(referralStorageKey);
    } catch {
        // Keep the query parameter available when browser storage is blocked.
        return fromLink;
    }
}

export default function Login({ settings, google_error, status }: Props) {
    const { data, setData, post, processing, errors } = useForm({ email: '', password: '' });
    const { url } = usePage();
    useEffect(() => {
        readReferralCode();
    }, [url]);
    const [activeMode, setActiveMode] = useState<LoginMode>('google');
    const [errorMessage, setErrorMessage] = useState(google_error ?? '');
    const zaloUrl = /^https?:\/\//i.test(settings.contact_zalo) ? settings.contact_zalo : 'https://zalo.me/';

    function submit(event: React.FormEvent<HTMLFormElement>) {
        event.preventDefault();
        setErrorMessage('');
        post('/dang-nhap', {
            onError: (formErrors) => {
                const firstError = Object.values(formErrors)[0];
                const message = typeof firstError === 'string' ? firstError : '';
                setErrorMessage(
                    /these credentials do not match our records/i.test(message)
                        ? 'Thông tin không chính xác, vui lòng thử lại.'
                        : message || 'Đăng nhập thất bại. Vui lòng kiểm tra lại thông tin.',
                );
            },
        });
    }

    function loginWithGoogle() {
        setErrorMessage('');
        const referralCode = readReferralCode();
        const destination = referralCode
            ? `/auth/google/redirect?ref=${encodeURIComponent(referralCode)}`
            : '/auth/google/redirect';
        window.location.assign(destination);
    }

    return (
        <AuthLayout>
            <Head title={`Đăng nhập | ${settings.site_name}`} />
            <div className="login-page mx-auto w-full max-w-md">
                <div className="mb-8 text-center">
                    {settings.logo_light && (
                        <img
                            src={settings.logo_light}
                            alt={settings.site_name}
                            className="mx-auto mb-4 h-20 w-52 object-contain"
                        />
                    )}
                    <h1 className="mb-2 text-2xl font-black tracking-tight text-slate-800 dark:text-slate-100">
                        Mua sắm, <span className="text-[#ee4d2d]">Hoàn Tiền Thật</span>
                    </h1>
                    <p className="text-sm font-medium text-slate-500 dark:text-slate-400">
                        Tiết kiệm thông minh với mỗi đơn hàng mua sắm online
                    </p>
                </div>

                <section className="rounded-2xl border border-slate-100 bg-white p-6 shadow-xl dark:border-slate-800 dark:bg-slate-900 sm:p-8">
                    {(errorMessage || status) && (
                        <div className="mb-6 grid gap-3">
                            {errorMessage && (
                                <Alert
                                    type="error"
                                    showIcon
                                    closable
                                    title="Đăng nhập thất bại"
                                    description={errorMessage}
                                    onClose={() => setErrorMessage('')}
                                />
                            )}
                            {status && <Alert type="success" showIcon title={status} />}
                        </div>
                    )}

                    {activeMode === 'google' ? (
                        <div className="space-y-4">
                            <button
                                type="button"
                                onClick={loginWithGoogle}
                                className="flex h-12 w-full items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white text-[15px] font-bold text-slate-700 shadow-sm transition-all hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
                            >
                                <GoogleMark />
                                <span>Tiếp tục với Google</span>
                            </button>

                            <div className="pt-2 text-center">
                                <button
                                    type="button"
                                    onClick={() => setActiveMode('password')}
                                    className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-slate-50 px-4 py-2 text-xs font-bold text-slate-600 transition-colors hover:border-[#ee4d2d]/30 hover:text-[#ee4d2d] dark:border-slate-700/80 dark:bg-slate-800/50 dark:text-slate-400"
                                >
                                    <KeyOutlined aria-hidden="true" className="shrink-0 text-sm text-amber-500" />
                                    <span>Sử dụng mật khẩu</span>
                                </button>
                            </div>

                            <div className="flex items-start gap-2 rounded-lg border border-slate-100 bg-slate-50 p-3 text-xs font-medium text-slate-500 dark:border-slate-800 dark:bg-slate-900/50">
                                <span className="mt-0.5 shrink-0 text-blue-500" aria-hidden="true">
                                    ⓘ
                                </span>
                                <span>
                                    Google là phương thức đăng nhập chính và được hệ thống khuyến nghị để đảm bảo an
                                    toàn.
                                </span>
                            </div>
                        </div>
                    ) : (
                        <div className="space-y-4">
                            <button
                                type="button"
                                onClick={() => setActiveMode('google')}
                                className="mb-2 inline-flex items-center gap-1.5 text-xs font-bold text-slate-500 transition-colors hover:text-slate-800 dark:hover:text-slate-200"
                            >
                                <ArrowLeftOutlined aria-hidden="true" className="shrink-0" />
                                <span>Quay lại</span>
                            </button>
                            <h2 className="text-lg font-black tracking-tight text-slate-800 dark:text-slate-100">
                                Đăng nhập bằng mật khẩu
                            </h2>

                            <form className="space-y-4" onSubmit={submit}>
                                <label className="block">
                                    <span className="mb-1.5 block text-xs font-bold text-slate-600 dark:text-slate-400">
                                        Email tài khoản
                                    </span>
                                    <Input
                                        type="email"
                                        autoComplete="username"
                                        placeholder="Nhập email của bạn..."
                                        size="large"
                                        className="rounded-xl font-medium"
                                        value={data.email}
                                        onChange={(event) => setData('email', event.target.value)}
                                        status={errors.email ? 'error' : undefined}
                                        required
                                    />
                                </label>
                                <label className="block">
                                    <span className="mb-1.5 block text-xs font-bold text-slate-600 dark:text-slate-400">
                                        Mật khẩu
                                    </span>
                                    <Input.Password
                                        autoComplete="current-password"
                                        placeholder="Nhập mật khẩu..."
                                        size="large"
                                        className="rounded-xl font-medium"
                                        value={data.password}
                                        onChange={(event) => setData('password', event.target.value)}
                                        status={errors.password ? 'error' : undefined}
                                        required
                                    />
                                </label>
                                <button
                                    type="submit"
                                    disabled={processing || !data.email || !data.password}
                                    className="flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-[#ee4d2d] text-sm font-bold text-white shadow-md shadow-rose-500/20 transition-colors hover:bg-[#d63b1d] disabled:cursor-not-allowed disabled:opacity-50"
                                >
                                    {processing && (
                                        <span className="h-4 w-4 animate-spin rounded-full border-b-2 border-white" />
                                    )}
                                    <span>{processing ? 'Đang đăng nhập…' : 'Đăng Nhập Với Mật Khẩu'}</span>
                                </button>
                            </form>
                            <a
                                href="/quen-mat-khau"
                                className="block text-right text-sm text-[#ee4d2d] hover:underline"
                            >
                                Quên mật khẩu?
                            </a>
                        </div>
                    )}

                    <div className="my-6 h-px w-full bg-slate-100 dark:bg-slate-800" />
                    <p className="text-center text-xs font-medium text-slate-500">
                        Bằng việc tiếp tục, bạn đồng ý với{' '}
                        <a href="#" className="text-blue-500 hover:underline">
                            Điều khoản &amp; Chính sách
                        </a>{' '}
                        của chúng tôi.
                    </p>
                </section>

                <div className="mt-8 flex flex-col items-center">
                    <span className="mb-4 text-xs font-bold uppercase tracking-widest text-slate-400">
                        Hỗ trợ &amp; Kết nối
                    </span>
                    <div className="flex gap-4">
                        <a
                            href={zaloUrl}
                            target="_blank"
                            rel="noreferrer"
                            title="Nhóm Zalo hỗ trợ"
                            className="flex h-10 w-10 items-center justify-center rounded-full border border-slate-200 bg-white text-sm font-black text-blue-600 shadow-sm transition-all hover:scale-110 hover:border-blue-500 dark:border-slate-800 dark:bg-slate-900"
                        >
                            Zalo
                        </a>
                        <a
                            href={`mailto:${settings.contact_email}`}
                            title="Email hỗ trợ"
                            aria-label="Email hỗ trợ"
                            className="flex h-10 w-10 items-center justify-center rounded-full border border-slate-200 bg-white text-rose-500 shadow-sm transition-all hover:scale-110 hover:border-rose-500 dark:border-slate-800 dark:bg-slate-900"
                        >
                            <MailMark />
                        </a>
                    </div>
                </div>
            </div>
        </AuthLayout>
    );
}

function GoogleMark() {
    return (
        <svg className="h-5 w-5 shrink-0" viewBox="0 0 48 48" aria-hidden="true">
            <path
                fill="#EA4335"
                d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5Z"
            />
            <path
                fill="#4285F4"
                d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.25 5.47-4.73 7.16l7.28 5.65c4.25-3.92 6.69-9.7 6.69-17.28Z"
            />
            <path
                fill="#FBBC05"
                d="M10.53 28.59A14.4 14.4 0 0 1 9.75 24c0-1.59.27-3.13.76-4.59l-7.98-6.19A23.9 23.9 0 0 0 0 24c0 3.88.93 7.55 2.56 10.78l7.97-6.19Z"
            />
            <path
                fill="#34A853"
                d="M24 48c6.48 0 11.93-2.13 15.9-5.78l-7.28-5.65c-2.02 1.35-4.6 2.16-8.62 2.16-6.26 0-11.57-4.22-13.47-9.91l-7.97 6.19C6.51 42.62 14.62 48 24 48Z"
            />
        </svg>
    );
}

function MailMark() {
    return (
        <svg
            className="h-5 w-5"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.8"
            aria-hidden="true"
        >
            <rect x="3" y="5" width="18" height="14" rx="2" />
            <path d="m4 7 8 6 8-6" />
        </svg>
    );
}
