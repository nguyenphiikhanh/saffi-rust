import { Head, useForm } from '@inertiajs/react';
import { Alert, Button, Card, Input } from 'antd';
import PublicLayout from '../layouts/PublicLayout';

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

export default function Login({ settings, google_error, status }: Props) {
    const { data, setData, post, processing, errors } = useForm({ email: '', password: '' });
    const zaloUrl = /^https?:\/\//i.test(settings.contact_zalo)
        ? settings.contact_zalo
        : 'https://zalo.me/';

    function submit(event: React.FormEvent<HTMLFormElement>) {
        event.preventDefault();
        post('/dang-nhap');
    }

    return (
        <PublicLayout name={settings.site_name} logo={settings.logo_light}>
            <Head title={`Đăng nhập | ${settings.site_name}`} />
            <div className="mx-auto max-w-md">
                <Card>
                    <div className="mb-6 space-y-2 text-center">
                        {settings.logo_light && (
                            <img
                                src={settings.logo_light}
                                alt={settings.site_name}
                                className="mx-auto h-12 max-w-48 object-contain"
                            />
                        )}
                        <h1 className="text-2xl font-black">Đăng nhập</h1>
                        <p className="text-slate-600">Đăng nhập bằng email và mật khẩu.</p>
                    </div>
                    {google_error && <Alert className="mb-4" type="error" showIcon message={google_error} />}
                    {status && <Alert className="mb-4" type="success" showIcon message={status} />}
                    <Button
                        className="mb-4 h-11"
                        block
                        onClick={() => {
                            const referralCode =
                                new URLSearchParams(window.location.search).get('ref') ||
                                window.localStorage.getItem('saffi_ref_code');
                            const destination = referralCode
                                ? `/auth/google/redirect?ref=${encodeURIComponent(referralCode)}`
                                : '/auth/google/redirect';
                            window.location.assign(destination);
                        }}
                    >
                        Tiếp tục với Google
                    </Button>
                    <div className="mb-4 text-center text-xs text-slate-400">hoặc đăng nhập bằng email</div>
                    <form className="space-y-4" onSubmit={submit}>
                        <label className="block space-y-1">
                            <span className="font-medium">Email</span>
                            <Input
                                type="email"
                                autoComplete="email"
                                value={data.email}
                                onChange={(event) => setData('email', event.target.value)}
                                status={errors.email ? 'error' : undefined}
                                required
                            />
                            {errors.email && <span className="text-sm text-red-600">{errors.email}</span>}
                        </label>
                        <label className="block space-y-1">
                            <span className="font-medium">Mật khẩu</span>
                            <Input.Password
                                autoComplete="current-password"
                                value={data.password}
                                onChange={(event) => setData('password', event.target.value)}
                                status={errors.password ? 'error' : undefined}
                                required
                            />
                            {errors.password && (
                                <span className="text-sm text-red-600">{errors.password}</span>
                            )}
                        </label>
                        <Button type="primary" htmlType="submit" block loading={processing}>
                            Đăng nhập
                        </Button>
                    </form>
                    <div className="mt-4 text-right text-sm">
                        <a href="/quen-mat-khau" className="text-orange-600 hover:underline">
                            Quên mật khẩu?
                        </a>
                    </div>
                </Card>
                <p className="mt-4 text-center text-sm text-slate-600">
                    Cần hỗ trợ?{' '}
                    <a className="text-orange-600 hover:underline" href={`mailto:${settings.contact_email}`}>
                        Email
                    </a>{' '}
                    hoặc{' '}
                    <a className="text-orange-600 hover:underline" href={zaloUrl} target="_blank" rel="noreferrer">
                        Zalo
                    </a>
                </p>
            </div>
        </PublicLayout>
    );
}
