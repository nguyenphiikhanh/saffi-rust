import { Alert, Button, Card, Empty, Input, Spin, Tag } from 'antd';
import { useEffect, useRef, useState } from 'react';

type Product = {
    productLink: string;
    productName: string;
    imageUrl?: string;
    price: string | number;
    ratingStar: string | number;
    commissionRate: string | number;
};

type OfferPage = {
    nodes?: Product[];
    pageInfo?: { hasNextPage?: boolean };
};

const price = new Intl.NumberFormat('vi-VN', { style: 'currency', currency: 'VND' });

export default function ShopeeOffers({ onSelect }: { onSelect: (link: string) => void }) {
    const [request, setRequest] = useState({ page: 1, keyword: '' });
    const [products, setProducts] = useState<Product[]>([]);
    const [hasNext, setHasNext] = useState(false);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState(false);
    const sentinel = useRef<HTMLDivElement>(null);

    useEffect(() => {
        const controller = new AbortController();
        const query = new URLSearchParams({ page: String(request.page) });
        if (request.keyword) query.set('keyword', request.keyword);

        async function load() {
            try {
                const response = await fetch(`/app-data/link/product/list?${query}`, {
                    signal: controller.signal,
                    headers: { Accept: 'application/json' },
                });
                if (!response.ok) throw new Error('Offer request failed');
                const payload: { data?: OfferPage } = await response.json();
                if (controller.signal.aborted) return;
                const nodes = payload.data?.nodes ?? [];
                setProducts((previous) => (request.page === 1 ? nodes : [...previous, ...nodes]));
                setHasNext(Boolean(payload.data?.pageInfo?.hasNextPage));
            } catch {
                if (!controller.signal.aborted) setError(true);
            } finally {
                if (!controller.signal.aborted) setLoading(false);
            }
        }

        void load();
        return () => controller.abort();
    }, [request]);

    function search(keyword: string) {
        setLoading(true);
        setError(false);
        setRequest({ page: 1, keyword: keyword.trim() });
    }

    useEffect(() => {
        if (loading || error || !hasNext || !sentinel.current || typeof IntersectionObserver === 'undefined') return;
        const observer = new IntersectionObserver(
            ([entry]) => {
                if (!entry.isIntersecting) return;
                observer.disconnect();
                setLoading(true);
                setRequest((previous) => ({ ...previous, page: previous.page + 1 }));
            },
            { rootMargin: '100px' },
        );
        observer.observe(sentinel.current);
        return () => observer.disconnect();
    }, [loading, error, hasNext]);

    return (
        <Card title="Sản phẩm Shopee hoa hồng cao">
            <div className="space-y-4">
                <Input.Search
                    aria-label="Tìm kiếm sản phẩm Shopee"
                    placeholder="Tìm kiếm sản phẩm..."
                    enterButton="Tìm"
                    allowClear
                    onSearch={search}
                />
                {error && (
                    <Alert
                        type="error"
                        title="Không tải được ưu đãi Shopee."
                        action={
                            <Button
                                onClick={() => {
                                    setLoading(true);
                                    setError(false);
                                    setRequest({ ...request });
                                }}
                            >
                                Thử lại
                            </Button>
                        }
                    />
                )}
                {!loading && !error && products.length === 0 && <Empty description="Không tìm thấy sản phẩm." />}
                <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
                    {products.map((product, index) => (
                        <article
                            className="flex flex-col gap-2 rounded-xl border border-slate-200 p-2"
                            key={`${product.productLink}-${index}`}
                        >
                            {product.imageUrl && (
                                <img
                                    className="aspect-square w-full rounded-lg object-cover"
                                    src={product.imageUrl}
                                    alt={product.productName}
                                    loading="lazy"
                                />
                            )}
                            <h3 className="line-clamp-2 text-sm font-semibold">{product.productName}</h3>
                            <div className="flex flex-wrap items-center gap-1">
                                <span className="font-semibold">{price.format(Number(product.price))}</span>
                                {Number(product.ratingStar) > 4 && <Tag>★ {Number(product.ratingStar).toFixed(1)}</Tag>}
                            </div>
                            <span className="text-sm font-semibold text-orange-700">
                                Hoa hồng {(Number(product.commissionRate) * 100).toFixed(0)}%
                            </span>
                            <Button className="mt-auto" onClick={() => onSelect(product.productLink)}>
                                Lấy link
                            </Button>
                        </article>
                    ))}
                </div>
                {loading && (
                    <div className="text-center">
                        <Spin />
                    </div>
                )}
                {hasNext && !loading && !error && (
                    <div ref={sentinel} className="text-center">
                        <Button
                            onClick={() => {
                                setLoading(true);
                                setRequest((previous) => ({ ...previous, page: previous.page + 1 }));
                            }}
                        >
                            Xem thêm
                        </Button>
                    </div>
                )}
            </div>
        </Card>
    );
}
