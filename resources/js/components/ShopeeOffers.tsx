import { SearchOutlined } from '@ant-design/icons';
import { Alert, Button, Empty, Input, Spin } from 'antd';
import { useEffect, useRef, useState } from 'react';

type Product = {
    productLink: string;
    productName: string;
    imageUrl?: string;
    price: string | number;
    commissionRate: string | number;
};

type OfferPage = {
    nodes?: Product[];
    pageInfo?: { hasNextPage?: boolean };
};

const price = new Intl.NumberFormat('vi-VN', { style: 'currency', currency: 'VND' });

export default function ShopeeOffers({ onSelect }: { onSelect: (link: string) => void }) {
    const [keyword, setKeyword] = useState('');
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
        <section>
            <div className="mb-4 flex items-center justify-between">
                <div>
                    <h3 className="m-0 flex items-center gap-2 text-lg font-bold text-slate-800 dark:text-slate-100">
                        <span className="text-[#ee4d2d]">🔥</span> Sản phẩm hoa hồng cao
                    </h3>
                    <p className="mb-0 mt-1 text-xs text-slate-500 dark:text-slate-400 sm:text-sm">
                        Tìm sản phẩm với hoa hồng hoàn tiền hấp dẫn.
                    </p>
                </div>
            </div>
            <div className="space-y-3">
                <Input
                    aria-label="Tìm kiếm sản phẩm Shopee"
                    placeholder="Tìm kiếm sản phẩm..."
                    size="large"
                    className="w-full rounded-xl!"
                    value={keyword}
                    onChange={(event) => {
                        const value = event.target.value;
                        setKeyword(value);
                        if (!value && request.keyword) search('');
                    }}
                    onPressEnter={() => search(keyword)}
                    allowClear
                    prefix={<SearchOutlined className="mr-1 text-slate-400" aria-hidden="true" />}
                    suffix={
                        <Button
                            type="primary"
                            onClick={() => search(keyword)}
                            size="small"
                            className="h-7! rounded-lg! px-3.5! text-xs! font-bold!"
                        >
                            Tìm
                        </Button>
                    }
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
                <div className="max-h-[480px] overflow-y-auto pr-1">
                    <div className="grid grid-cols-2 gap-2 pb-3 sm:grid-cols-3 sm:gap-3 md:grid-cols-4 lg:grid-cols-6">
                        {products.map((product, index) => (
                            <article
                                className="group flex flex-col overflow-hidden rounded-lg border border-slate-200 bg-white shadow-sm transition-all hover:border-[#ee4d2d]/40 hover:shadow-md dark:border-slate-700 dark:bg-slate-800 sm:rounded-xl"
                                key={`${product.productLink}-${index}`}
                            >
                                {product.imageUrl && (
                                    <img
                                        className="aspect-square w-full shrink-0 bg-slate-100 object-cover transition-transform duration-500 group-hover:scale-105 dark:bg-slate-900"
                                        src={product.imageUrl}
                                        alt={product.productName}
                                        loading="lazy"
                                    />
                                )}
                                <div className="flex flex-1 flex-col p-1.5 sm:p-2.5">
                                    <h3 className="mb-1 min-h-7 line-clamp-2 text-[11px] font-semibold leading-tight text-slate-700 dark:text-slate-200 sm:min-h-8 sm:text-xs">
                                        {product.productName}
                                    </h3>
                                    <div className="mt-auto">
                                        <div className="text-xs font-bold text-[#ee4d2d] sm:text-sm">
                                            {price.format(Number(product.price))}
                                        </div>
                                        <div className="mb-1.5 text-[9px] font-medium text-[#ee4d2d] sm:text-[10px]">
                                            Hoa hồng {(Number(product.commissionRate) * 100).toFixed(0)}%
                                        </div>
                                        <Button
                                            size="small"
                                            className="!h-6 w-full !rounded !border-[#ee4d2d] !px-1 !text-[10px] !font-bold !text-[#ee4d2d] hover:!bg-[#ee4d2d]/10 sm:!h-7 sm:!text-[11px]"
                                            onClick={() => onSelect(product.productLink)}
                                        >
                                            Lấy link
                                        </Button>
                                    </div>
                                </div>
                            </article>
                        ))}
                    </div>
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
        </section>
    );
}
