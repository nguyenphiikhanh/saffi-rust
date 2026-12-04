import { Alert, Button, Card, Form, Input, InputNumber, Modal, Popconfirm, Select, Switch, message } from 'antd';
import { useState } from 'react';
import { errorText, sessionApi } from '../lib/sessionApi';
import useApi from '../lib/useApi';

const root = '/admin/system-config';
const names = { shopee: 'Shopee', tiktok: 'TikTok Shop', lazada: 'Lazada', shopeefood: 'ShopeeFood' };
type Platform = 'shopee' | 'tiktok' | 'lazada';
type Rates = {
    rank_rates: { silver: number; gold: number; obsidian: number };
    sale_day_bonus: number;
    service_fee: number;
    tax: number;
};
type Settings = {
    contact_zalo: string;
    contact_email: string;
    site_name: string;
    seo_description: string;
    logo_light: string;
    favicon: string;
    social_share_image: string;
    loading_image: string;
};
const assets = {
    logo_light: 'Logo',
    favicon: 'Favicon',
    social_share_image: 'Ảnh chia sẻ',
    loading_image: 'Ảnh đang tải',
} as const;

function useSave() {
    const [notice, holder] = message.useMessage();
    const [busy, setBusy] = useState(false);

    async function save<T>(path: string, method: string, body?: unknown, done?: (value: T) => void) {
        setBusy(true);
        try {
            const result = await sessionApi<T>(path, method, body);
            done?.(result);
            void notice.success('Thao tác thành công.');
        } catch (error) {
            void notice.error(errorText(error));
        } finally {
            setBusy(false);
        }
    }
    return { save, busy, holder };
}

export function GeneralSettings() {
    const site = useApi<Settings>('/site-settings');
    const system = useApi<{ value: string } | null>(root);
    const { save, busy, holder } = useSave();
    let platforms: Record<string, boolean> = { shopee: true, tiktok: false, lazada: false, shopeefood: false };
    try {
        if (system.data?.value) platforms = JSON.parse(system.data.value);
    } catch {
        /* Keep defaults. */
    }

    return (
        <div className="space-y-4">
            {holder}
            <Card title="Trạng thái các sàn" loading={system.loading}>
                {system.error && <Alert type="error" title={system.error} />}
                {!system.error && (
                    <Form
                        layout="vertical"
                        initialValues={platforms}
                        onFinish={(data) => save(root, 'POST', { platforms: JSON.stringify(data) }, system.reload)}
                    >
                        <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
                            {Object.entries(names).map(([key, label]) => (
                                <Form.Item key={key} label={label} name={key} valuePropName="checked">
                                    <Switch />
                                </Form.Item>
                            ))}
                        </div>
                        <Button type="primary" htmlType="submit" loading={busy}>
                            Lưu trạng thái
                        </Button>
                    </Form>
                )}
            </Card>
            <Card title="Thông tin liên hệ & SEO" loading={site.loading}>
                {site.error && <Alert type="error" title={site.error} />}
                {site.data && (
                    <Form
                        layout="vertical"
                        initialValues={site.data}
                        onFinish={(data) => save(`${root}/site-settings`, 'PUT', data, site.reload)}
                    >
                        <Form.Item name="site_name" label="Tên website" rules={[{ required: true, max: 100 }]}>
                            <Input />
                        </Form.Item>
                        <Form.Item name="contact_zalo" label="Liên hệ Zalo" rules={[{ required: true, type: 'url' }]}>
                            <Input type="url" />
                        </Form.Item>
                        <Form.Item
                            name="contact_email"
                            label="Email hỗ trợ"
                            rules={[{ required: true, type: 'email' }]}
                        >
                            <Input type="email" />
                        </Form.Item>
                        <Form.Item name="seo_description" label="Mô tả SEO" rules={[{ required: true, max: 320 }]}>
                            <Input.TextArea maxLength={320} />
                        </Form.Item>
                        <Button htmlType="submit" type="primary" loading={busy}>
                            Lưu thông tin
                        </Button>
                    </Form>
                )}
            </Card>
            <Card title="Hình ảnh thương hiệu" loading={site.loading}>
                <div className="grid gap-4 sm:grid-cols-2">
                    {(Object.keys(assets) as (keyof typeof assets)[]).map((key) => (
                        <label className="space-y-2 rounded-xl border border-slate-200 p-3" key={key}>
                            <span className="block font-medium">{assets[key]}</span>
                            {site.data?.[key] && (
                                <img
                                    className="h-14 max-w-full object-contain"
                                    alt={assets[key]}
                                    src={site.data[key]}
                                />
                            )}
                            <input
                                type="file"
                                accept="image/png,image/jpeg,image/gif,image/webp"
                                disabled={busy}
                                onChange={(event) => {
                                    const file = event.target.files?.[0];
                                    if (!file) return;
                                    const data = new FormData();
                                    data.set('image', file);
                                    void save(`${root}/site-settings/assets/${key}`, 'POST', data, site.reload);
                                    event.target.value = '';
                                }}
                            />
                        </label>
                    ))}
                </div>
            </Card>
        </div>
    );
}

export function PlatformSettings({ platform }: { platform: Platform }) {
    const config = useApi<Record<Platform, Rates>>(`${root}/commission`);
    const cookie = useApi<{
        shopee_cookies: string;
        shopee_blacklist_cookies: string;
        telegram_notify_on_expired: boolean;
    }>(platform === 'shopee' ? `${root}/shopee_cookie` : null);
    const { save, busy, holder } = useSave();
    return (
        <div className="space-y-4">
            {holder}
            <Card title={`Cấu hình hoàn tiền ${names[platform]}`} loading={config.loading}>
                {config.error && <Alert type="error" title={config.error} />}
                {config.data && (
                    <Form<Rates>
                        layout="vertical"
                        initialValues={config.data[platform]}
                        onFinish={(data) =>
                            save(
                                `${root}/commission`,
                                'PUT',
                                { settings: { ...config.data, [platform]: data } },
                                config.reload,
                            )
                        }
                    >
                        <div className="grid gap-3 sm:grid-cols-3">
                            {(['silver', 'gold', 'obsidian'] as const).map((rank) => (
                                <Form.Item
                                    key={rank}
                                    name={['rank_rates', rank]}
                                    label={`${rank} (%)`}
                                    rules={[{ required: true }]}
                                >
                                    <InputNumber min={0} max={100} />
                                </Form.Item>
                            ))}
                            {(
                                [
                                    ['sale_day_bonus', 'Thưởng ngày sale'],
                                    ['service_fee', 'Phí dịch vụ'],
                                    ['tax', 'Thuế'],
                                ] as const
                            ).map(([field, label]) => (
                                <Form.Item key={field} name={field} label={`${label} (%)`} rules={[{ required: true }]}>
                                    <InputNumber min={0} max={100} />
                                </Form.Item>
                            ))}
                        </div>
                        <Button type="primary" htmlType="submit" loading={busy}>
                            Lưu tỷ lệ
                        </Button>
                    </Form>
                )}
            </Card>
            {platform === 'shopee' && cookie.error && <Alert type="error" showIcon title={cookie.error} />}
            {platform === 'shopee' && (
                <Card loading={cookie.loading}>
                    <div className="flex items-center justify-between gap-4">
                        <div>
                            <h3 className="text-sm font-black">🤖 Gửi thông báo bot Telegram khi hết hạn Cookie</h3>
                            <p className="mt-1 text-xs leading-5 text-slate-500">
                                Gửi một cảnh báo khi Shopee Cookie hết hạn hoặc không dùng được lúc chuyển đổi hoặc thay
                                link.
                            </p>
                        </div>
                        <Switch
                            aria-label="Gửi thông báo bot Telegram khi hết hạn Cookie"
                            checked={cookie.data?.telegram_notify_on_expired ?? false}
                            disabled={!cookie.data || busy}
                            loading={busy}
                            onChange={(enabled) =>
                                void save(
                                    `${root}/shopee_cookie`,
                                    'PUT',
                                    { telegram_notify_on_expired: enabled },
                                    cookie.reload,
                                )
                            }
                        />
                    </div>
                </Card>
            )}
            {cookie.data && (
                <>
                    <ShopeeCookieCard
                        title="Shopee Cookie"
                        description="Cookie của tài khoản Shopee dùng cho tác vụ tự động."
                        status={cookie.data.shopee_cookies}
                        busy={busy}
                        onSave={(value, done) =>
                            void save(
                                `${root}/shopee_cookie`,
                                'PUT',
                                { shopee_cookies: value, blacklist: false },
                                () => {
                                    done();
                                    cookie.reload();
                                },
                            )
                        }
                    />
                    <ShopeeCookieCard
                        title="Shopee Blacklist Cookie"
                        description="Cookie dùng cho người dùng bị ghim hủy hoa hồng."
                        status={cookie.data.shopee_blacklist_cookies}
                        busy={busy}
                        onSave={(value, done) =>
                            void save(
                                `${root}/shopee_cookie`,
                                'PUT',
                                { shopee_cookies: value, blacklist: true },
                                () => {
                                    done();
                                    cookie.reload();
                                },
                            )
                        }
                    />
                </>
            )}
        </div>
    );
}

function ShopeeCookieCard({
    title,
    description,
    status,
    busy,
    onSave,
}: {
    title: string;
    description: string;
    status: string;
    busy: boolean;
    onSave: (value: string, done: () => void) => void;
}) {
    const [editing, setEditing] = useState(false);
    const [value, setValue] = useState('');
    const warning = /expired|not set/i.test(status);
    const label = /expired/i.test(status)
        ? 'Cookie đã hết hạn. Vui lòng cập nhật cookie mới.'
        : /not set/i.test(status)
          ? 'Cookie chưa được cấu hình.'
          : status;

    function close() {
        setValue('');
        setEditing(false);
    }

    return (
        <Card>
            <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                    <h3 className="text-sm font-extrabold">{title}</h3>
                    <p className="mt-1 text-xs text-slate-500">{description}</p>
                </div>
                {!editing && (
                    <Button type="primary" size="small" onClick={() => setEditing(true)}>
                        Cập nhật
                    </Button>
                )}
            </div>
            <div className="mt-4">
                {editing ? (
                    <div className="space-y-3">
                        <Input.Password
                            aria-label={`${title} mới`}
                            autoComplete="off"
                            placeholder="Dán cookie mới vào đây..."
                            value={value}
                            onChange={(event) => setValue(event.target.value)}
                        />
                        <div className="flex justify-end gap-2">
                            <Button disabled={busy} onClick={close}>
                                Hủy
                            </Button>
                            <Button
                                type="primary"
                                loading={busy}
                                disabled={!value.trim()}
                                onClick={() => onSave(value.trim(), close)}
                            >
                                Lưu cookie
                            </Button>
                        </div>
                    </div>
                ) : warning ? (
                    <Alert type="warning" showIcon title={label} />
                ) : (
                    <p className="rounded-xl border border-slate-200 bg-slate-50 p-3 text-xs text-slate-600">{label}</p>
                )}
            </div>
        </Card>
    );
}

type Template = {
    key: string;
    name: string;
    subject: string;
    body_html: string;
    is_active: boolean;
    available_variables?: string[];
};
type Preview = { subject: string; html: string };
export function EmailTemplates() {
    const base = '/admin/email-templates';
    const templates = useApi<Template[]>(base);
    const [selected, setSelected] = useState('');
    const [preview, setPreview] = useState<Preview>();
    const [email, setEmail] = useState('');
    const { save, busy, holder } = useSave();
    const key = selected || templates.data?.[0]?.key;
    const detail = useApi<Template>(key ? `${base}/${encodeURIComponent(key)}` : null);
    const [form] = Form.useForm<Pick<Template, 'subject' | 'body_html' | 'is_active'>>();
    const path = key ? `${base}/${encodeURIComponent(key)}` : undefined;
    return (
        <div className="space-y-4">
            {holder}
            <Card title="Mẫu email">
                <div className="flex flex-wrap gap-3">
                    <Select
                        aria-label="Chọn mẫu email"
                        value={key}
                        loading={templates.loading}
                        onChange={setSelected}
                        options={templates.data?.map((item) => ({ label: item.name, value: item.key }))}
                        className="min-w-56"
                    />
                    <Popconfirm
                        title="Khôi phục toàn bộ mẫu email về mặc định?"
                        onConfirm={() =>
                            save(base + '/seed', 'POST', undefined, () => {
                                templates.reload();
                                detail.reload();
                            })
                        }
                    >
                        <Button loading={busy}>Khởi tạo mẫu mặc định</Button>
                    </Popconfirm>
                </div>
                {(templates.error || detail.error) && (
                    <Alert className="mt-3" type="error" title={templates.error || detail.error} />
                )}
            </Card>
            {path && detail.data && (
                <Card title={detail.data.name}>
                    <p className="mb-3">
                        Biến mẫu: {detail.data.available_variables?.map((name) => `{${name}}`).join(', ') || '—'}
                    </p>
                    <Form
                        form={form}
                        key={key}
                        layout="vertical"
                        initialValues={detail.data}
                        onFinish={(values) => save(path, 'PUT', values, detail.reload)}
                    >
                        <Form.Item name="subject" label="Tiêu đề" rules={[{ required: true, max: 255 }]}>
                            <Input />
                        </Form.Item>
                        <Form.Item name="body_html" label="Nội dung HTML" rules={[{ required: true }]}>
                            <Input.TextArea rows={12} className="font-mono" />
                        </Form.Item>
                        <Form.Item name="is_active" label="Kích hoạt" valuePropName="checked">
                            <Switch />
                        </Form.Item>
                        <div className="flex flex-wrap gap-2">
                            <Button type="primary" htmlType="submit" loading={busy}>
                                Lưu mẫu
                            </Button>
                            <Button
                                loading={busy}
                                onClick={() =>
                                    void save<Preview>(path + '/preview', 'POST', form.getFieldsValue(), setPreview)
                                }
                            >
                                Xem trước
                            </Button>
                            <Popconfirm
                                title="Khôi phục mẫu email về mặc định?"
                                onConfirm={() =>
                                    save<Template>(path + '/reset', 'POST', undefined, (value) => {
                                        form.setFieldsValue(value);
                                        detail.reload();
                                    })
                                }
                            >
                                <Button danger loading={busy}>
                                    Khôi phục
                                </Button>
                            </Popconfirm>
                        </div>
                    </Form>
                    <div className="mt-4 flex flex-wrap gap-2">
                        <Input
                            type="email"
                            value={email}
                            onChange={(event) => setEmail(event.target.value)}
                            aria-label="Email nhận thử"
                            placeholder="Email nhận thử"
                            className="max-w-64"
                        />
                        <Button
                            loading={busy}
                            disabled={!email.trim()}
                            onClick={() =>
                                void save(path + '/send-test', 'POST', {
                                    ...form.getFieldsValue(),
                                    to_email: email.trim(),
                                })
                            }
                        >
                            Gửi thử
                        </Button>
                    </div>
                </Card>
            )}
            <Modal
                title={preview?.subject || 'Xem trước'}
                open={Boolean(preview)}
                onCancel={() => setPreview(undefined)}
                footer={null}
                width={760}
            >
                <iframe
                    title="Nội dung email"
                    sandbox=""
                    className="h-96 w-full border border-slate-200"
                    srcDoc={preview?.html}
                />
            </Modal>
        </div>
    );
}
