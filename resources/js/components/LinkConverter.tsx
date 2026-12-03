import { Alert, Button, Card, Empty, Input, Modal, Radio, Tag, message } from 'antd';
import { useRef, useState } from 'react';
import type { InputRef } from 'antd';
import ShopeeOffers from './ShopeeOffers';
import type { FormEvent } from 'react';

const platforms = [
    {
        key: 'shopeefood',
        id: 4,
        label: 'ShopeeFood',
        hosts: ['spf.shopee.vn', 'shopeefood.vn', 'shopeefood.shopee.vn'],
    },
    { key: 'shopee', id: 1, label: 'Shopee', hosts: ['shopee.vn', 'shp.ee', 'shope.ee', 'shopee.co.id', 'shopee.sg'] },
    { key: 'tiktok', id: 2, label: 'TikTok Shop', hosts: ['tiktok.com'] },
    { key: 'lazada', id: 3, label: 'Lazada', hosts: ['lazada.vn'] },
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
    };
};

const money = new Intl.NumberFormat('vi-VN', { style: 'currency', currency: 'VND', maximumFractionDigits: 0 });

function webUrl(value: string | undefined) {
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
    const commission = Number(product?.commission ?? 0);
    const image = webUrl(product?.imageUrl);

    function updateInput(value: string) {
        setInput(value);
        setError('');
        const detected = detectPlatform(value)?.platform;
        if (detected) setSelected(detected.id);
    }

    async function convert(event: FormEvent<HTMLFormElement>) {
        event.preventDefault();
        if (loading) return;
        setError('');
        const detected = detectPlatform(input);
        if (!detected || detected.platform.id !== selected) {
            setError('Vui lòng nhập liên kết sản phẩm hợp lệ cho sàn đã chọn.');
            return;
        }
        if (!enabled[detected.platform.key]) {
            setError(`${detected.platform.label} hiện chưa hỗ trợ chuyển link.`);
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
                body: JSON.stringify({ originalLink: detected.url.href, type: selected }),
            });
            const payload: { success?: boolean; data?: LinkResult; message?: string } = await response.json();
            if (response.status === 401 || response.status === 419) {
                setError('Phiên đăng nhập đã hết hạn. Vui lòng tải lại trang và đăng nhập.');
            } else if (!response.ok || !payload.success || !payload.data) {
                setError(
                    response.status >= 500
                        ? 'Không thể chuyển đổi liên kết. Vui lòng thử lại hoặc dùng liên kết khác.'
                        : payload.message || 'Liên kết sản phẩm không hợp lệ.',
                );
            } else if (
                !webUrl(payload.data.shortLink) &&
                !webUrl(payload.data.affiliateLink) &&
                !webUrl(payload.data.longLink)
            ) {
                setError('Máy chủ chưa trả về liên kết hoàn tiền hợp lệ.');
            } else {
                setResult(payload.data);
            }
        } catch {
            setError('Không thể kết nối đến máy chủ. Vui lòng thử lại sau.');
        } finally {
            setLoading(false);
        }
    }

    async function copy() {
        if (!resultUrl) return;
        try {
            await navigator.clipboard.writeText(resultUrl.href);
            notice.success('Đã sao chép liên kết!');
        } catch {
            notice.error('Không thể sao chép tự động. Bạn có thể sao chép liên kết trong ô.');
        }
    }

    return (
        <div className="space-y-5">
            <Card title={<h2 className="text-lg font-extrabold">Chuyển đổi liên kết hoàn tiền</h2>}>
                {holder}
                {options.length === 0 ? (
                    <Empty description="Hiện chưa có sàn nào mở chuyển đổi liên kết." />
                ) : (
                    <form className="space-y-4" onSubmit={convert}>
                        <Radio.Group
                            aria-label="Sàn mua sắm"
                            value={selected}
                            onChange={(event) => {
                                setSelected(event.target.value);
                                setError('');
                            }}
                            className="flex flex-wrap gap-y-2"
                        >
                            {options.map(({ id, label }) => (
                                <Radio.Button key={id} value={id} disabled={loading}>
                                    {label}
                                </Radio.Button>
                            ))}
                        </Radio.Group>
                        <div className="flex flex-col gap-2 sm:flex-row">
                            <Input
                                ref={inputRef}
                                aria-label="Liên kết sản phẩm"
                                placeholder="Dán liên kết sản phẩm vào đây"
                                size="large"
                                allowClear
                                value={input}
                                onChange={(event) => updateInput(event.target.value)}
                                disabled={loading}
                            />
                            <Button
                                size="large"
                                type="primary"
                                htmlType="submit"
                                loading={loading}
                                disabled={!input.trim()}
                            >
                                Chuyển đổi
                            </Button>
                        </div>
                        {error && <Alert type="error" showIcon title={error} />}
                    </form>
                )}
                <Modal
                    open={Boolean(result)}
                    title="Chuyển đổi thành công"
                    onCancel={() => setResult(undefined)}
                    footer={null}
                >
                    {resultUrl && (
                        <div className="space-y-4">
                            {product?.productName && (
                                <div className="flex items-start gap-3">
                                    {image && (
                                        <img src={image.href} alt="" className="size-16 rounded-lg object-cover" />
                                    )}
                                    <div>
                                        <h3 className="font-semibold">{product.productName}</h3>
                                        {product.shopName && <p className="text-slate-500">{product.shopName}</p>}
                                        {commission > 0 && (
                                            <Tag color="green">
                                                Hoàn tiền{' '}
                                                {money.format((commission * (product.commission_min_rate ?? 0)) / 100)}
                                                {' – '}
                                                {money.format((commission * (product.commission_max_rate ?? 0)) / 100)}
                                            </Tag>
                                        )}
                                    </div>
                                </div>
                            )}
                            <Input aria-label="Liên kết hoàn tiền" value={resultUrl.href} readOnly />
                            <div className="flex flex-wrap gap-2">
                                <Button onClick={() => void copy()}>Sao chép liên kết</Button>
                                <Button type="primary" href={resultUrl.href} target="_blank" rel="noopener noreferrer">
                                    Mua ngay
                                </Button>
                            </div>
                        </div>
                    )}
                </Modal>
            </Card>
            {enabled.shopee && (
                <div hidden={selected !== 1}>
                    <ShopeeOffers
                        onSelect={(link) => {
                            updateInput(link);
                            inputRef.current?.focus();
                            inputRef.current?.input?.scrollIntoView({ block: 'center', behavior: 'smooth' });
                        }}
                    />
                </div>
            )}
        </div>
    );
}
