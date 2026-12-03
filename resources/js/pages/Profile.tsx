import { Head } from '@inertiajs/react';
import { Alert, Avatar, Button, Card, Form, Input, Select, Switch, Tag, message } from 'antd';
import { useEffect, useState } from 'react';
import PublicLayout, { rankName } from '../layouts/PublicLayout';
import { errorText, sessionApi } from '../lib/sessionApi';
import useApi from '../lib/useApi';

type Account = {
    id: number;
    name: string;
    email: string;
    image?: string;
    completed_orders_count: number;
    rank: string;
    email_order_notifications: boolean;
};
type Bank = { bank_id: string; bank_name: string; account_no: string; account_name: string };
type Password = { current_password?: string; password: string; password_confirmation: string };

type BankOption = { bin: string; shortName: string; name: string };
const fallbackBanks = [
    { bin: '970422', shortName: 'MBBank', name: 'Ngân hàng TMCP Quân Đội' },
    { bin: '970436', shortName: 'Vietcombank', name: 'Ngân hàng TMCP Ngoại Thương Việt Nam' },
    { bin: '970407', shortName: 'Techcombank', name: 'Ngân hàng TMCP Kỹ Thương Việt Nam' },
    { bin: '970416', shortName: 'ACB', name: 'Ngân hàng TMCP Á Châu' },
    { bin: '970418', shortName: 'BIDV', name: 'Ngân hàng TMCP Đầu tư và Phát triển Việt Nam' },
];

export default function Profile({ account, hasPassword }: { account: Account; hasPassword: boolean }) {
    const bank = useApi<Bank | null>(`/bank-account/${account.id}`);
    const [passwordForm] = Form.useForm<Password>();
    const [notice, holder] = message.useMessage();
    const [banks, setBanks] = useState<BankOption[]>(fallbackBanks);
    const [passwordSet, setPasswordSet] = useState(hasPassword);
    useEffect(() => {
        const abort = new AbortController();
        void fetch('https://api.vietqr.io/v2/banks', { signal: abort.signal })
            .then((response) => response.json())
            .then((result: { code?: string; data?: BankOption[] }) => {
                if (!abort.signal.aborted && result.code === '00' && Array.isArray(result.data)) setBanks(result.data);
            })
            .catch(() => undefined);
        return () => abort.abort();
    }, []);
    const bankOptions = banks.map((item) => ({ value: item.bin, label: `${item.shortName} · ${item.name}` }));
    if (bank.data && !bankOptions.some((option) => option.value === bank.data?.bank_id)) {
        bankOptions.push({ value: bank.data.bank_id, label: bank.data.bank_name });
    }

    async function save(path: string, method: string, values: unknown, label: string, onSuccess?: () => void) {
        try {
            await sessionApi(path, method, values);
            void notice.success(label);
            onSuccess?.();
        } catch (error) {
            void notice.error(errorText(error));
        }
    }

    return (
        <PublicLayout>
            <Head title="Hồ sơ cá nhân | Saffi" />
            {holder}
            <div className="mx-auto max-w-6xl space-y-5">
                <h1 className="text-2xl font-black">Hồ sơ cá nhân</h1>
                <section className="flex min-w-0 items-center gap-4 rounded-2xl border border-orange-100 bg-orange-50 p-4 sm:p-6">
                    <Avatar size={56} src={account.image} className="shrink-0 bg-pink-500 font-bold">
                        {account.name.charAt(0).toUpperCase()}
                    </Avatar>
                    <div className="min-w-0">
                        <h2 className="break-words text-xl font-black">{account.name}</h2>
                        <p className="mb-2 text-sm text-slate-500 [overflow-wrap:anywhere]">{account.email}</p>
                        <Tag color="orange">{rankName(account.rank)}</Tag>
                        <span className="text-xs text-slate-500">{account.completed_orders_count} đơn hoàn thành</span>
                    </div>
                </section>
                <div className="grid min-w-0 items-start gap-5 lg:grid-cols-2">
                    <Card className="min-w-0" title="Thông tin tài khoản">
                        <Form
                            layout="vertical"
                            initialValues={account}
                            onFinish={(data) => save('/user/update', 'PUT', data, 'Đã cập nhật tài khoản.')}
                        >
                            <Form.Item label="Email">
                                <Input value={account.email} disabled />
                            </Form.Item>
                            <Form.Item label="Tên hiển thị" name="name" rules={[{ required: true, max: 35 }]}>
                                <Input maxLength={35} />
                            </Form.Item>
                            <Form.Item
                                label="Nhận email cập nhật đơn hàng"
                                name="email_order_notifications"
                                valuePropName="checked"
                            >
                                <Switch />
                            </Form.Item>
                            <Button type="primary" htmlType="submit">
                                Lưu thông tin
                            </Button>
                        </Form>
                    </Card>
                    <Card className="min-w-0" title="Ngân hàng đối soát" loading={bank.loading}>
                        {bank.error && <Alert type="error" title={bank.error} showIcon />}
                        {!bank.loading && !bank.error && (
                            <Form
                                layout="vertical"
                                initialValues={bank.data ?? {}}
                                onFinish={(data: Bank) =>
                                    save(
                                        `/bank-account/${account.id}`,
                                        'PUT',
                                        {
                                            ...data,
                                            bank_name:
                                                banks.find((item) => item.bin === data.bank_id)?.name ??
                                                bank.data?.bank_name ??
                                                data.bank_id,
                                            account_no: data.account_no.trim(),
                                            account_name: data.account_name.trim(),
                                        },
                                        'Đã cập nhật tài khoản ngân hàng.',
                                        bank.reload,
                                    )
                                }
                            >
                                <Form.Item label="Ngân hàng" name="bank_id" rules={[{ required: true }]}>
                                    <Select
                                        options={bankOptions}
                                        showSearch={{ optionFilterProp: 'label' }}
                                        placeholder="Chọn ngân hàng"
                                    />
                                </Form.Item>
                                <Form.Item
                                    label="Số tài khoản"
                                    name="account_no"
                                    rules={[
                                        {
                                            required: true,
                                            pattern: /^[0-9]{5,20}$/,
                                            message: 'Nhập từ 5 đến 20 chữ số.',
                                        },
                                    ]}
                                >
                                    <Input inputMode="numeric" />
                                </Form.Item>
                                <Form.Item
                                    label="Chủ tài khoản"
                                    name="account_name"
                                    rules={[
                                        {
                                            required: true,
                                            max: 35,
                                            pattern: /^[A-Za-z]+(?:\s[A-Za-z]+)*$/,
                                            message: 'Nhập tên không dấu, tối đa 35 ký tự.',
                                        },
                                    ]}
                                >
                                    <Input />
                                </Form.Item>
                                <Button type="primary" htmlType="submit">
                                    Lưu tài khoản ngân hàng
                                </Button>
                            </Form>
                        )}
                    </Card>
                    <Card className="min-w-0" title={passwordSet ? 'Đổi mật khẩu' : 'Tạo mật khẩu'}>
                        <Form
                            form={passwordForm}
                            layout="vertical"
                            onFinish={(data) =>
                                save('/user/password', 'POST', data, 'Đã cập nhật mật khẩu.', () => {
                                    passwordForm.resetFields();
                                    setPasswordSet(true);
                                })
                            }
                        >
                            {passwordSet && (
                                <Form.Item
                                    label="Mật khẩu hiện tại"
                                    name="current_password"
                                    rules={[{ required: true }]}
                                >
                                    <Input.Password autoComplete="current-password" />
                                </Form.Item>
                            )}
                            <Form.Item label="Mật khẩu mới" name="password" rules={[{ required: true, min: 6 }]}>
                                <Input.Password autoComplete="new-password" />
                            </Form.Item>
                            <Form.Item
                                label="Xác nhận mật khẩu mới"
                                name="password_confirmation"
                                dependencies={['password']}
                                rules={[
                                    { required: true },
                                    ({ getFieldValue }) => ({
                                        validator: (_, value: string) =>
                                            !value || value === getFieldValue('password')
                                                ? Promise.resolve()
                                                : Promise.reject(new Error('Xác nhận mật khẩu không khớp.')),
                                    }),
                                ]}
                            >
                                <Input.Password autoComplete="new-password" />
                            </Form.Item>
                            <Button type="primary" htmlType="submit">
                                Cập nhật mật khẩu
                            </Button>
                        </Form>
                    </Card>
                </div>
            </div>
        </PublicLayout>
    );
}
