import { Head } from '@inertiajs/react';
import { Card, Collapse } from 'antd';
import PublicLayout from '../layouts/PublicLayout';

const steps = [
    {
        title: 'COPY LINK SHOPEE',
        description:
            'Sao chép liên kết sản phẩm bạn yêu thích trực tiếp trên ứng dụng Shopee (hoặc bất kỳ trình duyệt nào).',
    },
    {
        title: 'DÁN & CHUYỂN ĐỔI',
        description:
            'Mở Saffi, dán liên kết vừa copy vào ô công cụ. Hệ thống sẽ tự động chuyển đổi thành đường link hoàn tiền thông minh trong 1 giây.',
    },
    {
        title: 'MUA SẮM & NHẬN TIỀN',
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
            'Đơn hàng có thể không được ghi nhận hoàn tiền nếu bạn hủy đơn hoặc trả hàng hoàn tiền, hoặc sử dụng các trình duyệt bật chặn quảng cáo AdBlock làm mất cookie đối soát của Shopee. Hãy đảm bảo click link chuyển đổi và đặt hàng ngay lập tức trên app Shopee sạch.Cashback có thể bị hủy từ sàn, Saffi là trung gian nên không được cung cấp lý do cụ thể, nhưng luôn sẵn sàng gửi thông tin đối soát từ sàn cho bạn để đảm bảo hệ thống minh bạch. Vui lòng liên hệ Hỗ trợ để được cung cấp thêm thông tin.',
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
            <div className="space-y-8">
                <h1 className="text-center text-3xl font-black">Hướng dẫn sử dụng</h1>
                <div className="grid gap-4 md:grid-cols-3">
                    {steps.map(({ title, description }) => (
                        <Card key={title} title={title}>
                            {description}
                        </Card>
                    ))}
                </div>
                <section aria-labelledby="faq-title" className="space-y-4">
                    <h2 id="faq-title" className="text-xl font-bold">
                        Câu hỏi thường gặp
                    </h2>
                    <Collapse accordion defaultActiveKey="0" items={faqs} />
                </section>
            </div>
        </PublicLayout>
    );
}
