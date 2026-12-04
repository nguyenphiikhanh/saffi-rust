import {
    CheckCircleOutlined,
    ClockCircleOutlined,
    DownOutlined,
    LeftOutlined,
    RightOutlined,
    WarningOutlined,
} from '@ant-design/icons';
import { Head } from '@inertiajs/react';
import { Button, Carousel } from 'antd';
import type { CarouselRef } from 'antd';
import { useRef, useState } from 'react';
import LinkConverter, { type Platforms } from '../components/LinkConverter';
import PublicLayout from '../layouts/PublicLayout';

const notes = [
    <>
        Vui lòng <strong>xóa các sản phẩm tương tự</strong> có sẵn trong giỏ trước khi{' '}
        <strong>mua hàng qua Saffi</strong> để tránh lỗi ghi đè nguồn tracking.
    </>,
    <>
        <strong>Giao dịch liền mạch:</strong> Hoàn tất thanh toán <strong>trong cùng một phiên</strong> ngay sau khi mở
        link để cookie được lưu vết chính xác.
    </>,
    <>
        <strong>Ghi nhận tự động:</strong> Trạng thái đơn do <strong>sàn đối tác quyết định</strong>. Saffi hỗ trợ đối
        soát kỹ thuật nhưng không thể can thiệp kết quả.
    </>,
    <>
        Mua hàng với <strong>tốc độ thao tác bình thường</strong>; thao tác quá nhanh có thể bị hệ thống sàn đánh dấu là{' '}
        <strong>bot/spam</strong> và từ chối hoàn tiền.
    </>,
];

const steps = [
    {
        title: 'Tìm sản phẩm & Chia sẻ',
        detail: (
            <>
                Mở ứng dụng Shopee hoặc TikTok, chọn sản phẩm cần mua và nhấn{' '}
                <strong className="text-[#ee4d2d]">Chia sẻ</strong>.
            </>
        ),
        image: '/step/1.jpg',
    },
    {
        title: 'Sao chép đường dẫn',
        detail: (
            <>
                Trong menu chia sẻ, chọn <strong className="text-[#ee4d2d]">Sao chép đường dẫn</strong>.
            </>
        ),
        image: '/step/2.jpg',
    },
    {
        title: 'Dán link vào Saffi',
        detail: (
            <>
                Trở lại Saffi, dán link vào ô nhập bên dưới rồi nhấn{' '}
                <strong className="text-[#ee4d2d]">Hoàn tiền</strong> để xem thông tin.
            </>
        ),
        image: '/step/3.jpg',
    },
    {
        title: 'Mua sắm & Nhận hoàn tiền',
        detail: (
            <>
                Mở sàn bằng liên kết đã chuyển đổi và mua sắm bình thường. Tiền hoàn sẽ được{' '}
                <strong className="text-[#ee4d2d]">tự động tích lũy</strong> vào tài khoản Saffi.
            </>
        ),
        image: '/step/4.jpg',
    },
];

export default function Cashback({ platforms }: { platforms: Platforms }) {
    const [guideOpen, setGuideOpen] = useState(false);
    const [section, setSection] = useState<'notes' | 'guide'>('notes');
    const stepsCarousel = useRef<CarouselRef>(null);

    return (
        <PublicLayout>
            <Head title="Quy đổi hoàn tiền | Saffi" />
            <div className="w-full space-y-3 pb-4 sm:space-y-4 sm:pb-6">
                <section className="overflow-hidden rounded-2xl border border-slate-100 bg-white shadow-sm dark:border-slate-800 dark:bg-slate-900">
                    <button
                        type="button"
                        aria-expanded={guideOpen}
                        onClick={() => setGuideOpen((open) => !open)}
                        className="flex w-full cursor-pointer items-center justify-between gap-3 p-4 text-left transition-colors hover:bg-slate-50 dark:hover:bg-slate-800/60 sm:p-4"
                    >
                        <span className="flex min-w-0 items-center gap-2.5">
                            <span className="flex size-8 shrink-0 items-center justify-center rounded-xl bg-amber-50 text-amber-500 dark:bg-amber-900/20 sm:size-10">
                                <WarningOutlined className="text-base sm:text-xl" />
                            </span>
                            <span className="flex min-w-0 flex-col">
                                <span className="text-xs font-bold uppercase tracking-wider text-slate-800 dark:text-slate-100 sm:text-[13px]">
                                    Lưu ý Quan trọng & Hướng dẫn
                                </span>
                                <span className="mt-0.5 text-[10px] font-bold text-slate-500 sm:text-[11px]">
                                    Bấm để xem lưu ý và cách nhận hoàn tiền
                                </span>
                            </span>
                        </span>
                        <span className="flex shrink-0 cursor-pointer items-center gap-2 text-xs font-bold text-amber-500">
                            <span>{guideOpen ? 'Ẩn' : 'Xem'}</span>
                            <DownOutlined
                                className={`text-[10px] transition-transform duration-300 ${guideOpen ? 'rotate-180' : ''}`}
                            />
                        </span>
                    </button>

                    <div
                        aria-hidden={!guideOpen}
                        inert={!guideOpen}
                        className={`grid transition-[grid-template-rows,opacity] duration-500 ease-[cubic-bezier(0.16,1,0.3,1)] ${guideOpen ? 'grid-rows-[1fr] opacity-100' : 'grid-rows-[0fr] opacity-0'}`}
                    >
                        <div className="min-h-0 overflow-hidden">
                            <div
                                className={`border-t border-slate-100 px-4 pb-4 pt-3 transition-transform duration-300 dark:border-slate-800 sm:px-5 sm:pb-5 ${guideOpen ? 'translate-y-0' : '-translate-y-2'}`}
                            >
                                <div className="mb-3 flex items-center gap-2 border-b border-slate-100 pb-2 dark:border-slate-800">
                                    <button
                                        type="button"
                                        onClick={() => setSection('notes')}
                                        className={`rounded-lg px-3 py-1 text-xs font-bold transition-all ${section === 'notes' ? 'bg-amber-500 text-white shadow-sm' : 'bg-slate-50 text-slate-500 hover:bg-slate-100 dark:bg-slate-800 dark:hover:bg-slate-700'}`}
                                    >
                                        1. Lưu ý quan trọng
                                    </button>
                                    <button
                                        type="button"
                                        onClick={() => setSection('guide')}
                                        className={`rounded-lg px-3 py-1 text-xs font-bold transition-all ${section === 'guide' ? 'bg-[#ee4d2d] text-white shadow-sm' : 'bg-slate-50 text-slate-500 hover:bg-slate-100 dark:bg-slate-800 dark:hover:bg-slate-700'}`}
                                    >
                                        2. Hướng dẫn mua hàng
                                    </button>
                                </div>

                                {section === 'notes' ? (
                                    <div>
                                        <ul className="mb-4 flex list-none flex-col gap-2 p-0 sm:gap-2.5">
                                            {notes.map((note, index) => (
                                                <li key={index} className="flex items-start gap-2 sm:gap-3">
                                                    <span className="mt-0.5 flex size-4 shrink-0 items-center justify-center rounded-full border border-amber-100 bg-amber-50 text-[9px] font-black text-amber-600 dark:border-amber-800 dark:bg-amber-900/20 dark:text-amber-500 sm:size-5 sm:text-[10px]">
                                                        {index + 1}
                                                    </span>
                                                    <p className="m-0 text-xs font-medium leading-relaxed text-slate-600 dark:text-slate-400 sm:text-[13px]">
                                                        {note}
                                                    </p>
                                                </li>
                                            ))}
                                        </ul>
                                        <div className="grid grid-cols-2 gap-2.5">
                                            <div className="flex items-center gap-2 rounded-xl border border-slate-100 bg-slate-50 p-2 dark:border-slate-700 dark:bg-slate-800 sm:gap-3 sm:p-3">
                                                <span className="flex size-7 shrink-0 items-center justify-center rounded-full bg-amber-50 text-amber-500 dark:bg-amber-900/20 sm:size-10">
                                                    <ClockCircleOutlined className="text-sm sm:text-lg" />
                                                </span>
                                                <span>
                                                    <span className="mb-0.5 block text-[9px] font-bold uppercase tracking-wider text-slate-400 sm:text-[10px]">
                                                        Ghi nhận
                                                    </span>
                                                    <strong className="text-xs text-slate-700 dark:text-slate-300 sm:text-[13px]">
                                                        Trong <span className="text-[#ee4d2d]">24h</span>
                                                    </strong>
                                                </span>
                                            </div>
                                            <div className="flex items-center gap-2 rounded-xl border border-slate-100 bg-slate-50 p-2 dark:border-slate-700 dark:bg-slate-800 sm:gap-3 sm:p-3">
                                                <span className="flex size-7 shrink-0 items-center justify-center rounded-full bg-emerald-50 text-emerald-500 dark:bg-emerald-900/20 sm:size-10">
                                                    <CheckCircleOutlined className="text-sm sm:text-lg" />
                                                </span>
                                                <span>
                                                    <span className="mb-0.5 block text-[9px] font-bold uppercase tracking-wider text-slate-400 sm:text-[10px]">
                                                        Duyệt hoàn
                                                    </span>
                                                    <strong className="text-xs text-emerald-500 sm:text-[13px]">
                                                        7 - 14 ngày
                                                    </strong>
                                                </span>
                                            </div>
                                        </div>
                                    </div>
                                ) : (
                                    <div className="relative mb-2 rounded-xl border border-dashed border-slate-200 bg-slate-50 dark:border-slate-700 dark:bg-slate-800">
                                        <Carousel
                                            ref={stepsCarousel}
                                            dots
                                            infinite
                                            speed={500}
                                            waitForAnimate
                                            className="guide-steps-carousel"
                                        >
                                            {steps.map((item) => (
                                                <div key={item.title}>
                                                    <div className="flex min-h-[190px] select-none flex-col items-center px-10 pb-8 pt-3 text-center sm:min-h-[260px] sm:px-16 sm:pb-10 sm:pt-6">
                                                        <div className="mb-2 inline-block max-w-[130px] overflow-hidden rounded-xl border border-slate-100 shadow-sm dark:border-slate-700 sm:mb-4 sm:max-w-[200px]">
                                                            <img
                                                                src={item.image}
                                                                alt={item.title}
                                                                className="pointer-events-none h-auto w-full object-cover"
                                                            />
                                                        </div>
                                                        <h2 className="mb-1 text-xs font-bold text-slate-800 dark:text-slate-200 sm:mb-2 sm:text-sm">
                                                            {item.title}
                                                        </h2>
                                                        <p className="mb-0 text-[11px] leading-relaxed text-slate-500 dark:text-slate-400 sm:text-xs">
                                                            {item.detail}
                                                        </p>
                                                    </div>
                                                </div>
                                            ))}
                                        </Carousel>
                                        <div
                                            className="pointer-events-none absolute z-10 flex items-center justify-between px-1.5 sm:px-2"
                                            style={{ inset: '0 0 24px' }}
                                        >
                                            <Button
                                                aria-label="Bước trước"
                                                shape="circle"
                                                size="small"
                                                icon={<LeftOutlined />}
                                                onClick={() => stepsCarousel.current?.prev()}
                                                style={{ pointerEvents: 'auto' }}
                                                className="shadow-sm"
                                            />
                                            <Button
                                                aria-label="Bước tiếp theo"
                                                shape="circle"
                                                size="small"
                                                icon={<RightOutlined />}
                                                onClick={() => stepsCarousel.current?.next()}
                                                style={{ pointerEvents: 'auto' }}
                                                className="shadow-sm"
                                            />
                                        </div>
                                    </div>
                                )}
                            </div>
                        </div>
                    </div>
                </section>

                <div className="mt-2 sm:mt-4">
                    <LinkConverter enabled={platforms} />
                </div>
            </div>
        </PublicLayout>
    );
}
