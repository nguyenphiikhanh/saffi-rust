import { PictureOutlined, UploadOutlined } from '@ant-design/icons';
import { Alert, Button, Form, Input, InputNumber, Spin, Switch, message } from 'antd';
import { router } from '@inertiajs/react';
import { useRef, useState, type ReactNode } from 'react';
import { errorText, sessionApi } from '../lib/sessionApi';
import useApi from '../lib/useApi';

const root = '/admin/system-config';
const panel = 'rounded-2xl border border-slate-200 bg-white p-4 sm:p-5 dark:border-slate-800 dark:bg-slate-900';
const title = 'text-sm font-black text-slate-900 dark:text-white';
const note = 'mt-1 text-xs leading-5 text-slate-500 dark:text-slate-400';
const names = { shopee: 'Shopee', tiktok: 'TikTok Shop', lazada: 'Lazada', shopeefood: 'ShopeeFood' };
type Platform = 'shopee' | 'tiktok' | 'lazada';
type PlatformStatus = Record<keyof typeof names, boolean>;
type PlatformConfig = { value: string } | null;
type Rates = {
    rank_rates: { silver: number; gold: number; obsidian: number };
    sale_day_bonus: number;
    service_fee: number;
    tax: number;
};
type Commission = Record<Platform, Rates>;
type TextSettings = { contact_zalo: string; contact_email: string; site_name: string; seo_description: string };
const assets = [
    { key: 'logo_light', label: 'Logo Website', size: '600 × 200 px (3:1) hoặc 512 × 512 px (1:1)' },
    { key: 'favicon', label: 'Favicon Website', size: '512 × 512 px (1:1)' },
    { key: 'social_share_image', label: 'Ảnh Share MXH (SEO)', size: '1200 × 630 px' },
    { key: 'loading_image', label: 'Ảnh Loading', size: '512 × 512 px (PNG/WEBP nền trong suốt)' },
] as const;
type Asset = (typeof assets)[number]['key'];
type SiteSettings = TextSettings & Record<Asset, string>;

function SettingsHeader({
    heading,
    description,
    children,
}: {
    heading: string;
    description: string;
    children: ReactNode;
}) {
    return (
        <header className="mb-6 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div>
                <h2 className="text-base font-black text-slate-900 dark:text-white">{heading}</h2>
                <p className={note}>{description}</p>
            </div>
            {children}
        </header>
    );
}

export function GeneralSettings() {
    const site = useApi<SiteSettings>('/site-settings');
    return site.loading ? (
        <Spin />
    ) : site.error ? (
        <Alert type="error" showIcon title={site.error} />
    ) : (
        site.data && <GeneralForm initial={site.data} />
    );
}

function GeneralForm({ initial }: { initial: SiteSettings }) {
    const [settings, setSettings] = useState(initial);
    const [uploading, setUploading] = useState<Asset>();
    const [saving, setSaving] = useState(false);
    const [form] = Form.useForm<TextSettings>();
    const [notice, holder] = message.useMessage();
    const operation = useRef(false);

    async function save(values: TextSettings) {
        if (operation.current) return;
        operation.current = true;
        setSaving(true);
        try {
            const data = await sessionApi<SiteSettings>(`${root}/site-settings`, 'PUT', values);
            setSettings(data);
            form.setFieldsValue(data);
            router.reload({ only: ['siteBranding'] });
            void notice.success('Lưu cấu hình thành công!');
        } catch (error) {
            void notice.error(errorText(error));
        } finally {
            operation.current = false;
            setSaving(false);
        }
    }

    async function upload(key: Asset, file: File) {
        if (operation.current) return;
        if (!/\.(jpe?g|png|gif|webp)$/i.test(file.name) || file.size > 5 * 1024 * 1024) {
            void notice.error('Chọn ảnh JPG, PNG, WEBP hoặc GIF không vượt quá 5 MB.');
            return;
        }
        operation.current = true;
        setUploading(key);
        try {
            const body = new FormData();
            body.set('image', file);
            const data = await sessionApi<SiteSettings>(`${root}/site-settings/assets/${key}`, 'POST', body);
            setSettings(data);
            router.reload({ only: ['siteBranding'] });
            void notice.success('Đã cập nhật hình ảnh.');
        } catch (error) {
            void notice.error(errorText(error));
        } finally {
            operation.current = false;
            setUploading(undefined);
        }
    }

    return (
        <section>
            {holder}
            <SettingsHeader
                heading="Cấu hình chung"
                description="Quản lý thông tin liên hệ và nội dung nhận diện website."
            >
                <Button
                    type="primary"
                    className="self-start font-bold"
                    form="site-settings"
                    htmlType="submit"
                    loading={saving}
                    disabled={Boolean(uploading)}
                >
                    Lưu cấu hình
                </Button>
            </SettingsHeader>
            <Form
                id="site-settings"
                layout="vertical"
                initialValues={initial}
                form={form}
                onFinish={(values) => void save(values)}
                disabled={saving}
                className="flex flex-col gap-5"
            >
                <section className={panel}>
                    <h3 className={title}>Cấu hình liên hệ</h3>
                    <p className={note}>Các kênh hỗ trợ được hiển thị trên website và trong email hệ thống.</p>
                    <div className="mt-5 grid gap-4 xl:grid-cols-2">
                        <Form.Item
                            name="contact_zalo"
                            label="Zalo"
                            className="mb-0!"
                            rules={[{ required: true, type: 'url', max: 2048 }]}
                        >
                            <Input placeholder="https://zalo.me/..." />
                        </Form.Item>
                        <Form.Item
                            name="contact_email"
                            label="Email"
                            className="mb-0!"
                            rules={[{ required: true, type: 'email', max: 255 }]}
                        >
                            <Input type="email" placeholder="support@example.com" />
                        </Form.Item>
                    </div>
                </section>
                <section className={panel}>
                    <h3 className={title}>Cấu hình trang</h3>
                    <p className={note}>Tên hiển thị và mô tả được sử dụng cho tiêu đề, SEO và chia sẻ mạng xã hội.</p>
                    <Form.Item
                        className="mt-5!"
                        name="site_name"
                        label="Tên Website"
                        rules={[{ required: true, max: 100 }]}
                    >
                        <Input placeholder="Tên website" maxLength={100} showCount />
                    </Form.Item>
                    <Form.Item
                        className="mb-0!"
                        name="seo_description"
                        label="Mô tả Website (SEO Meta)"
                        rules={[{ required: true, max: 320 }]}
                    >
                        <Input.TextArea
                            placeholder="Mô tả ngắn gọn nội dung website"
                            rows={4}
                            maxLength={320}
                            showCount
                        />
                    </Form.Item>
                </section>
            </Form>
            <section className={`mt-5 ${panel}`}>
                <h3
                    className={`mb-5 flex items-center gap-2 border-b border-slate-100 pb-4 uppercase dark:border-slate-800 ${title}`}
                >
                    <PictureOutlined className="text-[#ee4d2d]" /> Hình ảnh &amp; nhận diện thương hiệu
                </h3>
                <div className="grid gap-4 sm:grid-cols-2 2xl:grid-cols-4">
                    {assets.map((asset) => (
                        <BrandAsset
                            key={asset.key}
                            asset={asset}
                            url={settings[asset.key]}
                            loading={uploading === asset.key}
                            disabled={saving || Boolean(uploading)}
                            onUpload={(file) => void upload(asset.key, file)}
                        />
                    ))}
                </div>
                <div className="mt-5 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-xs leading-5 text-amber-800 dark:border-amber-900/60 dark:bg-amber-950/30 dark:text-amber-200">
                    Ảnh mới sẽ thay thế ảnh đã tải lên trước đó của cùng loại. Hỗ trợ JPG, PNG, WEBP, GIF. Tối đa 5 MB.
                </div>
            </section>
        </section>
    );
}

function BrandAsset({
    asset,
    url,
    loading,
    disabled,
    onUpload,
}: {
    asset: (typeof assets)[number];
    url: string;
    loading: boolean;
    disabled: boolean;
    onUpload: (file: File) => void;
}) {
    const input = useRef<HTMLInputElement>(null);
    return (
        <div className="flex min-w-0 flex-col rounded-2xl border border-slate-200 bg-slate-50/40 p-4 dark:border-slate-700 dark:bg-slate-950/30">
            <h4 className="mb-3 text-xs font-black text-slate-800 uppercase dark:text-slate-100">{asset.label}</h4>
            <p className="mb-3 text-[11px] text-slate-500">
                Kích thước đề xuất: <strong>{asset.size}</strong>
            </p>
            <div className="mt-auto flex h-28 items-center justify-center overflow-hidden rounded-xl border border-dashed border-slate-300 bg-white p-3 dark:border-slate-600 dark:bg-slate-800">
                {url && (
                    <img
                        src={url}
                        alt={asset.label}
                        className={`size-full ${asset.key === 'social_share_image' ? 'object-cover' : 'object-contain'}`}
                    />
                )}
            </div>
            <input
                ref={input}
                type="file"
                hidden
                accept="image/jpeg,image/png,image/webp,image/gif"
                onChange={(event) => {
                    const file = event.currentTarget.files?.[0];
                    event.currentTarget.value = '';
                    if (file) onUpload(file);
                }}
            />
            <Button
                block
                loading={loading}
                disabled={disabled}
                icon={<UploadOutlined />}
                className="mt-3 font-bold"
                aria-label={`Tải ảnh lên: ${asset.label}`}
                onClick={() => input.current?.click()}
            >
                Tải ảnh lên
            </Button>
        </div>
    );
}

function decodePlatforms(config: PlatformConfig): PlatformStatus {
    if (!config) return { shopee: true, tiktok: true, lazada: false, shopeefood: true };
    const data = JSON.parse(config.value) as Partial<PlatformStatus>;
    return {
        shopee: data.shopee === true,
        tiktok: data.tiktok === true,
        lazada: data.lazada === true,
        shopeefood: data.shopeefood === true,
    };
}

export function PlatformSettings({ platform }: { platform: Platform }) {
    const status = useApi<PlatformConfig>(root);
    const commission = useApi<Commission>(`${root}/commission`);
    const error = status.error || commission.error;
    const shopee = platform === 'shopee';
    let initial: PlatformStatus | undefined;
    try {
        if (status.data !== undefined) initial = decodePlatforms(status.data);
    } catch {
        return <Alert type="error" showIcon title="Không thể đọc trạng thái các nền tảng." />;
    }

    return (
        <section className="flex flex-col gap-5">
            {error ? (
                <Alert type="error" showIcon title={error} />
            ) : initial && commission.data ? (
                <PlatformForm platform={platform} initial={initial} rates={commission.data[platform]} />
            ) : (
                <Spin />
            )}
            {shopee && <ShopeeCookieSettings />}
        </section>
    );
}

function PlatformForm({ platform, initial, rates }: { platform: Platform; initial: PlatformStatus; rates: Rates }) {
    const [status, setStatus] = useState(initial);
    const [saving, setSaving] = useState(false);
    const [form] = Form.useForm<Rates>();
    const [notice, holder] = message.useMessage();
    const shopee = platform === 'shopee';
    const activePlatforms = shopee ? (['shopee', 'shopeefood'] as const) : [platform];

    async function save(values: Rates) {
        if (saving) return;
        setSaving(true);
        let ratesSaved = false;
        try {
            const [latestCommission, latestStatus] = await Promise.all([
                sessionApi<Commission>(`${root}/commission`),
                sessionApi<PlatformConfig>(root),
            ]);
            const platforms = { ...decodePlatforms(latestStatus) };
            for (const key of activePlatforms) platforms[key] = status[key];

            const saved = await sessionApi<Commission>(`${root}/commission`, 'PUT', {
                settings: { ...latestCommission, [platform]: values },
            });
            ratesSaved = true;
            form.setFieldsValue(saved[platform]);
            await sessionApi(root, 'POST', { platforms: JSON.stringify(platforms) });
            setStatus(platforms);
            void notice.success(`Lưu cấu hình ${names[platform]} thành công!`);
        } catch (error) {
            void notice.error(
                ratesSaved ? `Đã lưu tỷ lệ hoàn tiền. Lưu trạng thái thất bại: ${errorText(error)}` : errorText(error),
            );
        } finally {
            setSaving(false);
        }
    }

    return (
        <div>
            {holder}
            <SettingsHeader
                heading={`Cấu hình hoàn tiền ${names[platform]}`}
                description={
                    shopee
                        ? 'Quản lý trạng thái và cookie vận hành Shopee.'
                        : `Quản lý trạng thái vận hành tính năng hoàn tiền ${names[platform]}.`
                }
            >
                <Button
                    type="primary"
                    htmlType="submit"
                    form="platform-settings"
                    className="self-start font-bold"
                    loading={saving}
                >
                    {shopee ? 'Lưu trạng thái' : 'Lưu cấu hình'}
                </Button>
            </SettingsHeader>
            <Form
                id="platform-settings"
                layout="vertical"
                form={form}
                initialValues={rates}
                disabled={saving}
                onFinish={(values) => void save(values)}
                className="flex flex-col gap-5"
            >
                {activePlatforms.map((key) => (
                    <div
                        key={key}
                        className={`${panel} flex flex-col justify-between gap-4 sm:flex-row sm:items-center`}
                    >
                        <div className="flex items-center gap-4">
                            <div className="grid size-12 shrink-0 place-items-center rounded-2xl bg-orange-50 dark:bg-orange-500/10">
                                <img src={`/icon/${key}.webp`} alt="" className="size-7 object-contain" />
                            </div>
                            <div>
                                <h3 className={title}>Hoàn tiền {names[key]}</h3>
                                <p className={note}>
                                    {shopee
                                        ? `Cho phép người dùng sử dụng tính năng hoàn tiền ${names[key]}.`
                                        : `Cho phép người dùng tạo liên kết và theo dõi hoàn tiền ${names[key]}.`}
                                </p>
                            </div>
                        </div>
                        <div className="flex shrink-0 items-center gap-3 self-end sm:self-auto">
                            <span className="text-xs font-bold text-slate-500">
                                {status[key] ? 'Đang hoạt động' : 'Đang tắt'}
                            </span>
                            <Switch
                                aria-label={`Hoàn tiền ${names[key]}`}
                                checked={status[key]}
                                onChange={(checked) => setStatus({ ...status, [key]: checked })}
                            />
                        </div>
                    </div>
                ))}
                <section className={panel}>
                    <h3 className={title}>{shopee ? 'Tỷ lệ hoàn tiền Shopee & ShopeeFood' : 'Tỷ lệ hoàn tiền'}</h3>
                    <p className={note}>
                        {shopee
                            ? 'ShopeeFood sử dụng chung tỷ lệ hạng, ưu đãi ngày sale, phí dịch vụ và thuế với Shopee.'
                            : 'Thiết lập tỷ lệ chia hoa hồng, ưu đãi ngày sale và các khoản khấu trừ trên hoa hồng của người dùng.'}
                    </p>
                    <div className="mt-5 grid gap-4 sm:grid-cols-3">
                        {(
                            [
                                [['rank_rates', 'silver'], 'Hạng Bạc (%)'],
                                [['rank_rates', 'gold'], 'Hạng Vàng (%)'],
                                [['rank_rates', 'obsidian'], 'Hạng Tinh Hoa (%)'],
                                ['sale_day_bonus', 'Hoa hồng thêm ngày sale (%)'],
                                ['service_fee', 'Phí dịch vụ (%)'],
                                ['tax', 'Thuế (%)'],
                            ] as [string | string[], string][]
                        ).map(([name, label]) => (
                            <Form.Item
                                key={String(name)}
                                name={name}
                                label={label}
                                className="mb-0!"
                                rules={[
                                    {
                                        required: true,
                                        type: 'number',
                                        min: 0,
                                        max: 100,
                                        message: 'Nhập tỷ lệ từ 0 đến 100.',
                                    },
                                ]}
                            >
                                <InputNumber min={0} max={100} precision={2} className="w-full!" />
                            </Form.Item>
                        ))}
                    </div>
                </section>
            </Form>
        </div>
    );
}

type Cookies = { shopee_cookies: string; shopee_blacklist_cookies: string; telegram_notify_on_expired: boolean };

function ShopeeCookieSettings() {
    const endpoint = `${root}/shopee_cookie`;
    const cookie = useApi<Cookies>(endpoint);
    const [saving, setSaving] = useState<'regular' | 'blacklist' | 'telegram'>();
    const [notice, holder] = message.useMessage();
    async function save(kind: NonNullable<typeof saving>, body: unknown, done?: () => void) {
        if (saving) return;
        setSaving(kind);
        try {
            await sessionApi(endpoint, 'PUT', body);
            done?.();
            cookie.reload();
            void notice.success(
                kind === 'telegram' ? 'Đã lưu cấu hình thông báo Telegram.' : 'Cập nhật cookie thành công!',
            );
        } catch (error) {
            void notice.error(errorText(error));
        } finally {
            setSaving(undefined);
        }
    }
    return (
        <>
            {holder}
            {cookie.error && <Alert type="error" showIcon title={cookie.error} />}
            <section className={`${panel} flex items-center justify-between gap-4`}>
                <div>
                    <h3 className={title}>🤖 Gửi thông báo bot Telegram khi hết hạn Cookie</h3>
                    <p className={note}>
                        Gửi cảnh báo khi Shopee Cookie hết hạn hoặc không dùng được lúc chuyển link, lấy đơn hàng hoặc
                        thay link hàng loạt.
                    </p>
                </div>
                <Switch
                    aria-label="Gửi thông báo bot Telegram khi hết hạn Cookie"
                    loading={saving === 'telegram'}
                    checked={cookie.data?.telegram_notify_on_expired ?? false}
                    disabled={!cookie.data || Boolean(saving)}
                    onChange={(enabled) => void save('telegram', { telegram_notify_on_expired: enabled })}
                />
            </section>
            {(['regular', 'blacklist'] as const).map((kind) => (
                <CookieCard
                    key={kind}
                    heading={kind === 'regular' ? 'Shopee Cookie' : 'Shopee Blacklist Cookie'}
                    description={
                        kind === 'regular'
                            ? 'Cookie của tài khoản Shopee dùng cho tác vụ tự động.'
                            : 'Cookie dùng cho người dùng bị ghim hủy hoa hồng.'
                    }
                    status={
                        (kind === 'regular' ? cookie.data?.shopee_cookies : cookie.data?.shopee_blacklist_cookies) ||
                        (cookie.loading ? 'Đang kiểm tra...' : 'Không thể tải trạng thái cookie.')
                    }
                    busy={saving === kind}
                    disabled={Boolean(saving)}
                    onSave={(value, done) =>
                        void save(kind, { shopee_cookies: value, blacklist: kind === 'blacklist' }, done)
                    }
                />
            ))}
        </>
    );
}

function CookieCard({
    heading,
    description,
    status,
    busy,
    disabled,
    onSave,
}: {
    heading: string;
    description: string;
    status: string;
    busy: boolean;
    disabled: boolean;
    onSave: (value: string, done: () => void) => void;
}) {
    const [editing, setEditing] = useState(false);
    const [value, setValue] = useState('');
    const remaining = status.match(/Remaining (\d+) day/i)?.[1];
    const summary = /expired/i.test(status)
        ? 'Cookie đã hết hạn. Vui lòng cập nhật cookie mới.'
        : /not set/i.test(status)
          ? 'Cookie chưa được cấu hình.'
          : remaining
            ? `Cookie còn hiệu lực ${remaining} ngày.`
            : status;
    function close() {
        setValue('');
        setEditing(false);
    }
    return (
        <section className={panel}>
            <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                    <h3 className={title}>{heading}</h3>
                    <p className={note}>{description}</p>
                </div>
                {!editing && (
                    <Button type="primary" size="small" disabled={disabled} onClick={() => setEditing(true)}>
                        Cập nhật
                    </Button>
                )}
            </div>
            {editing ? (
                <div className="mt-4 flex flex-col gap-3">
                    <Input.TextArea
                        aria-label={`${heading} mới`}
                        rows={5}
                        placeholder="Dán cookie mới vào đây..."
                        autoComplete="off"
                        value={value}
                        disabled={disabled}
                        onChange={(event) => setValue(event.target.value)}
                    />
                    <div className="flex justify-end gap-2">
                        <Button disabled={disabled} onClick={close}>
                            Hủy
                        </Button>
                        <Button
                            type="primary"
                            loading={busy}
                            disabled={disabled || !value.trim()}
                            onClick={() => onSave(value.trim(), close)}
                        >
                            Lưu cookie
                        </Button>
                    </div>
                </div>
            ) : (
                <p className="mt-4 rounded-xl border border-slate-200 bg-slate-50 p-3 text-xs text-slate-600 dark:border-slate-800 dark:bg-slate-950/40 dark:text-slate-300">
                    {summary}
                </p>
            )}
        </section>
    );
}
