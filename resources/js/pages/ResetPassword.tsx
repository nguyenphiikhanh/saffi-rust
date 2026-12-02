import { Head, useForm } from '@inertiajs/react';
import { Alert, Button, Card, Input } from 'antd';
import PublicLayout from '../layouts/PublicLayout';

type Props = {
    settings: { site_name: string; logo_light: string };
    token: string;
    email: string;
    reset_valid: boolean;
};

export default function ResetPassword({ settings, token, email, reset_valid }: Props) {
    const { data, setData, post, processing, errors } = useForm({
        token,
        email,
        password: '',
        password_confirmation: '',
    });

    function submit(event: React.FormEvent<HTMLFormElement>) {
        event.preventDefault();
        post('/reset-password');
    }

    return (
        <PublicLayout name={settings.site_name} logo={settings.logo_light}>
            <Head title={`Đặt lại mật khẩu | ${settings.site_name}`} />
            <div className="mx-auto max-w-md">
                <Card>
                    <h1 className="mb-2 text-2xl font-black">Đặt lại mật khẩu</h1>
                    {!reset_valid ? (
                        <>
                            <Alert
                                type="warning"
                                showIcon
                                message="Liên kết không hợp lệ hoặc đã hết hạn. Hãy yêu cầu một liên kết mới."
                            />
                            <a className="mt-4 block text-center text-orange-600 hover:underline" href="/quen-mat-khau">
                                Yêu cầu liên kết mới
                            </a>
                        </>
                    ) : (
                        <form className="space-y-4" onSubmit={submit}>
                            <label className="block space-y-1">
                                <span className="font-medium">Email</span>
                                <Input value={data.email} readOnly autoComplete="username" />
                            </label>
                            <label className="block space-y-1">
                                <span className="font-medium">Mật khẩu mới</span>
                                <Input.Password
                                    autoComplete="new-password"
                                    value={data.password}
                                    onChange={(event) => setData('password', event.target.value)}
                                    status={errors.password ? 'error' : undefined}
                                    required
                                />
                                {errors.password && <span className="text-sm text-red-600">{errors.password}</span>}
                            </label>
                            <label className="block space-y-1">
                                <span className="font-medium">Xác nhận mật khẩu mới</span>
                                <Input.Password
                                    autoComplete="new-password"
                                    value={data.password_confirmation}
                                    onChange={(event) => setData('password_confirmation', event.target.value)}
                                    status={errors.password_confirmation ? 'error' : undefined}
                                    required
                                />
                                {errors.password_confirmation && (
                                    <span className="text-sm text-red-600">{errors.password_confirmation}</span>
                                )}
                            </label>
                            <Button type="primary" htmlType="submit" block loading={processing}>
                                Đặt lại mật khẩu
                            </Button>
                        </form>
                    )}
                </Card>
            </div>
        </PublicLayout>
    );
}
