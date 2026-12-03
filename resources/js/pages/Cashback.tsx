import { Head } from '@inertiajs/react';
import { Carousel, Collapse, Tabs } from 'antd';
import LinkConverter, { type Platforms } from '../components/LinkConverter';
import PublicLayout from '../layouts/PublicLayout';

const steps = [
    ['Tìm sản phẩm & Chia sẻ', 'Mở ứng dụng Shopee, TikTok hoặc Lazada, chọn sản phẩm và nhấn Chia sẻ.'],
    ['Sao chép đường dẫn', 'Chọn Sao chép đường dẫn trong menu chia sẻ.'],
    ['Dán link vào Saffi', 'Dán link vừa sao chép vào công cụ chuyển đổi để xem thông tin hoàn tiền.'],
    ['Mua sắm & Nhận hoàn tiền', 'Mở sàn bằng liên kết đã chuyển đổi và mua sắm như bình thường.'],
];

export default function Cashback({ platforms }: { platforms: Platforms }) {
    return (
        <PublicLayout>
            <Head title="Quy đổi hoàn tiền | Saffi" />
            <div className="space-y-4">
                <Collapse
                    items={[
                        {
                            key: 'guide',
                            label: 'Lưu ý quan trọng & Hướng dẫn',
                            children: (
                                <Tabs
                                    items={[
                                        {
                                            key: 'notes',
                                            label: 'Lưu ý quan trọng',
                                            children: (
                                                <ul className="list-disc space-y-2 pl-5">
                                                    <li>
                                                        Xóa các sản phẩm tương tự trong giỏ trước khi mua qua liên kết
                                                        Saffi.
                                                    </li>
                                                    <li>
                                                        Hoàn tất thanh toán trong cùng phiên ngay sau khi nhấn link.
                                                    </li>
                                                    <li>Sàn đối tác quyết định trạng thái đơn và kết quả đối soát.</li>
                                                    <li>
                                                        Thao tác mua hàng bình thường để tránh bị hệ thống sàn đánh dấu
                                                        là spam.
                                                    </li>
                                                    <li>Ghi nhận dự kiến trong 24 giờ, duyệt hoàn trong 7–14 ngày.</li>
                                                </ul>
                                            ),
                                        },
                                        {
                                            key: 'steps',
                                            label: 'Hướng dẫn mua hàng',
                                            children: (
                                                <Carousel arrows>
                                                    {steps.map(([title, detail], index) => (
                                                        <div key={title} className="text-center">
                                                            <img
                                                                src={`/step/${index + 1}.jpg`}
                                                                alt={title}
                                                                className="mx-auto mb-3 max-h-56 max-w-full"
                                                            />
                                                            <h2 className="font-bold">{title}</h2>
                                                            <p className="pb-8">{detail}</p>
                                                        </div>
                                                    ))}
                                                </Carousel>
                                            ),
                                        },
                                    ]}
                                />
                            ),
                        },
                    ]}
                />
                <LinkConverter enabled={platforms} />
            </div>
        </PublicLayout>
    );
}
