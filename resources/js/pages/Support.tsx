import { MailOutlined } from '@ant-design/icons';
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
            <div className="w-full space-y-6">
                <header className="mx-auto mt-6 max-w-xl space-y-2 text-center">
                    <h1 className="text-3xl leading-tight font-black tracking-tight text-slate-900 dark:text-white">
                        Trung Tâm <span className="text-[#ee4d2d]">Hỗ Trợ</span>
                    </h1>
                    <p className="text-sm leading-relaxed font-medium text-slate-500 dark:text-slate-400">
                        Chúng tôi ở đây để hỗ trợ bạn giải quyết mọi vấn đề phát sinh trong quá trình đối soát hoàn tiền
                        và rút ví.
                    </p>
                </header>

                <section
                    aria-labelledby="support-channels"
                    className="mx-auto mt-8 flex w-full flex-col gap-5 md:w-2/3 lg:w-1/2"
                >
                    <h2
                        id="support-channels"
                        className="pb-2 text-center text-xs font-black tracking-widest text-slate-800 uppercase dark:text-slate-200"
                    >
                        Kênh Liên Hệ Chính Thức
                    </h2>
                    <a href={zaloUrl} target="_blank" rel="noopener noreferrer" className="block">
                        <Card
                            hoverable
                            className="rounded-2xl! border-blue-100! bg-blue-50/50! shadow-sm dark:border-slate-800! dark:bg-slate-900!"
                        >
                            <div className="flex items-center gap-4">
                                <span
                                    className="flex size-14 shrink-0 items-center justify-center rounded-2xl bg-blue-100 text-sm font-extrabold text-blue-500 dark:bg-blue-900/20"
                                    aria-hidden="true"
                                >
                                    Zalo
                                </span>
                                <div className="min-w-0">
                                    <h3 className="text-sm font-black text-slate-800 dark:text-slate-100">Zalo</h3>
                                    <p className="mt-0.5 text-xs leading-relaxed font-semibold text-slate-500">
                                        Tham gia nhóm Zalo để nhận thông tin và được hỗ trợ nhanh nhất.
                                    </p>
                                </div>
                            </div>
                        </Card>
                    </a>
                    <a href={`mailto:${settings.contact_email}`} className="block">
                        <Card
                            hoverable
                            className="rounded-2xl! border-orange-100! bg-orange-50/50! shadow-sm dark:border-slate-800! dark:bg-slate-900!"
                        >
                            <div className="flex items-center gap-4">
                                <span
                                    className="flex size-14 shrink-0 items-center justify-center rounded-2xl bg-orange-100 text-xl text-[#ee4d2d] dark:bg-orange-900/20"
                                    aria-hidden="true"
                                >
                                    <MailOutlined />
                                </span>
                                <div className="min-w-0">
                                    <h3 className="text-sm font-black text-slate-800 dark:text-slate-100">
                                        Email (Thư điện tử)
                                    </h3>
                                    <p className="mt-0.5 text-xs leading-relaxed font-semibold text-slate-500">
                                        <span className="font-bold wrap-anywhere text-slate-600 select-all dark:text-slate-300">
                                            {settings.contact_email}
                                        </span>
                                        <br />
                                        Email contact.
                                    </p>
                                </div>
                            </div>
                        </Card>
                    </a>
                </section>
            </div>
        </PublicLayout>
    );
}
