import {
    CheckCircleFilled,
    CloseOutlined,
    CopyOutlined,
    LinkOutlined,
    ReloadOutlined,
    ShoppingOutlined,
    WarningOutlined,
} from '@ant-design/icons';
import { Alert, Button, Card, Empty, Input, Modal, Tag, message } from 'antd';
import { useEffect, useRef, useState } from 'react';
import type { FormEvent } from 'react';
import type { InputRef } from 'antd';
import ShopeeOffers from './ShopeeOffers';

const platforms = [
    {
        key: 'shopee',
        id: 1,
        label: 'Shopee',
        icon: '/icon/shopee.webp',
        hosts: ['shopee.vn', 'shp.ee', 'shope.ee', 'shopee.co.id', 'shopee.sg'],
    },
    { key: 'tiktok', id: 2, label: 'TikTok Shop', icon: '/icon/tiktok.webp', hosts: ['tiktok.com', 'vt.tiktok.com'] },
    { key: 'lazada', id: 3, label: 'Lazada', icon: '/icon/lazada.webp', hosts: ['lazada.vn', 's.lazada.vn'] },
    {
        key: 'shopeefood',
        id: 4,
        label: 'S.P Food',
        icon: '/icon/shopeefood.webp',
        hosts: ['spf.shopee.vn', 'shopeefood.vn', 'shopeefood.shopee.vn'],
    },
] as const;
const displayOrder = [1, 2, 3, 4];
export type Platforms = Partial<Record<(typeof platforms)[number]['key'], boolean>>;

type LinkResult = {
    shortLink?: string;
    affiliateLink?: string;
    longLink?: string;
    productInfo?: {
        productName?: string;
        shopName?: string;
        imageUrl?: string;
        commission?: number | string;
        commission_min_rate?: number;
        commission_max_rate?: number;
        isXtra?: boolean;
    };
};

const money = new Intl.NumberFormat('vi-VN', { style: 'currency', currency: 'VND', maximumFractionDigits: 0 });

function webUrl(value?: string) {
    if (!value) return undefined;
    try {
        const url = new URL(value);
        return url.protocol === 'http:' || url.protocol === 'https:' ? url : undefined;
    } catch {
        return undefined;
    }
}

function detectPlatform(input: string) {
    const text = input.trim();
    if (!text) return undefined;
    const url = webUrl(/^[\w+.-]+:\/\//.test(text) ? text : `https://${text}`);
    if (!url || url.username || url.password) return undefined;
    const platform = platforms.find(({ hosts }) =>
        hosts.some((host) => url.hostname === host || url.hostname.endsWith(`.${host}`)),
    );
    return platform ? { platform, url } : undefined;
}

function xsrfToken() {
    const cookie = document.cookie
        .split(';')
        .map((part) => part.trim())
        .find((part) => part.startsWith('XSRF-TOKEN='));
    return cookie ? decodeURIComponent(cookie.slice('XSRF-TOKEN='.length)) : '';
}

export default function LinkConverter({ enabled }: { enabled: Platforms }) {
    const options = displayOrder.flatMap((id) =>
        platforms.filter((platform) => platform.id === id && enabled[platform.key]),
    );
    const [selected, setSelected] = useState<number | undefined>(options[0]?.id);
    const inputRef = useRef<InputRef>(null);
    const [input, setInput] = useState('');
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState('');
    const [result, setResult] = useState<LinkResult>();
    const [notice, holder] = message.useMessage();
    const resultUrl = webUrl(result?.shortLink) ?? webUrl(result?.affiliateLink) ?? webUrl(result?.longLink);
    const product = result?.productInfo;
    const productImage = webUrl(product?.imageUrl);
    const commission = Number(product?.commission ?? 0);
    const minRate = product?.commission_min_rate ?? 56;
    const maxRate = product?.commission_max_rate ?? 84;
    const parsed = detectPlatform(input);
    const selectedPlatform = platforms.find((platform) => platform.id === selected);
    const validLink = Boolean(parsed && parsed.platform.id === selected && enabled[parsed.platform.key]);

    useEffect(() => {
        if (!options.some((option) => option.id === selected)) setSelected(options[0]?.id);
    }, [enabled, selected, options]);

    function updateInput(value: string) {
        setInput(value);
        setError('');
        setResult(undefined);
        const detected = detectPlatform(value)?.platform;
        if (detected && enabled[detected.key]) setSelected(detected.id);
    }

    function clear() {
        setInput('');
        setError('');
        setResult(undefined);
    }

    async function paste() {
        try {
            const value = await navigator.clipboard.readText();
            if (value) updateInput(value.trim());
        } catch {
            notice.error('Không thể đọc bộ nhớ tạm. Hãy dán liên kết vào ô nhập.');
        }
    }

    async function convert(event: FormEvent<HTMLFormElement>) {
        event.preventDefault();
        if (loading) return;
        setError('');
        if (!parsed || parsed.platform.id !== selected || !enabled[parsed.platform.key]) {
            setError('Vui lòng nhập liên kết hợp lệ cho sàn đang chọn.');
            return;
        }
        setLoading(true);
        try {
            const response = await fetch('/app-data/link/convert', {
                method: 'POST',
                headers: {
                    Accept: 'application/json',
                    'Content-Type': 'application/json',
                    'X-XSRF-TOKEN': xsrfToken(),
                },
                body: JSON.stringify({ originalLink: parsed.url.href, type: selected }),
            });
            const payload: { success?: boolean; data?: LinkResult; message?: string } = await response.json();
            if (response.status === 401 || response.status === 419)
                setError('Phiên đăng nhập đã hết hạn. Vui lòng tải lại trang và đăng nhập.');
            else if (!response.ok || !payload.success || !payload.data) {
                setError(
                    response.status >= 500
                        ? 'Không thể chuyển đổi liên kết. Vui lòng thử lại hoặc dùng liên kết khác.'
                        : payload.message || 'Liên kết sản phẩm không hợp lệ.',
                );
            } else if (
                ![payload.data.shortLink, payload.data.affiliateLink, payload.data.longLink].some((link) =>
                    webUrl(link),
                )
            ) {
                setError('Máy chủ chưa trả về liên kết hoàn tiền hợp lệ.');
            } else setResult(payload.data);
        } catch {
            setError('Không thể kết nối đến máy chủ. Vui lòng thử lại sau.');
        } finally {
            setLoading(false);
        }
    }

    async function copy(value = resultUrl?.href) {
        if (!value) return;
        try {
            await navigator.clipboard.writeText(value);
            notice.success('Đã sao chép link!');
        } catch {
            notice.error('Không thể sao chép tự động. Bạn có thể chọn và sao chép liên kết.');
        }
    }

    const affiliate = result?.affiliateLink || result?.shortLink || result?.longLink || '';

    return (
        <div className="w-full">
            {holder}
            <Card
                className="relative overflow-hidden rounded-2xl border border-slate-100 bg-white shadow-sm dark:border-slate-800 dark:bg-slate-900"
                styles={{ body: { padding: 12 } }}
            >
                <div
                    aria-hidden="true"
                    className="pointer-events-none absolute -right-10 -top-10 size-32 rounded-full bg-orange-500/5 blur-[40px]"
                />
                {options.length === 0 ? (
                    <Empty description="Hiện chưa có sàn nào mở chuyển đổi liên kết." />
                ) : (
                    <>
                        <div className="relative mb-3 rounded-2xl border border-slate-100 bg-slate-50 p-2.5 dark:border-slate-700/50 dark:bg-slate-800/40 sm:mb-8 sm:rounded-3xl sm:p-5">
                            <div className="mb-2 flex items-center gap-2 sm:mb-4">
                                <span className="h-3.5 w-1.5 rounded-full bg-[#ee4d2d] sm:h-4" />
                                <h2 className="m-0 text-xs font-black uppercase tracking-wider text-slate-800 dark:text-slate-100 sm:text-sm sm:tracking-widest">
                                    Chọn Kênh Quy Đổi
                                </h2>
                            </div>
                            <div className="grid grid-cols-2 justify-center gap-2 sm:grid-cols-3 sm:gap-3 lg:grid-cols-4">
                                {options.map((platform) => {
                                    const active = selected === platform.id;
                                    return (
                                        <button
                                            key={platform.id}
                                            type="button"
                                            disabled={loading}
                                            aria-pressed={active}
                                            onClick={() => {
                                                setSelected(platform.id);
                                                clear();
                                            }}
                                            className={`flex w-full items-center justify-center gap-1.5 rounded-xl border-2 p-1.5 text-left transition-all sm:justify-start sm:gap-3 sm:rounded-2xl sm:p-3 ${active ? 'scale-[1.01] border-[#ee4d2d] bg-orange-50 shadow-sm shadow-orange-500/10 dark:bg-orange-950/30' : 'border-slate-100 bg-white shadow-sm hover:border-slate-300 dark:border-slate-700 dark:bg-slate-800 dark:hover:border-slate-600'}`}
                                        >
                                            <span className="flex size-7 shrink-0 items-center justify-center overflow-hidden rounded-lg bg-slate-50 dark:bg-slate-900 sm:size-10 sm:rounded-xl">
                                                <img
                                                    src={platform.icon}
                                                    alt={`${platform.label} logo`}
                                                    className="size-4 object-contain sm:size-[22px]"
                                                />
                                            </span>
                                            <span className="flex flex-col">
                                                <span
                                                    className={`hidden text-[9px] font-bold uppercase tracking-widest sm:block ${active ? 'text-[#ee4d2d]' : 'text-slate-400'}`}
                                                >
                                                    Hoàn tiền
                                                </span>
                                                <span
                                                    className={`flex items-center gap-1 text-xs font-bold sm:gap-1.5 sm:text-sm ${active ? 'text-slate-800 dark:text-slate-100' : 'text-slate-500'}`}
                                                >
                                                    {platform.label}
                                                </span>
                                            </span>
                                        </button>
                                    );
                                })}
                            </div>
                        </div>

                        <div className="mb-2 flex select-none justify-center sm:mb-4">
                            <img
                                src="/saffi_gold.webp"
                                alt="Saffi Gold"
                                className="size-10 cursor-pointer object-contain transition-transform duration-500 hover:-rotate-6 hover:scale-110 sm:size-20"
                            />
                        </div>
                        <div className="mb-3 text-center sm:mb-8">
                            <h1 className="mb-1 text-base font-black tracking-tight text-slate-800 dark:text-slate-100 sm:mb-2 sm:text-2xl">
                                Chuyển Đổi và Xem Thông Tin Hoàn Tiền
                            </h1>
                            <p className="m-0 text-xs font-medium text-slate-500 dark:text-slate-400 sm:text-sm">
                                {selected === 4 ? (
                                    <>
                                        Dán link quán hoặc món <strong>ShopeeFood</strong>
                                    </>
                                ) : (
                                    <>
                                        Dán link sản phẩm <strong>{selectedPlatform?.label || 'Shopee'}</strong>
                                    </>
                                )}{' '}
                                vào bên dưới để nhận hoàn tiền.
                            </p>
                        </div>

                        <form className="relative flex flex-col gap-4" onSubmit={convert}>
                            <Input
                                ref={inputRef}
                                aria-label="Liên kết sản phẩm"
                                prefix={<LinkOutlined className="text-slate-400" />}
                                suffix={
                                    !input && (
                                        <Button
                                            size="small"
                                            type="primary"
                                            ghost
                                            className="rounded-lg text-[10px] font-bold"
                                            disabled={loading}
                                            onClick={() => void paste()}
                                        >
                                            Dán nhanh
                                        </Button>
                                    )
                                }
                                placeholder={
                                    selected === 4 ? 'Dán link ShopeeFood tại đây' : 'Dán link sản phẩm tại đây'
                                }
                                size="large"
                                disabled={loading}
                                allowClear
                                className="rounded-xl font-semibold"
                                value={input}
                                onChange={(event) => updateInput(event.target.value)}
                            />
                            {input && !validLink && (
                                <div className="flex items-center gap-2 px-2 text-xs font-semibold text-amber-600">
                                    <WarningOutlined />
                                    Không nhận dạng được định dạng link. Vui lòng kiểm tra lại.
                                </div>
                            )}
                            {parsed && validLink && (
                                <div className="flex items-center gap-2 px-2 text-xs font-semibold text-emerald-600 dark:text-emerald-400">
                                    <span className="text-sm">✨</span>Đã tự động nhận diện link{' '}
                                    <strong>{parsed.platform.label}</strong>
                                </div>
                            )}
                            <Button
                                type="primary"
                                htmlType="submit"
                                block
                                size="large"
                                loading={loading}
                                disabled={loading || !input.trim()}
                                className="!h-[52px] rounded-xl !text-sm !font-bold uppercase !tracking-widest shadow-none!"
                            >
                                {loading ? 'Đang chuyển đổi' : 'Hoàn tiền'}
                            </Button>
                            {error && <Alert type="error" showIcon closable title={error} className="rounded-xl" />}
                        </form>

                        {enabled.shopee && (
                            <div
                                className="mt-6 border-t border-slate-100 pt-6 dark:border-slate-800"
                                hidden={selected !== 1}
                            >
                                <ShopeeOffers
                                    onSelect={(link) => {
                                        updateInput(link);
                                        inputRef.current?.focus();
                                        inputRef.current?.input?.scrollIntoView({
                                            block: 'center',
                                            behavior: 'smooth',
                                        });
                                    }}
                                />
                            </div>
                        )}
                    </>
                )}
            </Card>

            <Modal
                open={Boolean(result)}
                title={null}
                footer={null}
                width={560}
                centered
                closable={false}
                onCancel={() => setResult(undefined)}
                destroyOnHidden
                styles={{ container: { padding: 0, overflow: 'hidden', borderRadius: 24 }, body: { padding: 0 } }}
            >
                {resultUrl && (
                    <div className="relative overflow-hidden bg-white dark:bg-[#0b0f19]">
                        <div
                            className={`absolute inset-x-0 top-0 h-1.5 ${selected === 2 ? 'bg-slate-900' : product ? 'bg-gradient-to-r from-orange-500 via-[#ee4d2d] to-yellow-500' : 'bg-gradient-to-r from-emerald-500 to-teal-500'}`}
                        />
                        <header className="relative flex min-h-[68px] items-center border-b border-slate-100 bg-slate-50 px-5 py-4 dark:border-slate-800 dark:bg-slate-900 sm:px-6">
                            {product ? (
                                <h2 className="m-0 pr-10 text-xs font-extrabold uppercase tracking-[0.1em] text-slate-800 dark:text-slate-100">
                                    Chi tiết hoàn tiền
                                </h2>
                            ) : (
                                <div className="flex items-center gap-3">
                                    <span className="flex size-10 items-center justify-center rounded-xl border border-emerald-500/20 bg-emerald-500/10 text-xl text-emerald-600">
                                        <CheckCircleFilled />
                                    </span>
                                    <h2 className="m-0 text-xs font-extrabold uppercase tracking-[0.1em] text-slate-800 dark:text-slate-100">
                                        Đã chuyển đổi thành công!
                                    </h2>
                                </div>
                            )}
                            <Button
                                type="text"
                                aria-label="Đóng"
                                icon={<CloseOutlined />}
                                onClick={() => setResult(undefined)}
                                className="!absolute right-3 top-1/2 !flex size-8 -translate-y-1/2 items-center justify-center !rounded-lg !text-slate-400 hover:!bg-slate-200 hover:!text-slate-700 dark:hover:!bg-slate-800 dark:hover:!text-white"
                            />
                        </header>

                        <div className="flex flex-col gap-5 p-5 sm:gap-6 sm:p-6">
                            {product && (
                                <>
                                    <div className="flex items-start gap-4">
                                        {productImage && (
                                            <div className="relative flex size-24 shrink-0 items-center justify-center overflow-hidden rounded-2xl border border-slate-200/70 bg-white p-1.5 dark:border-slate-700 dark:bg-slate-900 sm:size-28">
                                                <img
                                                    src={productImage.href}
                                                    alt={product.productName || ''}
                                                    className="max-h-full max-w-full object-contain"
                                                />
                                                {product.isXtra && selected !== 2 && (
                                                    <span className="absolute inset-x-0 bottom-0 bg-[#ee4d2d] py-0.5 text-center text-[9px] font-extrabold uppercase tracking-widest text-white">
                                                        Xtra
                                                    </span>
                                                )}
                                            </div>
                                        )}
                                        <div className="min-w-0 flex-1 pt-0.5">
                                            <div className="mb-1.5 flex min-w-0 items-center gap-1.5">
                                                <Tag
                                                    color={
                                                        selected === 2 ? 'default' : selected === 3 ? 'blue' : 'volcano'
                                                    }
                                                    className="m-0 shrink-0 border-0 text-[9px] font-extrabold uppercase tracking-widest"
                                                >
                                                    {selected === 2
                                                        ? 'TÓP-TÓP'
                                                        : selected === 3
                                                          ? 'LAZADA'
                                                          : selected === 4
                                                            ? 'S.P FOOD'
                                                            : 'SỘP-PE'}
                                                </Tag>
                                                {product.shopName && (
                                                    <span className="truncate text-xs font-semibold text-slate-500 dark:text-slate-400">
                                                        {product.shopName}
                                                    </span>
                                                )}
                                            </div>
                                            {product.productName && (
                                                <h3 className="m-0 line-clamp-2 text-sm font-bold leading-relaxed text-slate-900 dark:text-slate-100 sm:text-base">
                                                    {product.productName}
                                                </h3>
                                            )}
                                        </div>
                                    </div>

                                    {commission > 0 && (
                                        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                                            <div className="flex items-center gap-3 rounded-2xl border border-[#ee4d2d]/10 bg-[#ee4d2d]/[0.03] p-4">
                                                <span className="flex size-10 shrink-0 items-center justify-center rounded-full bg-[#ee4d2d] text-base font-extrabold text-white shadow-sm">
                                                    %
                                                </span>
                                                <div className="min-w-0">
                                                    <div className="text-[10px] font-bold uppercase tracking-[0.08em] text-[#ee4d2d]">
                                                        Hoa hồng đối tác
                                                    </div>
                                                    <div className="mt-0.5 text-lg font-extrabold tracking-tight text-[#ee4d2d]">
                                                        {money.format(commission)}
                                                    </div>
                                                </div>
                                            </div>
                                            <div className="flex items-center gap-3 rounded-2xl border border-emerald-500/10 bg-emerald-500/[0.03] p-4">
                                                <span className="flex size-10 shrink-0 items-center justify-center rounded-full bg-emerald-500 text-white shadow-sm">
                                                    <ShoppingOutlined />
                                                </span>
                                                <div className="min-w-0">
                                                    <div className="text-[10px] font-bold uppercase tracking-[0.08em] text-emerald-600 dark:text-emerald-400">
                                                        Saffi hoàn tiền cho bạn
                                                    </div>
                                                    <div className="mt-1 text-xs font-bold leading-relaxed text-emerald-600 dark:text-emerald-400">
                                                        Từ {money.format((commission * minRate) / 100)} đến{' '}
                                                        {money.format((commission * maxRate) / 100)}
                                                    </div>
                                                </div>
                                            </div>
                                        </div>
                                    )}
                                </>
                            )}

                            <div className="flex min-w-0 items-center gap-2 rounded-xl border border-slate-200 bg-slate-50 p-3 dark:border-slate-700 dark:bg-slate-800">
                                <span
                                    className="min-w-0 flex-1 truncate select-all text-xs font-medium text-slate-600 dark:text-slate-400"
                                    title={affiliate}
                                >
                                    {affiliate}
                                </span>
                                <Button
                                    type="primary"
                                    ghost
                                    size="small"
                                    icon={<CopyOutlined />}
                                    onClick={() => void copy(affiliate)}
                                    className="shrink-0 rounded-lg px-3 text-xs font-bold"
                                >
                                    Copy
                                </Button>
                            </div>

                            <div className="flex flex-col gap-3 sm:flex-row">
                                {!product && (
                                    <Button
                                        block
                                        href={affiliate}
                                        target="_blank"
                                        rel="noopener noreferrer"
                                        className="h-[52px] flex-1 rounded-2xl font-bold"
                                    >
                                        MỞ LINK TRỰC TIẾP
                                    </Button>
                                )}
                                <Button
                                    type="primary"
                                    block
                                    size="large"
                                    href={affiliate}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    style={{ height: 52, minHeight: 52 }}
                                    className="min-w-0 flex-1 !whitespace-nowrap !rounded-2xl !border-[#ee4d2d] !bg-[#ee4d2d] !px-2 !text-[13px] !font-extrabold !tracking-[0.1em] !shadow-lg !shadow-[#ee4d2d]/25 hover:!border-[#f05d40] hover:!bg-[#f05d40] sm:!px-4"
                                >
                                    <span className="inline-flex max-w-full flex-nowrap items-center justify-center gap-2 leading-none">
                                        <svg
                                            xmlns="http://www.w3.org/2000/svg"
                                            width="18"
                                            height="18"
                                            viewBox="0 0 24 24"
                                            fill="none"
                                            stroke="currentColor"
                                            strokeWidth="2"
                                            strokeLinecap="round"
                                            strokeLinejoin="round"
                                            className="-mt-px size-4 shrink-0 sm:size-[18px]"
                                            aria-hidden="true"
                                        >
                                            <path d="M6 2 3 6v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V6l-3-4Z" />
                                            <line x1="3" x2="21" y1="6" y2="6" />
                                            <path d="M16 10a4 4 0 0 1-8 0" />
                                        </svg>
                                        <span>MỞ ĐỂ MUA HÀNG NGAY</span>
                                    </span>
                                </Button>
                            </div>

                            <div className="flex flex-col items-start justify-between gap-3 border-t border-slate-100 pt-4 dark:border-slate-800 sm:flex-row sm:items-center sm:gap-4">
                                <Button
                                    icon={<ReloadOutlined />}
                                    onClick={clear}
                                    className="rounded-xl text-xs font-bold"
                                >
                                    Mua sản phẩm khác
                                </Button>
                                <span className="text-left text-[10px] font-semibold leading-relaxed text-slate-400 sm:max-w-[55%] sm:text-right">
                                    Hệ thống tự động phát hiện và tối ưu hóa hoa hồng tốt nhất cho bạn.
                                </span>
                            </div>
                        </div>
                    </div>
                )}
            </Modal>
        </div>
    );
}
