import { Head } from '@inertiajs/react';
import { Card } from 'antd';
import PublicLayout from '../layouts/PublicLayout';

type Props = {
    settings: {
        site_name: string;
        contact_zalo: string;
        contact_email: string;
        logo_light: string;
    };
};

export default function Support({ settings }: Props) {
    const zaloUrl = /^https?:\/\//i.test(settings.contact_zalo) ? settings.contact_zalo : 'https://zalo.me/';

    return (
        <PublicLayout name={settings.site_name} logo={settings.logo_light}>
            <Head title={`Trung tâm hỗ trợ | ${settings.site_name}`} />
            <div className="mx-auto max-w-xl space-y-5">
                <div className="space-y-2 text-center">
                    <h1 className="text-3xl font-black">Trung tâm hỗ trợ</h1>
                    <p className="text-slate-600">
                        Liên hệ với chúng tôi nếu bạn cần hỗ trợ đối soát hoàn tiền hoặc rút ví.
                    </p>
                </div>
                <a className="block" href={zaloUrl} target="_blank" rel="noopener noreferrer">
                    <Card title="Zalo" hoverable>
                        Tham gia nhóm Zalo để theo dõi thông tin và được hỗ trợ.
                    </Card>
                </a>
                <a className="block" href={`mailto:${settings.contact_email}`}>
                    <Card title="Email" hoverable>
                        {settings.contact_email}
                    </Card>
                </a>
            </div>
        </PublicLayout>
    );
}
