import {
    BankOutlined,
    CalendarOutlined,
    CheckCircleOutlined,
    CloseOutlined,
    EditOutlined,
    LockOutlined,
    UserOutlined,
} from '@ant-design/icons';
import { Head } from '@inertiajs/react';
import { Alert, Avatar, Button, Card, Form, Input, Progress, Select, Switch, Tabs, message } from 'antd';
import { useEffect, useState } from 'react';
import PublicLayout from '../layouts/PublicLayout';
import { maskAccountValue } from '../lib/bankMask';
import { errorText, sessionApi } from '../lib/sessionApi';
import useApi from '../lib/useApi';

type Account = {
    id: number;
    name: string;
    email: string;
    image?: string;
    completed_orders_count: number;
    orders_to_next_rank: number;
    created_at: string;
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

const ranks = {
    silver: { label: 'BẠC', next: 'VÀNG', target: 10, regular: 60, promo: 70, color: 'text-slate-400' },
    gold: { label: 'VÀNG', next: 'TINH HOA', target: 50, regular: 70, promo: 80, color: 'text-amber-500' },
    obsidian: {
        label: 'TINH HOA',
        next: null,
        target: 50,
        regular: 80,
        promo: 90,
        color: 'text-slate-700 dark:text-slate-300',
    },
};

export default function Profile({
    account,
    hasPassword,
    emailVerified,
}: {
    account: Account;
    hasPassword: boolean;
    emailVerified: boolean;
}) {
    const bank = useApi<Bank | null>(`/bank-account/${account.id}`);
    const [passwordForm] = Form.useForm<Password>();
    const [notice, holder] = message.useMessage();
    const [banks, setBanks] = useState<BankOption[]>(fallbackBanks);
    const [passwordSet, setPasswordSet] = useState(hasPassword);
    const [name, setName] = useState(account.name);
    const [notifications, setNotifications] = useState(account.email_order_notifications);
    const [editingName, setEditingName] = useState(false);
    const [editingBank, setEditingBank] = useState(false);
    const [savingName, setSavingName] = useState(false);
    const [savingBank, setSavingBank] = useState(false);
    const [savingNotifications, setSavingNotifications] = useState(false);
    const [savingPassword, setSavingPassword] = useState(false);
    const [profileForm] = Form.useForm<{ name: string }>();
    const rankKey = account.rank === 'gold' || account.rank === 'obsidian' ? account.rank : 'silver';
    const rank = ranks[rankKey];
    const completed = account.completed_orders_count ?? 0;
    const percent = rank.next ? Math.min(100, Math.round((completed * 100) / rank.target)) : 100;
    const joined = new Date(account.created_at);
    const joinDate = Number.isNaN(joined.valueOf())
        ? '—'
        : new Intl.DateTimeFormat('vi-VN', {
              dateStyle: 'short',
              timeZone: 'Asia/Ho_Chi_Minh',
          }).format(joined);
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

    function editName() {
        profileForm.setFields([{ name: 'name', value: name, errors: [] }]);
        setEditingName(!editingName);
    }

    return (
        <PublicLayout>
            <Head title="Hồ sơ cá nhân | Saffi" />
            {holder}
            <div className="grid w-full min-w-0 grid-cols-[minmax(0,1fr)] gap-6">
                <header>
                    <h1 className="text-2xl font-black tracking-tight">Hồ Sơ Cá Nhân</h1>
                    <p className="mt-1 text-[13px] text-slate-500">
                        Cấu hình thông tin tài khoản cá nhân và liên kết ngân hàng đối soát mặc định.
                    </p>
                </header>
                <section className="flex min-w-0 flex-col items-center gap-5 rounded-2xl border-2 border-[#ee4d2d]/35 bg-white p-6 text-center shadow-md shadow-rose-500/5 sm:flex-row sm:p-10 sm:text-left dark:bg-slate-900">
                    <div className="relative shrink-0">
                        <Avatar
                            size={96}
                            src={account.image}
                            className="border-4 border-slate-100 bg-indigo-500 text-3xl font-black shadow-md dark:border-slate-800"
                        >
                            {name.charAt(0).toUpperCase()}
                        </Avatar>
                        <span
                            className="absolute right-1 bottom-1 size-5 rounded-full border-2 border-white bg-emerald-500 dark:border-slate-900"
                            title="Tài khoản hoạt động"
                        />
                    </div>
                    <div className="min-w-0 space-y-1.5">
                        <h2 className="text-2xl font-black tracking-tight wrap-anywhere sm:text-3xl">{name}</h2>
                        <p className="text-sm font-medium wrap-anywhere text-slate-500">{account.email}</p>
                        <span
                            className={`inline-block rounded-full border border-slate-200 bg-slate-100 px-3 py-1 text-[11px] font-extrabold tracking-wider dark:border-slate-700 dark:bg-slate-800 ${rank.color}`}
                        >
                            THÀNH VIÊN {rank.label}
                        </span>
                        <div className="flex flex-wrap justify-center gap-3 pt-1 text-xs font-semibold sm:justify-start">
                            <span className="inline-flex items-center gap-1.5 rounded-full border border-slate-200 bg-slate-100 px-3 py-1 text-slate-600 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300">
                                <CalendarOutlined className="text-orange-500" /> Tham gia: {joinDate}
                            </span>
                            {emailVerified && (
                                <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-200 bg-emerald-50 px-3 py-1 text-emerald-600 dark:border-emerald-800 dark:bg-emerald-950/40">
                                    <CheckCircleOutlined /> Tài khoản đã xác nhận
                                </span>
                            )}
                        </div>
                    </div>
                </section>

                <Card variant="borderless" className="rounded-2xl shadow-sm">
                    <div className="flex min-w-0 flex-col items-center justify-between gap-6 md:flex-row">
                        <div className="flex w-full min-w-0 flex-1 flex-col items-center gap-6 sm:flex-row">
                            <img
                                src={`/saffi_${rankKey}.webp`}
                                alt={rank.label}
                                className="size-16 shrink-0 object-contain drop-shadow-sm"
                            />
                            <div className="w-full min-w-0 flex-1 text-center sm:text-left">
                                <div className="mb-3 flex flex-wrap justify-center gap-2 text-sm font-bold tracking-wide sm:justify-start">
                                    <span className={rank.color}>THÀNH VIÊN {rank.label}</span>
                                    {rank.next && (
                                        <>
                                            <span className="text-slate-400">→</span>
                                            <span className="text-[#ee4d2d]">THÀNH VIÊN {rank.next}</span>
                                        </>
                                    )}
                                </div>
                                <Progress
                                    percent={percent}
                                    strokeColor={{ '0%': '#f97316', '100%': '#f43f5e' }}
                                    showInfo={false}
                                    aria-label="Tiến độ xếp hạng"
                                />
                                <div className="flex flex-col items-center justify-between gap-2 text-[11px] font-semibold text-slate-500 sm:flex-row">
                                    <p>
                                        {rank.next
                                            ? `${completed} / ${rank.target} đơn hàng`
                                            : `Tổng đơn tích lũy: ${completed} đơn`}
                                    </p>
                                    {!rank.next ? (
                                        <p className="font-bold text-emerald-500">
                                            💎 Hạng Tinh Hoa tối thượng! Duy trì để bảo vệ đặc quyền.
                                        </p>
                                    ) : account.orders_to_next_rank > 0 ? (
                                        <p>
                                            Hoàn thành{' '}
                                            <strong className="text-[#ee4d2d]">{account.orders_to_next_rank}</strong>{' '}
                                            đơn nữa để thăng hạng
                                        </p>
                                    ) : (
                                        <p className="text-emerald-500">Đã đạt cấp bậc tối đa 🎉</p>
                                    )}
                                </div>
                            </div>
                        </div>
                        <div className="flex shrink-0 items-center divide-x divide-slate-200 text-center dark:divide-slate-700">
                            <div className="px-4">
                                <p className="mb-1 text-[10px] font-bold tracking-widest text-slate-400 uppercase">
                                    Ngày thường
                                </p>
                                <strong className="text-2xl font-black">{rank.regular}%</strong>
                            </div>
                            <div className="px-4">
                                <p className="mb-1 text-[10px] font-bold tracking-widest text-[#ee4d2d] uppercase">
                                    Ngày đôi / KM
                                </p>
                                <strong className="text-2xl font-black text-rose-500">{rank.promo}%</strong>
                            </div>
                        </div>
                    </div>
                </Card>

                <Card variant="borderless" className="rounded-2xl shadow-sm">
                    <Tabs
                        size="large"
                        items={[
                            {
                                key: 'personal',
                                icon: <UserOutlined />,
                                label: 'Cá Nhân',
                                children: (
                                    <div className="py-2">
                                        <PanelHeader
                                            title="Thông Tin Tài Khoản"
                                            detail="Quản lý thông tin cá nhân và thông báo email."
                                            icon={<UserOutlined />}
                                            editing={editingName}
                                            onEdit={editName}
                                            busy={savingName}
                                        />
                                        <Form
                                            form={profileForm}
                                            layout="vertical"
                                            initialValues={{ name }}
                                            onFinish={async ({ name: input }) => {
                                                setSavingName(true);
                                                const trimmed = input.trim();
                                                await save(
                                                    '/user/update',
                                                    'PUT',
                                                    { name: trimmed },
                                                    'Cập nhật họ và tên thành công!',
                                                    () => {
                                                        setName(trimmed);
                                                        setEditingName(false);
                                                    },
                                                );
                                                setSavingName(false);
                                            }}
                                        >
                                            <div className="grid gap-x-4 sm:grid-cols-2">
                                                <Form.Item
                                                    label="Họ tên"
                                                    name="name"
                                                    rules={[{ required: true, whitespace: true, max: 35 }]}
                                                >
                                                    <Input
                                                        size="large"
                                                        maxLength={35}
                                                        disabled={!editingName || savingName}
                                                    />
                                                </Form.Item>
                                                <Form.Item label="Địa chỉ email">
                                                    <Input size="large" value={account.email} disabled />
                                                </Form.Item>
                                            </div>
                                            <div className="mb-5 flex items-center justify-between gap-4 rounded-2xl border border-slate-200 bg-slate-50/70 p-4 dark:border-slate-800 dark:bg-slate-950/30">
                                                <div className="min-w-0">
                                                    <p className="text-sm font-bold">Thông báo đơn hàng qua email</p>
                                                    <p className="mt-1 text-xs leading-5 text-slate-500">
                                                        Bật/tắt nhận thông báo ghi nhận đơn hàng/hoàn tiền qua email
                                                    </p>
                                                </div>
                                                <Switch
                                                    aria-label="Thông báo đơn hàng qua email"
                                                    className="shrink-0"
                                                    checked={notifications}
                                                    loading={savingNotifications}
                                                    disabled={savingName || savingNotifications}
                                                    onChange={async (checked) => {
                                                        setSavingNotifications(true);
                                                        await save(
                                                            '/user/update',
                                                            'PUT',
                                                            { email_order_notifications: checked },
                                                            'Đã cập nhật thông báo email.',
                                                            () => setNotifications(checked),
                                                        );
                                                        setSavingNotifications(false);
                                                    }}
                                                />
                                            </div>
                                            {editingName && (
                                                <Button
                                                    type="primary"
                                                    htmlType="submit"
                                                    size="large"
                                                    loading={savingName}
                                                >
                                                    Lưu Thay Đổi
                                                </Button>
                                            )}
                                        </Form>
                                    </div>
                                ),
                            },
                            {
                                key: 'bank',
                                icon: <BankOutlined />,
                                label: 'Ngân Hàng',
                                children: (
                                    <div className="py-2">
                                        <PanelHeader
                                            title="Ngân Hàng Đối Soát"
                                            detail="Tài khoản ngân hàng dùng để nhận tiền hoàn."
                                            icon={<BankOutlined />}
                                            editing={editingBank}
                                            onEdit={() => setEditingBank(!editingBank)}
                                            busy={bank.loading || savingBank || Boolean(bank.error)}
                                        />
                                        {bank.error && <Alert type="error" title={bank.error} showIcon />}
                                        {!bank.loading && !bank.error && !editingBank && (
                                            <Form layout="vertical" disabled>
                                                <Form.Item label="Ngân hàng liên kết">
                                                    <Input
                                                        size="large"
                                                        value={
                                                            bank.data?.bank_name ??
                                                            banks.find((item) => item.bin === '970422')?.name ??
                                                            ''
                                                        }
                                                    />
                                                </Form.Item>
                                                <div className="grid gap-x-4 sm:grid-cols-2">
                                                    <Form.Item label="Số tài khoản">
                                                        <Input
                                                            size="large"
                                                            value={
                                                                bank.data
                                                                    ? maskAccountValue(bank.data.account_no, 4)
                                                                    : ''
                                                            }
                                                            placeholder="Nhập số tài khoản..."
                                                        />
                                                    </Form.Item>
                                                    <Form.Item label="Chủ tài khoản">
                                                        <Input
                                                            size="large"
                                                            value={
                                                                bank.data
                                                                    ? maskAccountValue(bank.data.account_name, 2)
                                                                    : ''
                                                            }
                                                            placeholder="NGUYEN VAN A"
                                                        />
                                                    </Form.Item>
                                                </div>
                                            </Form>
                                        )}
                                        {!bank.loading && !bank.error && editingBank && (
                                            <Form
                                                layout="vertical"
                                                initialValues={bank.data ?? { bank_id: '970422' }}
                                                disabled={savingBank}
                                                onFinish={async (data: Bank) => {
                                                    setSavingBank(true);
                                                    await save(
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
                                                        () => {
                                                            setEditingBank(false);
                                                            bank.reload();
                                                        },
                                                    );
                                                    setSavingBank(false);
                                                }}
                                            >
                                                <Form.Item
                                                    label="Ngân hàng liên kết"
                                                    name="bank_id"
                                                    rules={[{ required: true }]}
                                                >
                                                    <Select
                                                        size="large"
                                                        options={bankOptions}
                                                        showSearch={{ optionFilterProp: 'label' }}
                                                        placeholder="Chọn ngân hàng..."
                                                    />
                                                </Form.Item>
                                                <div className="grid gap-x-4 sm:grid-cols-2">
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
                                                        <Input
                                                            size="large"
                                                            inputMode="numeric"
                                                            placeholder="Nhập số tài khoản..."
                                                        />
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
                                                        <Input size="large" placeholder="NGUYEN VAN A" />
                                                    </Form.Item>
                                                </div>
                                                <Button
                                                    type="primary"
                                                    htmlType="submit"
                                                    size="large"
                                                    loading={savingBank}
                                                >
                                                    Lưu Tài Khoản Ngân Hàng
                                                </Button>
                                            </Form>
                                        )}
                                    </div>
                                ),
                            },
                            {
                                key: 'security',
                                icon: <LockOutlined />,
                                label: 'Bảo Mật',
                                children: (
                                    <div className="py-2">
                                        <PanelHeader
                                            title={passwordSet ? 'Thay Đổi Mật Khẩu' : 'Tạo Mật Khẩu Đăng Nhập'}
                                            detail={
                                                passwordSet
                                                    ? 'Cập nhật mật khẩu mới để tăng cường bảo vệ tài khoản cá nhân của bạn.'
                                                    : 'Thiết lập mật khẩu để đăng nhập bằng email và mật khẩu.'
                                            }
                                        />
                                        <Form
                                            form={passwordForm}
                                            layout="vertical"
                                            onFinish={async (data) => {
                                                setSavingPassword(true);
                                                await save(
                                                    '/user/password',
                                                    'POST',
                                                    data,
                                                    'Đã cập nhật mật khẩu.',
                                                    () => {
                                                        passwordForm.resetFields();
                                                        setPasswordSet(true);
                                                    },
                                                );
                                                setSavingPassword(false);
                                            }}
                                        >
                                            {passwordSet && (
                                                <Form.Item
                                                    label="Mật khẩu hiện tại"
                                                    name="current_password"
                                                    rules={[{ required: true }]}
                                                >
                                                    <Input.Password
                                                        size="large"
                                                        autoComplete="current-password"
                                                        placeholder="Nhập mật khẩu hiện tại..."
                                                    />
                                                </Form.Item>
                                            )}
                                            <div className="grid gap-x-4 sm:grid-cols-2">
                                                <Form.Item
                                                    label="Mật khẩu mới"
                                                    name="password"
                                                    rules={[{ required: true, min: 6 }]}
                                                >
                                                    <Input.Password
                                                        size="large"
                                                        autoComplete="new-password"
                                                        placeholder="Tối thiểu 6 ký tự..."
                                                    />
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
                                                                    : Promise.reject(
                                                                          new Error('Xác nhận mật khẩu không khớp.'),
                                                                      ),
                                                        }),
                                                    ]}
                                                >
                                                    <Input.Password
                                                        size="large"
                                                        autoComplete="new-password"
                                                        placeholder="Nhập lại mật khẩu mới..."
                                                    />
                                                </Form.Item>
                                            </div>
                                            <Button
                                                type="primary"
                                                htmlType="submit"
                                                size="large"
                                                loading={savingPassword}
                                            >
                                                {passwordSet ? 'Lưu Mật Khẩu Mới' : 'Thiết Lập Mật Khẩu'}
                                            </Button>
                                        </Form>
                                    </div>
                                ),
                            },
                        ]}
                    />
                </Card>
            </div>
        </PublicLayout>
    );
}

function PanelHeader({
    title,
    detail,
    icon,
    editing,
    onEdit,
    busy,
}: {
    title: string;
    detail: string;
    icon?: React.ReactNode;
    editing?: boolean;
    onEdit?: () => void;
    busy?: boolean;
}) {
    return (
        <div className="mb-6 flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-3 dark:border-slate-800">
            <div className="flex min-w-0 items-center gap-3">
                {icon && (
                    <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-orange-50 text-[#ee4d2d] dark:bg-orange-950/40">
                        {icon}
                    </span>
                )}
                <div className="min-w-0">
                    <h3 className="text-base font-bold">{title}</h3>
                    <p className="mt-1 text-xs text-slate-500">{detail}</p>
                </div>
            </div>
            {onEdit && (
                <Button
                    type="text"
                    className="text-xs font-bold"
                    icon={editing ? <CloseOutlined /> : <EditOutlined />}
                    onClick={onEdit}
                    disabled={busy}
                >
                    {editing ? 'HỦY BỎ' : 'CHỈNH SỬA'}
                </Button>
            )}
        </div>
    );
}
