import { Head, Link } from '@inertiajs/react';
import { Alert, Button, Card, Form, InputNumber, Statistic, Table, Tag, message } from 'antd';
import { useState } from 'react';
import PublicLayout from '../layouts/PublicLayout';
import { dateText, errorText, sessionApi, vnd } from '../lib/sessionApi';
import type { PageData } from '../lib/sessionApi';
import useApi from '../lib/useApi';

type Wallet = { available_balance: number; pending_balance: number; total_paid: number };
type Bank = { bank_name: string; account_no: string; account_name: string };
type Transaction = {
    id: number;
    type: string;
    amount: number;
    status: string;
    description?: string;
    reference_id?: string;
    created_at: string;
    reject_reason?: string;
    qr_code_url?: string;
};
const states: Record<string, { label: string; color: string }> = {
    pending: { label: 'Đang xử lý', color: 'gold' },
    success: { label: 'Thành công', color: 'green' },
    rejected: { label: 'Từ chối', color: 'red' },
};

export default function Finance({ account }: { account: { id: number } }) {
    const [page, setPage] = useState(1);
    const wallet = useApi<Wallet | null>('/wallet');
    const bank = useApi<Bank | null>(`/bank-account/${account.id}`);
    const ledger = useApi<PageData<Transaction>>(`/wallet/transactions?limit=10&page=${page}`);
    const [notice, holder] = message.useMessage();
    const [form] = Form.useForm<{ amount: number }>();
    const [submitting, setSubmitting] = useState(false);

    async function withdraw(values: { amount: number }) {
        setSubmitting(true);
        try {
            await sessionApi('/wallet/withdraw', 'POST', values);
            void notice.success('Đã gửi yêu cầu rút tiền.');
            form.resetFields();
            wallet.reload();
            if (page === 1) ledger.reload();
            else setPage(1);
        } catch (error) {
            void notice.error(errorText(error));
        } finally {
            setSubmitting(false);
        }
    }

    return (
        <PublicLayout>
            <Head title="Tài chính & Rút tiền | Saffi" />
            {holder}
            <div className="space-y-5">
                <header>
                    <h1 className="text-xl font-black sm:text-3xl">
                        Tài chính &amp; <span className="text-[#ee4d2d]">Rút tiền</span>
                    </h1>
                    <p className="mt-1 text-sm text-slate-500">Theo dõi số dư và lịch sử giao dịch của bạn.</p>
                </header>
                {wallet.error && <Alert type="error" title={wallet.error} />}
                <div className="grid gap-3 sm:grid-cols-3">
                    <Card loading={wallet.loading}>
                        <Statistic title="Số dư khả dụng" value={vnd.format(wallet.data?.available_balance ?? 0)} />
                    </Card>
                    <Card loading={wallet.loading}>
                        <Statistic title="Chờ xử lý" value={vnd.format(wallet.data?.pending_balance ?? 0)} />
                    </Card>
                    <Card loading={wallet.loading}>
                        <Statistic title="Đã rút" value={vnd.format(wallet.data?.total_paid ?? 0)} />
                    </Card>
                </div>
                <div className="grid min-w-0 items-start gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(0,2fr)]">
                    <Card className="min-w-0" title="Yêu cầu rút tiền" loading={bank.loading}>
                        {bank.error ? (
                            <Alert type="error" title={bank.error} />
                        ) : bank.data ? (
                            <>
                                <p className="mb-3">
                                    {bank.data.bank_name} · {bank.data.account_no} · {bank.data.account_name}
                                </p>
                                <Form form={form} layout="vertical" onFinish={withdraw}>
                                    <Form.Item
                                        label="Số tiền rút (VNĐ)"
                                        name="amount"
                                        rules={[{ required: true, type: 'number', min: 10000 }]}
                                    >
                                        <InputNumber min={10000} precision={0} className="w-full max-w-full" />
                                    </Form.Item>
                                    <Button type="primary" htmlType="submit" loading={submitting}>
                                        Gửi yêu cầu
                                    </Button>
                                </Form>
                            </>
                        ) : (
                            <Alert
                                type="info"
                                title="Bạn cần thêm tài khoản ngân hàng trước khi rút tiền."
                                action={<Link href="/ho-so">Đến hồ sơ</Link>}
                            />
                        )}
                    </Card>
                    <Card className="min-w-0" title="Lịch sử giao dịch">
                        {ledger.error && <Alert type="error" title={ledger.error} />}
                        <Table<Transaction>
                            rowKey="id"
                            dataSource={ledger.data?.data ?? []}
                            loading={ledger.loading}
                            scroll={{ x: 640 }}
                            pagination={{
                                current: page,
                                total: ledger.data?.total ?? 0,
                                pageSize: 10,
                                showSizeChanger: false,
                                onChange: setPage,
                            }}
                            columns={[
                                {
                                    title: 'Giao dịch',
                                    render: (_, row) => row.description || row.reference_id || row.type,
                                },
                                { title: 'Số tiền', render: (_, row) => vnd.format(row.amount) },
                                { title: 'Thời gian', render: (_, row) => dateText(row.created_at) },
                                {
                                    title: 'Trạng thái',
                                    render: (_, row) => (
                                        <>
                                            <Tag color={states[row.status]?.color}>
                                                {states[row.status]?.label ?? row.status}
                                            </Tag>
                                            {row.reject_reason && <div>{row.reject_reason}</div>}
                                        </>
                                    ),
                                },
                            ]}
                        />
                    </Card>
                </div>
            </div>
        </PublicLayout>
    );
}
