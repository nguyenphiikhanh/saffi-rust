import { Head, useForm } from '@inertiajs/react';
import { Alert, Button, Card, Input } from 'antd';
import PublicLayout from '../layouts/PublicLayout';

type Props = {
    settings: { site_name: string; logo_light: string };
    status?: string | null;
};

export default function ForgotPassword({ settings, status }: Props) {
    const { data, setData, post, processing, errors } = useForm({ email: '' });

    function submit(event: React.FormEvent<HTMLFormElement>) {
        event.preventDefault();
        post('/quen-mat-khau');
    }

    return (
        <PublicLayout name={settings.site_name} logo={settings.logo_light}>
            <Head title={`Quên mật khẩu | ${settings.site_name}`} />
            <div className="mx-auto max-w-md">
                <Card>
                    <h1 className="mb-2 text-2xl font-black">Quên mật khẩu</h1>
                    <p className="mb-5 text-slate-600">
                        Nhập email tài khoản. Nếu email đã đăng ký, chúng tôi sẽ gửi hướng dẫn đặt lại mật khẩu.
                    </p>
                    {status && <Alert className="mb-4" type="success" showIcon message={status} />}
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
                        <Button type="primary" htmlType="submit" block loading={processing}>
                            Gửi liên kết đặt lại mật khẩu
                        </Button>
                    </form>
                    <a className="mt-4 block text-center text-orange-600 hover:underline" href="/dang-nhap">
                        Quay lại đăng nhập
                    </a>
                </Card>
            </div>
        </PublicLayout>
    );
}
