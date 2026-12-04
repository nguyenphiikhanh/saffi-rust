import { DeleteOutlined, ToolOutlined } from '@ant-design/icons';
import { Button, Card, Input, message } from 'antd';
import { useState } from 'react';
import { errorText, sessionApi } from '../lib/sessionApi';

const label = 'text-xs font-bold tracking-wider text-slate-700 uppercase dark:text-slate-300';

export default function AdminTools() {
    const [input, setInput] = useState('');
    const [output, setOutput] = useState('');
    const [busy, setBusy] = useState(false);
    const [notice, holder] = message.useMessage();

    async function convert() {
        if (busy || !input.trim()) return;
        setBusy(true);
        try {
            const result = await sessionApi<{ text: string }>('/admin/link/replace', 'POST', { text: input });
            if (typeof result?.text !== 'string') throw new Error('Dữ liệu trả về không hợp lệ.');
            setOutput(result.text);
            void notice.success('Convert Link thành công!');
        } catch (error) {
            void notice.error(errorText(error));
        } finally {
            setBusy(false);
        }
    }

    async function paste() {
        try {
            const text = await navigator.clipboard.readText();
            if (!text) {
                void notice.warning('Bộ nhớ tạm đang trống!');
                return;
            }
            setInput(text);
            void notice.success('Đã dán từ bộ nhớ tạm!');
        } catch {
            void notice.error('Trình duyệt không cho phép đọc bộ nhớ tạm!');
        }
    }

    async function copy() {
        try {
            await navigator.clipboard.writeText(output);
            void notice.success('Đã sao chép vào bộ nhớ tạm!');
        } catch {
            void notice.error('Trình duyệt không cho phép sao chép tự động!');
        }
    }

    return (
        <div className="flex min-w-0 flex-col gap-6 pb-12">
            {holder}
            <header>
                <h1 className="text-lg font-bold tracking-tight text-slate-800 dark:text-slate-100">
                    Công cụ Affiliate
                </h1>
                <p className="mt-1 text-[13px] text-slate-500 dark:text-slate-400">
                    Tổng hợp các tiện ích giúp bạn tối ưu công việc tiếp thị.
                </p>
            </header>
            <Card
                variant="borderless"
                className="min-w-0 overflow-hidden rounded-2xl! shadow-sm"
                classNames={{ body: 'p-4! sm:p-6!' }}
            >
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-4 dark:border-slate-800">
                    <h2 className="flex items-center gap-2 text-base font-bold text-slate-800 dark:text-slate-100">
                        <ToolOutlined className="text-orange-500" /> Convert Text / Link
                    </h2>
                    <span className="text-xs text-slate-500 dark:text-slate-400">
                        Tự động nhận diện và thay link rút gọn Shopee bằng link affiliate.
                    </span>
                </div>
                <form
                    className="grid gap-6 pt-6 lg:grid-cols-2"
                    onSubmit={(event) => {
                        event.preventDefault();
                        void convert();
                    }}
                >
                    <div className="flex min-w-0 flex-col gap-2">
                        <div className="flex min-h-6 flex-wrap items-center justify-between gap-x-3 gap-y-1">
                            <label className={label} htmlFor="tools-original">
                                Văn bản gốc chứa Link
                            </label>
                            <div className="flex items-center gap-3">
                                {input && (
                                    <Button
                                        type="link"
                                        danger
                                        size="small"
                                        icon={<DeleteOutlined />}
                                        disabled={busy}
                                        className="px-0! text-xs font-semibold"
                                        onClick={() => {
                                            setInput('');
                                            setOutput('');
                                            void notice.success('Đã xoá nội dung!');
                                        }}
                                    >
                                        Xoá (Clear)
                                    </Button>
                                )}
                                <Button
                                    type="link"
                                    size="small"
                                    disabled={busy}
                                    className="px-0! text-xs font-semibold"
                                    onClick={() => void paste()}
                                >
                                    Dán (Paste)
                                </Button>
                            </div>
                        </div>
                        <Input.TextArea
                            id="tools-original"
                            rows={12}
                            value={input}
                            readOnly={busy}
                            onChange={(event) => setInput(event.target.value)}
                            className="w-full text-sm leading-relaxed"
                            placeholder="Dán đoạn văn bản hoặc nhiều link vào đây..."
                        />
                        <Button
                            type="primary"
                            htmlType="submit"
                            size="large"
                            loading={busy}
                            disabled={!input.trim()}
                            className="mt-2 w-full font-semibold"
                        >
                            Thực hiện Convert Link
                        </Button>
                    </div>
                    <div className="flex min-w-0 flex-col gap-2">
                        <div className="flex min-h-6 flex-wrap items-center justify-between gap-x-3 gap-y-1">
                            <label className={label} htmlFor="tools-result">
                                Kết quả (Văn bản đã Convert)
                            </label>
                            <Button
                                type="link"
                                size="small"
                                className="px-0! text-xs font-semibold"
                                disabled={!output || busy}
                                onClick={() => void copy()}
                            >
                                Sao chép (Copy)
                            </Button>
                        </div>
                        <Input.TextArea
                            id="tools-result"
                            rows={12}
                            value={output}
                            readOnly
                            className="min-h-[300px] w-full flex-1 cursor-text! bg-slate-50! text-sm leading-relaxed dark:bg-slate-900!"
                            placeholder="Kết quả sau khi chuyển đổi sẽ hiển thị tại đây..."
                        />
                    </div>
                </form>
            </Card>
        </div>
    );
}
