import {
    EyeOutlined,
    InboxOutlined,
    MailOutlined,
    PlusOutlined,
    ReloadOutlined,
    SaveOutlined,
    SendOutlined,
    UndoOutlined,
} from '@ant-design/icons';
import { Alert, Button, Input, Modal, Popconfirm, Spin, Switch, message } from 'antd';
import { useEffect, useRef, useState } from 'react';
import type { Editor } from 'tinymce';
import { errorText, sessionApi } from '../lib/sessionApi';
import useApi from '../lib/useApi';

type Template = {
    key: string;
    name: string;
    subject: string;
    body_html: string;
    is_active: boolean;
    available_variables?: string[] | null;
};
type Preview = { subject: string; html: string };
const base = '/admin/email-templates';
const panel =
    'min-w-0 rounded-2xl border border-slate-200/80 bg-white p-4 shadow-xs sm:p-6 dark:border-slate-800 dark:bg-slate-900';
const label = 'text-[11px] font-extrabold tracking-wider text-slate-500 uppercase dark:text-slate-400';
const descriptions: Record<string, string> = {
    name: 'Tên thành viên',
    email: 'Email thành viên',
    order_id: 'Mã đơn hàng',
    amount: 'Số tiền hoa hồng',
    commission: 'Số tiền hoa hồng',
    reset_url: 'Đường dẫn đặt lại mật khẩu',
    year: 'Năm hiện tại',
};

export default function AdminEmailTemplates() {
    const templates = useApi<Template[]>(base);
    const [updated, setUpdated] = useState<Record<string, Template>>({});
    const [selection, setSelection] = useState('');
    const [busy, setBusy] = useState(false);
    const [seeding, setSeeding] = useState(false);
    const [notice, holder] = message.useMessage();
    const entries = (templates.data ?? []).map((item) => updated[item.key] ?? item);
    const active = entries.find(({ key }) => key === selection) ?? entries[0];

    async function seed() {
        setSeeding(true);
        try {
            await sessionApi(`${base}/seed`, 'POST');
            templates.reload();
            void notice.success('Đã khởi tạo mẫu email mặc định.');
        } catch (error) {
            void notice.error(errorText(error));
        } finally {
            setSeeding(false);
        }
    }

    return (
        <div className="flex min-w-0 flex-col gap-6 pb-6">
            {holder}
            <header className={panel}>
                <div className="flex flex-wrap items-center justify-between gap-4">
                    <div>
                        <h2 className="flex items-center gap-2.5 text-xl font-black tracking-tight text-slate-900 dark:text-white">
                            <span className="grid size-9 shrink-0 place-items-center rounded-xl bg-orange-500/10 text-lg text-orange-600">
                                <MailOutlined />
                            </span>
                            Quản Lý Mẫu Email
                        </h2>
                        <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                            Tùy chỉnh tiêu đề, nội dung HTML, biến động và kiểm tra gửi email tự động.
                        </p>
                    </div>
                    <div className="flex flex-wrap items-center gap-3">
                        <Button
                            icon={<ReloadOutlined />}
                            loading={templates.loading}
                            disabled={busy || seeding}
                            className="font-bold"
                            onClick={() => {
                                setUpdated({});
                                templates.reload();
                            }}
                        >
                            Làm mới
                        </Button>
                        <Button
                            type="primary"
                            icon={<SaveOutlined />}
                            htmlType="submit"
                            form="email-template-editor"
                            loading={busy}
                            disabled={!active}
                            className="font-bold"
                        >
                            Lưu Mẫu Email
                        </Button>
                    </div>
                </div>
                {entries.length > 0 && (
                    <div
                        role="group"
                        aria-label="Mẫu email"
                        className="mt-4 flex flex-wrap gap-2 border-t border-slate-100 pt-3 dark:border-slate-800"
                    >
                        {entries.map((item) => (
                            <button
                                type="button"
                                key={item.key}
                                disabled={busy}
                                aria-pressed={active?.key === item.key}
                                className={`inline-flex cursor-pointer items-center gap-2 rounded-xl border px-4 py-2 text-left text-xs font-bold transition-colors ${
                                    active?.key === item.key
                                        ? 'border-slate-900 bg-slate-900 text-white dark:border-orange-500 dark:bg-orange-500'
                                        : 'border-slate-200 bg-slate-50 text-slate-600 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300'
                                }`}
                                onClick={() => setSelection(item.key)}
                            >
                                <span
                                    aria-label={item.is_active ? 'Đang bật' : 'Đang tắt'}
                                    className={`size-2 shrink-0 rounded-full ${item.is_active ? 'bg-emerald-400' : 'bg-slate-400'}`}
                                />
                                {item.name}
                            </button>
                        ))}
                    </div>
                )}
            </header>
            {templates.error ? (
                <Alert type="error" showIcon title={templates.error} />
            ) : templates.loading ? (
                <Spin />
            ) : active ? (
                <TemplateEditor
                    key={active.key}
                    initial={active}
                    onBusy={setBusy}
                    onUpdate={(item) => setUpdated((previous) => ({ ...previous, [item.key]: item }))}
                />
            ) : (
                <div className={`${panel} flex flex-col items-center py-16! text-center`}>
                    <span className="mb-4 grid size-16 place-items-center rounded-2xl bg-orange-500/10 text-3xl text-orange-500">
                        <InboxOutlined />
                    </span>
                    <h3 className="text-base font-bold text-slate-800 dark:text-slate-100">
                        Chưa có mẫu email nào trong hệ thống
                    </h3>
                    <p className="mt-1 mb-6 max-w-md text-xs text-slate-500">
                        Khởi tạo mẫu đơn hàng mới, hoàn tiền, rút tiền và đặt lại mật khẩu.
                    </p>
                    <Button
                        type="primary"
                        size="large"
                        icon={<PlusOutlined />}
                        loading={seeding}
                        onClick={() => void seed()}
                    >
                        Khởi Tạo 4 Mẫu Email Mặc Định
                    </Button>
                </div>
            )}
        </div>
    );
}

function TemplateEditor({
    initial,
    onBusy,
    onUpdate,
}: {
    initial: Template;
    onBusy: (busy: boolean) => void;
    onUpdate: (item: Template) => void;
}) {
    const [draft, setDraft] = useState(initial);
    const [editorVersion, setEditorVersion] = useState(0);
    const [preview, setPreview] = useState<Preview>();
    const [testOpen, setTestOpen] = useState(false);
    const [email, setEmail] = useState('');
    const [action, setAction] = useState<'save' | 'preview' | 'reset' | 'test'>();
    const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; text: string }>();
    const [ready, setReady] = useState(false);
    const textarea = useRef<HTMLTextAreaElement>(null);
    const editor = useRef<Editor>(null);
    const body = useRef(initial.body_html);
    const request = useRef(false);
    const path = `${base}/${encodeURIComponent(initial.key)}`;

    useEffect(() => {
        let alive = true;
        let instance: Editor | undefined;
        const target = textarea.current;
        if (!target) return;
        void import('../lib/emailEditor')
            .then(async ({ startEmailEditor }) => {
                if (!alive) return;
                const [created] = await startEmailEditor(target, (html) => {
                    if (alive) body.current = html;
                });
                if (!alive) {
                    created?.remove();
                    return;
                }
                instance = created;
                editor.current = created;
                setReady(Boolean(created));
            })
            .catch(() => {
                if (alive) setReady(false);
            });
        return () => {
            alive = false;
            instance?.remove();
            editor.current = null;
        };
    }, [editorVersion]);

    function insert(name: string) {
        const value = ` {${name}} `;
        if (editor.current) {
            editor.current.focus();
            editor.current.insertContent(value);
            body.current = editor.current.getContent();
            return;
        }
        const field = textarea.current;
        if (!field) return;
        field.setRangeText(value, field.selectionStart, field.selectionEnd, 'end');
        field.focus();
        body.current = field.value;
    }

    async function submit(kind: NonNullable<typeof action>) {
        if (request.current) return;
        request.current = true;
        onBusy(true);
        setAction(kind);
        setFeedback(undefined);
        const payload = { subject: draft.subject, body_html: body.current };
        try {
            if (kind === 'preview') {
                setPreview(await sessionApi<Preview>(`${path}/preview`, 'POST', payload));
            } else if (kind === 'test') {
                await sessionApi(`${path}/send-test`, 'POST', { ...payload, to_email: email.trim() });
                setTestOpen(false);
                setFeedback({ type: 'success', text: 'Đã gửi email thử nghiệm thành công!' });
            } else {
                const saved =
                    kind === 'reset'
                        ? await sessionApi<Template>(`${path}/reset`, 'POST')
                        : await sessionApi<Template>(path, 'PUT', { ...payload, is_active: draft.is_active });
                setDraft(saved);
                onUpdate(saved);
                if (kind === 'reset') {
                    body.current = saved.body_html;
                    setReady(false);
                    setEditorVersion((version) => version + 1);
                }
                setFeedback({
                    type: 'success',
                    text: kind === 'reset' ? 'Đã khôi phục mẫu mặc định.' : 'Đã lưu mẫu email.',
                });
            }
        } catch (error) {
            setFeedback({ type: 'error', text: errorText(error) });
        } finally {
            request.current = false;
            onBusy(false);
            setAction(undefined);
        }
    }

    return (
        <>
            {feedback && !(testOpen && feedback.type === 'error') && (
                <Alert
                    type={feedback.type}
                    showIcon
                    closable
                    title={feedback.text}
                    onClose={() => setFeedback(undefined)}
                />
            )}
            <form
                className={`${panel} flex flex-col gap-6`}
                id="email-template-editor"
                onSubmit={(event) => {
                    event.preventDefault();
                    void submit('save');
                }}
            >
                <div>
                    <h3 className={`${label} mb-2.5`}>Các biến hỗ trợ</h3>
                    <div className="flex flex-wrap items-center gap-2.5">
                        <Popconfirm
                            title="Khôi phục mẫu này về nội dung mặc định ban đầu?"
                            okText="Khôi phục"
                            cancelText="Hủy"
                            onConfirm={() => submit('reset')}
                        >
                            <Button
                                size="small"
                                icon={<UndoOutlined />}
                                disabled={Boolean(action)}
                                className="rounded-xl! border-amber-300! bg-amber-50! font-bold text-amber-700! dark:bg-amber-950! dark:text-amber-300!"
                            >
                                Nhập mẫu mặc định
                            </Button>
                        </Popconfirm>
                        {draft.available_variables?.map((name) => (
                            <button
                                type="button"
                                key={name}
                                title="Chèn biến vào vị trí con trỏ"
                                disabled={Boolean(action)}
                                className="cursor-pointer rounded-xl border border-slate-200 bg-slate-50 px-3 py-1.5 font-mono text-xs hover:border-orange-500 dark:border-slate-700 dark:bg-slate-800"
                                onClick={() => insert(name)}
                            >
                                <strong className="text-amber-600 dark:text-amber-400">{`{${name}}`}</strong>
                                {descriptions[name] && (
                                    <span className="ml-1 text-[11px] text-slate-500">- {descriptions[name]}</span>
                                )}
                            </button>
                        ))}
                    </div>
                </div>
                <div>
                    <div className="mb-2 flex flex-wrap items-center justify-between gap-3">
                        <label className={label} htmlFor="email-template-subject">
                            Tiêu đề email
                        </label>
                        <div className="flex gap-2">
                            <Button
                                size="small"
                                icon={<EyeOutlined />}
                                disabled={Boolean(action)}
                                loading={action === 'preview'}
                                onClick={() => void submit('preview')}
                                className="border-blue-200! bg-blue-50! font-bold text-blue-700! dark:bg-blue-950! dark:text-blue-300!"
                            >
                                Xem trước
                            </Button>
                            <Button
                                size="small"
                                icon={<SendOutlined />}
                                disabled={Boolean(action)}
                                onClick={() => {
                                    setFeedback(undefined);
                                    setEmail('');
                                    setTestOpen(true);
                                }}
                                className="border-emerald-200! bg-emerald-50! font-bold text-emerald-700! dark:bg-emerald-950! dark:text-emerald-300!"
                            >
                                Gửi thử
                            </Button>
                        </div>
                    </div>
                    <div className="flex flex-wrap items-center gap-3">
                        <Input
                            id="email-template-subject"
                            size="large"
                            className="min-w-48 flex-1 rounded-xl!"
                            maxLength={255}
                            placeholder="Nhập tiêu đề email..."
                            required
                            value={draft.subject}
                            disabled={Boolean(action)}
                            onChange={(event) => setDraft({ ...draft, subject: event.target.value })}
                        />
                        <div className="flex items-center gap-2 rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2 dark:border-slate-700 dark:bg-slate-800">
                            <Switch
                                aria-label="Bật gửi mail"
                                checked={draft.is_active}
                                disabled={Boolean(action)}
                                onChange={(is_active) => setDraft({ ...draft, is_active })}
                            />
                            <span className="text-xs font-bold text-slate-700 dark:text-slate-200">Bật gửi mail</span>
                        </div>
                    </div>
                </div>
                <div>
                    <label className={`${label} mb-2 block`} htmlFor="email-template-html">
                        Nội dung HTML Template
                    </label>
                    <div className="min-w-0 overflow-hidden rounded-2xl border border-slate-200 dark:border-slate-800">
                        <textarea
                            key={editorVersion}
                            ref={textarea}
                            id="email-template-html"
                            aria-label="Nội dung HTML Template"
                            defaultValue={draft.body_html}
                            className="block min-h-[560px] w-full p-3 font-mono text-xs"
                            readOnly={!ready && Boolean(action)}
                            onChange={(event) => {
                                body.current = event.currentTarget.value;
                            }}
                        />
                    </div>
                </div>
            </form>
            <Modal
                title={`Xem Trước: ${initial.name}`}
                width={840}
                open={Boolean(preview)}
                footer={null}
                onCancel={() => setPreview(undefined)}
            >
                {preview && (
                    <div className="flex flex-col gap-3">
                        <p className="rounded-xl bg-slate-100 p-3 font-mono text-xs dark:bg-slate-800">
                            <strong>Tiêu đề:</strong> {preview.subject}
                        </p>
                        <iframe
                            title="Nội dung email xem trước"
                            sandbox=""
                            referrerPolicy="no-referrer"
                            className="h-[min(520px,65dvh)] w-full rounded-xl border border-slate-200 bg-white dark:border-slate-700"
                            srcDoc={preview.html}
                        />
                    </div>
                )}
            </Modal>
            <Modal
                title={`Gửi Email Thử Nghiệm: ${initial.name}`}
                open={testOpen}
                okText="Gửi Email Thử Nghiệm"
                cancelText="Hủy"
                confirmLoading={action === 'test'}
                okButtonProps={{ htmlType: 'submit', form: 'send-test-email' }}
                onCancel={() => {
                    if (!action) {
                        setTestOpen(false);
                        setFeedback(undefined);
                    }
                }}
            >
                <form
                    id="send-test-email"
                    className="flex flex-col gap-3"
                    onSubmit={(event) => {
                        event.preventDefault();
                        void submit('test');
                    }}
                >
                    <p className="text-xs text-slate-500">
                        Email thử nghiệm dùng nội dung hiện tại và dữ liệu mẫu để gửi qua Resend.
                    </p>
                    {feedback?.type === 'error' && <Alert type="error" showIcon title={feedback.text} />}
                    <div>
                        <label htmlFor="email-template-recipient" className={`${label} mb-1.5 block`}>
                            Email người nhận
                        </label>
                        <Input
                            id="email-template-recipient"
                            type="email"
                            required
                            maxLength={255}
                            placeholder="Ví dụ: admin@saffi.vn..."
                            value={email}
                            disabled={Boolean(action)}
                            onChange={(event) => setEmail(event.target.value)}
                        />
                    </div>
                </form>
            </Modal>
        </>
    );
}
