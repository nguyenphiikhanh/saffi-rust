import { BankOutlined, CopyOutlined, SyncOutlined } from '@ant-design/icons';
import { Head } from '@inertiajs/react';
import { Card, Collapse } from 'antd';
import PublicLayout from '../layouts/PublicLayout';

const steps = [
    {
        title: 'COPY LINK SHOPEE',
        icon: CopyOutlined,
        numberColor: 'text-[#ee4d2d]',
        badgeColor: 'bg-orange-50 text-[#ee4d2d] dark:bg-orange-950/30',
        description:
            'Sao chép liên kết sản phẩm bạn yêu thích trực tiếp trên ứng dụng Shopee (hoặc bất kỳ trình duyệt nào).',
    },
    {
        title: 'DÁN & CHUYỂN ĐỔI',
        icon: SyncOutlined,
        numberColor: 'text-amber-500',
        badgeColor: 'bg-amber-50 text-amber-500 dark:bg-amber-950/20',
        description:
            'Mở Saffi, dán liên kết vừa copy vào ô công cụ. Hệ thống sẽ tự động chuyển đổi thành đường link hoàn tiền thông minh trong 1 giây.',
    },
    {
        title: 'MUA SẮM & NHẬN TIỀN',
        icon: BankOutlined,
        numberColor: 'text-emerald-500',
        badgeColor: 'bg-emerald-50 text-emerald-500 dark:bg-emerald-950/20',
        description:
            'Click vào link chuyển đổi để mua hàng trên Shopee. Hoa hồng trích lại lên tới 90% sẽ được cộng vào số dư Saffi để bạn rút về ngân hàng bất kỳ lúc nào!',
    },
];

const faqs = [
    {
        key: '0',
        label: 'Hoàn tiền hoạt động thế nào?',
        children:
            'Saffi liên kết trực tiếp với Shopee Affiliate (Tiếp thị liên kết). Khi bạn mua hàng thông qua link chuyển đổi của chúng tôi, Shopee sẽ chi trả tiền hoa hồng tiếp thị cho Saffi. Chúng tôi trích xuất phần lớn tiền hoa hồng này (lên tới 90%) để trực tiếp hoàn lại vào tài khoản ví của bạn.',
    },
    {
        key: '1',
        label: 'Sau bao lâu thì nhận được hoa hồng sau khi mua hàng?',
        children:
            "Hệ thống sẽ cập nhật tự động hoa hồng 'Chờ duyệt' trong 7-14 ngày kể từ lúc bạn thanh toán hoặc đặt hàng thành công trên Shopee. Tiền hoàn chính thức khả dụng để rút sau khi đơn hàng được đối soát thành công (khách hàng không bấm trả hàng hoàn tiền).",
    },
    {
        key: '2',
        label: 'Tại sao đơn hàng của tôi bị hủy hoặc không nhận được hoàn tiền?',
        children:
            'Đơn hàng có thể không được ghi nhận hoàn tiền nếu bạn hủy đơn hoặc trả hàng hoàn tiền, hoặc sử dụng các trình duyệt bật chặn quảng cáo AdBlock làm mất cookie đối soát của Shopee. Hãy đảm bảo click link chuyển đổi và đặt hàng ngay lập tức trên app Shopee sạch. Cashback có thể bị hủy từ sàn, Saffi là trung gian nên không được cung cấp lý do cụ thể, nhưng luôn sẵn sàng gửi thông tin đối soát từ sàn cho bạn để đảm bảo hệ thống minh bạch. Vui lòng liên hệ Hỗ trợ để được cung cấp thêm thông tin.',
    },
    {
        key: '3',
        label: 'Có giới hạn số tiền rút tối thiểu không?',
        children:
            'Số tiền tối thiểu cho mỗi lần thực hiện lệnh rút tiền là 10,000đ. Hệ thống của chúng tôi cam kết phê duyệt lệnh rút tự động và chuyển tiền đến tài khoản MB Bank, Vietcombank, Techcombank,... trong vòng chưa đầy 60 phút.',
    },
];

export default function Guide() {
    return (
        <PublicLayout>
            <Head title="Hướng dẫn sử dụng | Saffi" />
            <div className="w-full space-y-12">
                <header className="mx-auto mt-6 max-w-2xl space-y-2 text-center">
                    <h1 className="text-3xl leading-tight font-black tracking-tight text-slate-900 dark:text-white">
                        Hướng Dẫn <span className="text-[#ee4d2d]">Mua Sắm</span> Hoàn Tiền
                    </h1>
                    <p className="text-sm leading-relaxed font-medium text-slate-500 dark:text-slate-400">
                        Chỉ với 3 bước đơn giản, bạn sẽ tiết kiệm được tối đa chi phí cho mỗi đơn hàng mua sắm trên
                        Shopee.
                    </p>
                </header>

                <section aria-label="Ba bước mua sắm hoàn tiền" className="relative mx-auto max-w-5xl">
                    <div
                        aria-hidden="true"
                        className="absolute top-1/2 right-[10%] left-[10%] hidden h-0.5 -translate-y-[20px] bg-slate-100 md:block dark:bg-slate-800"
                    />
                    <ol className="relative grid gap-6 md:grid-cols-3">
                        {steps.map(({ title, description, icon: Icon, numberColor, badgeColor }, index) => (
                            <li key={title} className="min-w-0">
                                <Card
                                    hoverable
                                    className="group h-full cursor-default! rounded-[2rem]! border-slate-100! bg-white! shadow-sm dark:border-slate-800! dark:bg-slate-900!"
                                >
                                    <div className="flex items-center justify-between gap-3">
                                        <span
                                            className={`text-[52px] font-black tracking-tight transition-transform group-hover:scale-105 ${numberColor}`}
                                        >
                                            0{index + 1}
                                        </span>
                                        <span
                                            className={`flex size-10 shrink-0 items-center justify-center rounded-xl text-xl transition-transform group-hover:rotate-12 ${badgeColor}`}
                                            aria-hidden="true"
                                        >
                                            <Icon />
                                        </span>
                                    </div>
                                    <h2 className="mt-5 text-sm font-black tracking-wider text-slate-800 uppercase dark:text-slate-200">
                                        {title}
                                    </h2>
                                    <p className="mt-2 text-xs leading-relaxed font-semibold text-slate-500 dark:text-slate-400">
                                        {description}
                                    </p>
                                </Card>
                            </li>
                        ))}
                    </ol>
                </section>

                <section aria-labelledby="faq-title" className="mx-auto max-w-3xl space-y-6 pb-8">
                    <header className="space-y-1 text-center">
                        <h2 id="faq-title" className="text-xl font-black tracking-tight uppercase">
                            Câu Hỏi Thường Gặp <span className="text-[#ee4d2d]">(FAQ)</span>
                        </h2>
                        <p className="text-xs font-bold text-slate-500 dark:text-slate-400">
                            Giải đáp mọi thắc mắc của bạn về cơ chế hoàn tiền tự động
                        </p>
                    </header>
                    <Card className="rounded-2xl! border-slate-100! bg-white! shadow-sm dark:border-slate-800! dark:bg-slate-900!">
                        <Collapse
                            bordered={false}
                            defaultActiveKey={['0']}
                            expandIconPlacement="end"
                            className="bg-transparent!"
                            classNames={{
                                header: 'px-0! py-4! text-[14px]! font-extrabold! text-slate-800! dark:text-slate-100!',
                                body: 'px-0!',
                            }}
                            items={faqs.map(({ children, ...item }) => ({
                                ...item,
                                className: 'border-slate-100! dark:border-slate-800/50!',
                                children: (
                                    <p className="text-[13px] leading-relaxed font-medium text-slate-600 dark:text-slate-400">
                                        {children}
                                    </p>
                                ),
                            }))}
                        />
                    </Card>
                </section>
            </div>
        </PublicLayout>
    );
}
