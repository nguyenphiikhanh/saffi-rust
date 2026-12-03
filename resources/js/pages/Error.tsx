import { Head, Link } from '@inertiajs/react';
import { Button, Result } from 'antd';
import PublicLayout from '../layouts/PublicLayout';

interface Props {
    error: { status: number; message: string };
}

export default function Error({ error }: Props) {
    return (
        <PublicLayout>
            <Head title={`${error.status} | Saffi`} />
            {error.status === 404 ? (
                <section className="flex min-h-[60vh] flex-col items-center justify-center gap-4 text-center">
                    <div className="flex items-center gap-3">
                        <h1 className="text-7xl font-black text-slate-800 sm:text-9xl">404</h1>
                        <img
                            src="/saffi_gold.webp"
                            alt="Linh vật Saffi"
                            className="size-20 object-contain sm:size-28"
                        />
                    </div>
                    <h2 className="text-2xl font-black">Ôi không! Lạc đường rồi</h2>
                    <p className="text-slate-600">Trang bạn đang cố gắng truy cập không tồn tại.</p>
                    <Link href="/">
                        <Button type="primary" size="large">
                            Về trang chủ
                        </Button>
                    </Link>
                </section>
            ) : (
                <Result
                    status={error.status === 403 ? '403' : 'error'}
                    title={String(error.status)}
                    subTitle={error.message}
                    extra={
                        <Link href="/">
                            <Button type="primary">Về trang chủ</Button>
                        </Link>
                    }
                />
            )}
        </PublicLayout>
    );
}
