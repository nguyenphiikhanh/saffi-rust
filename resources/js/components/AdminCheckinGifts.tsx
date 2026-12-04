import { CloseOutlined, UserOutlined } from '@ant-design/icons';
import {
    Alert,
    Avatar,
    Button,
    Form,
    Input,
    InputNumber,
    Modal,
    Select,
    Space,
    Spin,
    Switch,
    Table,
    Tabs,
    Tag,
    message,
} from 'antd';
import type { TableColumnsType } from 'antd';
import { useState } from 'react';
import { dateText, errorText, sessionApi, type PageData } from '../lib/sessionApi';
import useApi from '../lib/useApi';
import MemberPicker, { type Member } from './AdminMemberPicker';

const giftPath = '/admin/system-config/checkin-gift';
const panel = 'rounded-2xl border border-slate-200 bg-white p-4 sm:p-5 dark:border-slate-800 dark:bg-slate-900';
const note = 'mt-1 text-xs leading-5 text-slate-500 dark:text-slate-400';
const heading = 'text-sm font-bold text-slate-900 dark:text-white';
const number = new Intl.NumberFormat('vi-VN');

type Reward = { points: number; amount_vnd: number };
type GiftConfig = { enabled: boolean; first_checkin_points: number; exchange_options: Reward[] };
type GroupMember = Member & { early_bird_count?: number; last_early_bird_at?: string };
type Group = {
    enabled: boolean;
    users: GroupMember[];
    start_time?: string;
    end_time?: string;
    today_early_bird?: (Member & { points: number }) | null;
};
type Entry = {
    id: number;
    user_id: number;
    user?: Member;
    type: string;
    points: number;
    amount_vnd?: number;
    description?: string;
    created_at?: string;
};

const tabs = [
    { key: 'config', label: '⚙️ Cấu hình chung', save: 'Lưu cấu hình' },
    { key: 'history', label: '📜 Lịch sử & quy đổi' },
    { key: 'priority', label: '🎯 Nhóm ưu tiên', save: 'Lưu nhóm ưu tiên' },
    { key: 'blocked', label: '🚫 Nhóm bị chặn', save: 'Lưu nhóm bị chặn' },
];

export default function AdminCheckinGifts() {
    const [tab, setTab] = useState('config');
    const [saving, setSaving] = useState<string>();
    const [historyVersion, setHistoryVersion] = useState(0);
    const [notice, holder] = message.useMessage();
    const active = tabs.find(({ key }) => key === tab);

    async function save<T>(section: string, path: string, payload: unknown, update: (data: T) => void) {
        setSaving(section);
        try {
            update(await sessionApi<T>(path, 'PUT', payload));
            void notice.success('Đã lưu cấu hình thành công.');
        } catch (error) {
            void notice.error(errorText(error));
        } finally {
            setSaving(undefined);
        }
    }

    return (
        <div className="flex min-w-0 flex-col gap-6 pb-12">
            {holder}
            <header className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                <div>
                    <h1 className="text-lg font-bold tracking-tight text-slate-800 dark:text-slate-100">
                        Quà Điểm Danh &amp; S-Point
                    </h1>
                    <p className="mt-1 text-[13px] text-slate-500 dark:text-slate-400">
                        Cấu hình tham số điểm danh, mốc quy đổi, nhóm ưu tiên nhận giải sớm nhất và quản lý lịch sử giao
                        dịch.
                    </p>
                </div>
                {active?.save && (
                    <Button
                        type="primary"
                        danger={tab === 'blocked'}
                        className="self-start font-bold sm:self-auto"
                        htmlType="submit"
                        form={`checkin-${tab}`}
                        loading={saving === tab}
                        disabled={Boolean(saving && saving !== tab)}
                    >
                        {active.save}
                    </Button>
                )}
            </header>
            <div
                data-checkin-tabs
                className="min-w-0 rounded-2xl border border-slate-200/80 bg-white px-4 pt-2 pb-4 shadow-sm sm:px-6 sm:pt-3 sm:pb-6 dark:border-slate-800 dark:bg-slate-900"
            >
                <Tabs
                    activeKey={tab}
                    onChange={setTab}
                    className="min-w-0"
                    items={tabs.map(({ key, label }) => ({
                        key,
                        label,
                        children:
                            key === 'config' ? (
                                <GiftSettings
                                    onSave={(values, update) => void save('config', giftPath, values, update)}
                                />
                            ) : key === 'history' ? (
                                <History revision={historyVersion} />
                            ) : (
                                <GroupSettings
                                    key={key}
                                    priority={key === 'priority'}
                                    onSave={(path, payload, update) => void save(key, path, payload, update)}
                                    onTrigger={() => setHistoryVersion((value) => value + 1)}
                                />
                            ),
                    }))}
                />
            </div>
        </div>
    );
}

function GiftSettings({ onSave }: { onSave: (value: GiftConfig, update: (value: GiftConfig) => void) => void }) {
    const settings = useApi<GiftConfig>(giftPath);
    const [form] = Form.useForm<GiftConfig>();
    const options = Form.useWatch('exchange_options', form) ?? settings.data?.exchange_options ?? [];
    if (settings.error) return <Alert type="error" showIcon title={settings.error} />;
    if (!settings.data) return <Spin className="my-8" />;

    return (
        <Form
            form={form}
            id="checkin-config"
            layout="vertical"
            initialValues={settings.data}
            onFinish={(values) =>
                onSave({ ...values, exchange_options: values.exchange_options ?? [] }, (data) =>
                    form.setFieldsValue(data),
                )
            }
            className="flex max-w-4xl flex-col gap-5 pt-2"
        >
            <section className={panel}>
                <div className="flex items-center justify-between gap-4">
                    <div>
                        <h2 className={heading}>Chức năng Quà điểm danh</h2>
                        <p className={note}>
                            Khi tắt, người dùng không thể truy cập trang điểm danh hoặc gọi API điểm danh nhận S-Point.
                        </p>
                    </div>
                    <Form.Item name="enabled" valuePropName="checked" noStyle>
                        <Switch aria-label="Chức năng Quà điểm danh" />
                    </Form.Item>
                </div>
            </section>
            <section className={panel}>
                <h2 className={heading}>Thưởng điểm danh sớm nhất</h2>
                <p className={note}>Chỉ người điểm danh đầu tiên trong ngày nhận thêm phần thưởng này.</p>
                <Form.Item
                    name="first_checkin_points"
                    label="Số S-Point thưởng thêm"
                    className="mt-4 mb-0!"
                    rules={[{ required: true, type: 'integer', min: 0, max: 100000 }]}
                >
                    <InputNumber min={0} max={100000} precision={0} className="w-full! sm:max-w-xs" />
                </Form.Item>
            </section>
            <section className={panel}>
                <Form.List name="exchange_options">
                    {(fields, { add, remove }) => (
                        <>
                            <div className="mb-4 flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                                <div>
                                    <h2 className={heading}>💰 Các Mốc Quy Đổi S-Point Sang VNĐ</h2>
                                    <p className={note}>
                                        Thiết lập các mốc chọn nhanh và giá trị tiền thưởng quy đổi tương ứng vào Ví
                                        người dùng.
                                    </p>
                                </div>
                                <Button
                                    type="dashed"
                                    className="self-start font-bold text-orange-600! sm:self-auto"
                                    onClick={() => {
                                        const last = options.at(-1);
                                        const points = (last?.points || 0) + 10;
                                        add({
                                            points,
                                            amount_vnd: last?.points
                                                ? Math.round((last.amount_vnd / last.points) * points)
                                                : 4000,
                                        });
                                    }}
                                >
                                    + Thêm mốc quy đổi
                                </Button>
                            </div>
                            <div className="space-y-3">
                                {!fields.length && (
                                    <p className="rounded-xl border border-dashed border-slate-200 py-8 text-center text-xs text-slate-400">
                                        Chưa có mốc quy đổi nào. Nhấn “+ Thêm mốc quy đổi” để tạo mới.
                                    </p>
                                )}
                                {fields.map(({ key, name }) => {
                                    const option = options[name];
                                    const rate = option?.points > 0 ? Math.round(option.amount_vnd / option.points) : 0;
                                    return (
                                        <div
                                            key={key}
                                            className="grid items-start gap-3 rounded-xl border border-slate-200/70 bg-slate-50 p-4 sm:grid-cols-3 dark:border-slate-700/60 dark:bg-slate-800/60"
                                        >
                                            <Form.Item
                                                name={[name, 'points']}
                                                label="Mức S-Point cần đổi:"
                                                className="mb-0!"
                                                rules={[
                                                    {
                                                        required: true,
                                                        type: 'integer',
                                                        min: 1,
                                                        message: 'Nhập số S-Point lớn hơn 0.',
                                                    },
                                                ]}
                                            >
                                                <InputNumber min={1} precision={0} suffix="Point" className="w-full!" />
                                            </Form.Item>
                                            <Form.Item
                                                name={[name, 'amount_vnd']}
                                                label="Nhận về vào Ví (VNĐ):"
                                                className="mb-0!"
                                                rules={[
                                                    {
                                                        required: true,
                                                        type: 'integer',
                                                        min: 0,
                                                        message: 'Nhập số tiền VNĐ từ 0 trở lên.',
                                                    },
                                                ]}
                                            >
                                                <InputNumber
                                                    min={0}
                                                    step={1000}
                                                    precision={0}
                                                    suffix="VNĐ"
                                                    className="w-full!"
                                                />
                                            </Form.Item>
                                            <div className="flex items-center justify-between gap-2 sm:mt-6 sm:justify-end">
                                                <Tag color="orange">≈ {number.format(rate || 0)}đ / S-Point</Tag>
                                                <Button type="text" danger onClick={() => remove(name)}>
                                                    Xóa
                                                </Button>
                                            </div>
                                        </div>
                                    );
                                })}
                            </div>
                        </>
                    )}
                </Form.List>
            </section>
        </Form>
    );
}

function MemberLabel({ member, size = 32 }: { member: Pick<Member, 'name' | 'image' | 'email'>; size?: number }) {
    return (
        <div className="flex min-w-0 items-center gap-2.5">
            <Avatar size={size} src={member.image || undefined} className="shrink-0 uppercase">
                {member.name?.charAt(0) || 'U'}
            </Avatar>
            <div className="flex min-w-0 flex-col text-xs">
                <span className="truncate font-bold text-slate-800 dark:text-slate-200">{member.name}</span>
                <span className="truncate text-[11px] text-slate-400">{member.email}</span>
            </div>
        </div>
    );
}

const types: Record<string, { filter: string; text: string; color: string }> = {
    checkin: { filter: 'Điểm danh hàng ngày', text: 'Point Điểm Danh', color: 'processing' },
    early_bird: { filter: 'Thưởng điểm danh sớm', text: 'Thưởng Sớm Nhất', color: 'warning' },
    referral_first_order: { filter: 'Thưởng đơn đầu giới thiệu', text: 'Thưởng Giới Thiệu', color: 'purple' },
    exchange: { filter: 'Quy đổi ra VNĐ', text: 'Quy Đổi Ví', color: 'error' },
};

function History({ revision }: { revision: number }) {
    const [type, setType] = useState('all');
    const [member, setMember] = useState<Member>();
    const [picker, setPicker] = useState(false);
    const [page, setPage] = useState(1);
    const [limit, setLimit] = useState(10);
    const query = new URLSearchParams({ page: String(page), per_page: String(limit), type });
    if (member) query.set('user_id', String(member.id));
    return (
        <div className="space-y-4 pt-2">
            <HistoryTable
                key={revision}
                query={query.toString()}
                page={page}
                limit={limit}
                onPage={(next, size) => {
                    setPage(size === limit ? next : 1);
                    setLimit(size);
                }}
                filters={
                    <div className="flex flex-wrap items-center gap-3">
                        <Space.Compact className="max-w-full">
                            <Button
                                className="h-9 min-w-0 rounded-xl font-semibold"
                                icon={member ? undefined : <UserOutlined />}
                                onClick={() => setPicker(true)}
                            >
                                {member ? (
                                    <>
                                        <Avatar size={24} src={member.image || undefined}>
                                            {member.name?.charAt(0) || 'U'}
                                        </Avatar>
                                        <span className="max-w-40 truncate">{member.name || member.email}</span>
                                    </>
                                ) : (
                                    'Chọn thành viên'
                                )}
                            </Button>
                            {member && (
                                <Button
                                    className="h-9"
                                    icon={<CloseOutlined />}
                                    aria-label="Bỏ lọc thành viên"
                                    onClick={() => {
                                        setMember(undefined);
                                        setPage(1);
                                    }}
                                />
                            )}
                        </Space.Compact>
                        <Select
                            aria-label="Loại giao dịch"
                            className="w-full sm:w-56"
                            value={type}
                            options={[
                                { value: 'all', label: 'Tất cả loại giao dịch' },
                                ...Object.entries(types).map(([value, item]) => ({ value, label: item.filter })),
                            ]}
                            onChange={(value) => {
                                setType(value);
                                setPage(1);
                            }}
                        />
                    </div>
                }
            />
            <Modal
                title="Tìm kiếm thành viên"
                open={picker}
                footer={null}
                onCancel={() => setPicker(false)}
                destroyOnHidden
            >
                <MemberPicker
                    onSelect={(user) => {
                        setMember(user);
                        setPage(1);
                        setPicker(false);
                    }}
                />
            </Modal>
        </div>
    );
}

const historyColumns: TableColumnsType<Entry> = [
    {
        title: 'Thành viên',
        key: 'user',
        render: (_, row) => (
            <MemberLabel
                size={34}
                member={{
                    ...row.user,
                    name: row.user?.name || `User #${row.user_id}`,
                    email: row.user?.email || 'N/A',
                }}
            />
        ),
    },
    {
        title: 'Loại giao dịch',
        key: 'type',
        render: (_, row) => <Tag color={types[row.type]?.color}>{types[row.type]?.text ?? row.type}</Tag>,
    },
    {
        title: 'Biến động Spoint',
        key: 'points',
        render: (_, row) => (
            <strong
                className={
                    row.points > 0
                        ? 'text-xs text-emerald-600 dark:text-emerald-400'
                        : 'text-xs text-rose-600 dark:text-rose-400'
                }
            >
                {row.points > 0 ? '+' : ''}
                {row.points} Point
            </strong>
        ),
    },
    {
        title: 'Số tiền quy đổi',
        key: 'amount',
        render: (_, row) =>
            row.amount_vnd && row.amount_vnd > 0 ? (
                <strong className="text-xs text-[#ee4d2d]">+{number.format(row.amount_vnd)} VNĐ</strong>
            ) : (
                <span className="text-slate-400">–</span>
            ),
    },
    { title: 'Mô tả', dataIndex: 'description', key: 'description' },
    {
        title: 'Thời gian',
        key: 'time',
        render: (_, row) => <span className="text-xs font-medium text-slate-500">{dateText(row.created_at)}</span>,
    },
];

function HistoryTable({
    query,
    page,
    limit,
    onPage,
    filters,
}: {
    query: string;
    page: number;
    limit: number;
    onPage: (page: number, size: number) => void;
    filters: React.ReactNode;
}) {
    const history = useApi<PageData<Entry>>(`/admin/spoint-transactions?${query}`);
    return (
        <>
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                {filters}
                <Button
                    className="self-start font-bold sm:self-auto"
                    loading={history.loading}
                    onClick={history.reload}
                >
                    🔄 Tải lại
                </Button>
            </div>
            {history.error && <Alert type="error" showIcon title={history.error} />}
            <Table
                rowKey="id"
                size="middle"
                columns={historyColumns}
                scroll={{ x: 'max-content' }}
                loading={history.loading}
                dataSource={history.data?.data ?? []}
                pagination={{ current: page, pageSize: limit, total: history.data?.total ?? 0, onChange: onPage }}
            />
        </>
    );
}

function GroupSettings({
    priority,
    onSave,
    onTrigger,
}: {
    priority: boolean;
    onSave: (path: string, payload: unknown, update: (value: Group) => void) => void;
    onTrigger: () => void;
}) {
    const path = `${giftPath}/${priority ? 'priority' : 'blocked'}-users`;
    const group = useApi<Group>(path);
    if (group.error) return <Alert type="error" showIcon title={group.error} />;
    if (!group.data) return <Spin className="my-8" />;
    return <GroupForm group={group.data} priority={priority} path={path} onSave={onSave} onTrigger={onTrigger} />;
}

function GroupForm({
    group,
    priority,
    path,
    onSave,
    onTrigger,
}: {
    group: Group;
    priority: boolean;
    path: string;
    onSave: (path: string, payload: unknown, update: (value: Group) => void) => void;
    onTrigger: () => void;
}) {
    const [draft, setDraft] = useState(group);
    const [picker, setPicker] = useState(false);
    const [triggering, setTriggering] = useState(false);
    const [notice, holder] = message.useMessage();
    const groupName = priority ? 'ưu tiên' : 'bị chặn';
    const winner = draft.today_early_bird;
    const today = new Intl.DateTimeFormat('vi-VN', { timeZone: 'Asia/Ho_Chi_Minh' }).format(new Date());

    async function trigger() {
        setTriggering(true);
        try {
            await sessionApi(`${giftPath}/trigger-auto-early-bird`, 'POST');
            void notice.success('Đã tự động gán điểm danh sớm nhất thành công!');
            onTrigger();
            const fresh = await sessionApi<Group>(path);
            const stats = new Map(fresh.users.map((user) => [user.id, user]));
            setDraft((current) => ({
                ...current,
                today_early_bird: fresh.today_early_bird,
                users: current.users.map((user) => stats.get(user.id) ?? user),
            }));
        } catch (error) {
            void notice.error(errorText(error));
        } finally {
            setTriggering(false);
        }
    }

    const columns: TableColumnsType<GroupMember> = [
        { title: 'Thành viên', key: 'member', render: (_, member) => <MemberLabel member={member} /> },
        ...(priority
            ? [
                  {
                      title: 'Số lần nhận giải',
                      key: 'count',
                      render: (_: unknown, member: GroupMember) => (
                          <Tag color="gold">🏆 {member.early_bird_count ?? 0} lần</Tag>
                      ),
                  },
                  {
                      title: 'Lần nhận gần nhất',
                      key: 'last',
                      render: (_: unknown, member: GroupMember) => (
                          <span className="text-xs text-slate-500">{dateText(member.last_early_bird_at)}</span>
                      ),
                  },
              ]
            : []),
        {
            title: 'Thao tác',
            key: 'remove',
            render: (_, member) => (
                <Button
                    type="text"
                    danger
                    onClick={() =>
                        setDraft((current) => ({
                            ...current,
                            users: current.users.filter(({ id }) => id !== member.id),
                        }))
                    }
                >
                    Xóa
                </Button>
            ),
        },
    ];

    return (
        <form
            id={priority ? 'checkin-priority' : 'checkin-blocked'}
            className="flex max-w-5xl flex-col gap-5 pt-2"
            onSubmit={(event) => {
                event.preventDefault();
                onSave(
                    path,
                    {
                        enabled: draft.enabled,
                        user_ids: draft.users.map(({ id }) => id),
                        ...(!priority
                            ? { start_time: draft.start_time || '00:00', end_time: draft.end_time || '00:05' }
                            : {}),
                    },
                    setDraft,
                );
            }}
        >
            {holder}
            <section className={panel}>
                <div className="flex flex-wrap items-center justify-between gap-4">
                    <div className="max-w-2xl">
                        <h2 className={heading}>
                            {priority
                                ? '🎯 Tự động gán giải điểm danh sớm nhất'
                                : '🚫 Chặn điểm danh cho nhóm chỉ định'}
                        </h2>
                        <p className={note}>
                            {priority
                                ? 'Vào 00:00 mỗi ngày, hệ thống chọn ngẫu nhiên một thành viên trong nhóm để tự động điểm danh và nhận giải Early Bird.'
                                : 'Khi bật, thành viên trong danh sách sẽ không thể điểm danh trong khung giờ chỉ định.'}
                        </p>
                    </div>
                    <div className="flex items-center gap-3">
                        {priority && (
                            <Button
                                type="dashed"
                                className="font-semibold text-amber-600!"
                                loading={triggering}
                                onClick={() => void trigger()}
                            >
                                ⚡ Chạy thử ngay
                            </Button>
                        )}
                        <Switch
                            aria-label={`Bật nhóm ${groupName}`}
                            checked={draft.enabled}
                            onChange={(enabled) => setDraft({ ...draft, enabled })}
                        />
                    </div>
                </div>
                {!priority && (
                    <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-slate-100 pt-3 dark:border-slate-800">
                        <span className="text-xs font-bold">⏰ Khung giờ chặn:</span>
                        <Input
                            type="time"
                            aria-label="Giờ bắt đầu"
                            className="w-32!"
                            value={draft.start_time ?? '00:00'}
                            onChange={(event) => setDraft({ ...draft, start_time: event.target.value })}
                        />
                        <span className="text-xs text-slate-400">đến</span>
                        <Input
                            type="time"
                            aria-label="Giờ kết thúc"
                            className="w-32!"
                            value={draft.end_time ?? '00:05'}
                            onChange={(event) => setDraft({ ...draft, end_time: event.target.value })}
                        />
                        <span className="text-[11px] text-slate-400 italic">
                            (Hỗ trợ cả khung giờ qua nửa đêm, ví dụ: 23:55 đến 00:05)
                        </span>
                    </div>
                )}
            </section>
            {priority && (
                <section className="flex items-center gap-3 rounded-2xl border border-amber-200/80 bg-amber-50/50 p-4 sm:p-5 dark:border-amber-900/40 dark:bg-amber-950/20">
                    <div className="grid size-10 shrink-0 place-items-center rounded-full bg-amber-100 text-lg dark:bg-amber-900/60">
                        🏆
                    </div>
                    <div className="min-w-0 space-y-1">
                        <h2 className="text-xs font-bold text-amber-900 dark:text-amber-200">
                            Người nhận giải sớm nhất hôm nay ({today})
                        </h2>
                        {winner ? (
                            <div className="flex flex-wrap items-center gap-2">
                                <MemberLabel member={winner} size={20} />
                                <Tag color="orange">+{winner.points} S-Point</Tag>
                            </div>
                        ) : (
                            <p className="text-xs text-slate-500">
                                Chưa có ai nhận giải hôm nay (hệ thống sẽ tự động kích hoạt vào lúc 00:00).
                            </p>
                        )}
                    </div>
                </section>
            )}
            <section className={panel}>
                <div className="mb-4 flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                    <div>
                        <h2 className={heading}>
                            👥 Danh Sách Thành Viên {priority ? 'Ưu Tiên' : 'Bị Chặn'} ({draft.users.length})
                        </h2>
                        <p className={note}>
                            {priority
                                ? 'Chỉ thành viên trong danh sách mới có cơ hội được gán giải điểm danh sớm nhất.'
                                : 'Các thành viên này sẽ bị từ chối điểm danh trong khung giờ đã thiết lập.'}
                        </p>
                    </div>
                    <Button
                        type="dashed"
                        className={
                            priority ? 'self-start font-bold text-indigo-600!' : 'self-start font-bold text-rose-600!'
                        }
                        onClick={() => setPicker(true)}
                    >
                        + Thêm thành viên
                    </Button>
                </div>
                {draft.users.length ? (
                    <Table
                        rowKey="id"
                        size="middle"
                        columns={columns}
                        dataSource={draft.users}
                        pagination={false}
                        scroll={{ x: 'max-content' }}
                    />
                ) : (
                    <p className="rounded-xl border border-dashed border-slate-200 py-8 text-center text-xs text-slate-400 dark:border-slate-800">
                        Chưa có thành viên nào trong nhóm {groupName}. Bấm “+ Thêm thành viên” để thêm tài khoản.
                    </p>
                )}
            </section>
            <Modal
                title={`Thêm thành viên vào Nhóm ${groupName}`}
                open={picker}
                footer={null}
                onCancel={() => setPicker(false)}
                destroyOnHidden
            >
                <MemberPicker
                    existingIds={draft.users.map(({ id }) => id)}
                    onSelect={(member) => {
                        setDraft((current) =>
                            current.users.some(({ id }) => id === member.id)
                                ? current
                                : { ...current, users: [...current.users, member] },
                        );
                        setPicker(false);
                    }}
                />
            </Modal>
        </form>
    );
}
