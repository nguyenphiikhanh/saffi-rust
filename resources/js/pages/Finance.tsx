import {
    BankOutlined,
    CheckCircleOutlined,
    ClockCircleOutlined,
    DownOutlined,
    GiftOutlined,
    LoadingOutlined,
    ShareAltOutlined,
    WalletOutlined,
    WarningOutlined,
} from '@ant-design/icons';
import { Head, Link } from '@inertiajs/react';
import { Alert, Button, Card, Col, Form, Grid, Input, Modal, Row, Skeleton, Tag } from 'antd';
import { useEffect, useState } from 'react';
import PublicLayout from '../layouts/PublicLayout';
import { maskAccountValue } from '../lib/bankMask';
import { dateText, errorText, sessionApi } from '../lib/sessionApi';
import type { PageData } from '../lib/sessionApi';
import useApi from '../lib/useApi';

type Wallet = { available_balance: number; pending_balance: number; total_paid: number };
type Bank = { bank_name: string; account_no: string; account_name?: string };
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

const numberFormat = new Intl.NumberFormat('vi-VN', { maximumFractionDigits: 0 });
const moneyText = (amount: number) => numberFormat.format(Number(amount) || 0) + 'đ';

function transactionName(type: string) {
    if (type === 'referral_commission') return 'Hoa hồng Giới thiệu';
    if (type === 'point') return 'Đổi thưởng Point';
    if (type === 'commission') return 'Hoàn tiền';
    return 'Rút tiền';
}

function transactionIcon(type: string) {
    if (type === 'referral_commission') return <ShareAltOutlined />;
    if (type === 'point') return <GiftOutlined />;
    if (type === 'commission') return <BankOutlined />;
    return <WalletOutlined />;
}

function transactionTone(type: string) {
    if (type === 'referral_commission') return 'bg-amber-100 text-amber-600 dark:bg-amber-950/60 dark:text-amber-400';
    if (type === 'point') return 'bg-orange-100 text-orange-600 dark:bg-orange-950/60 dark:text-orange-400';
    if (type === 'commission') return 'bg-blue-100 text-blue-600 dark:bg-blue-950/60 dark:text-blue-400';
    return 'bg-rose-100 text-rose-600 dark:bg-rose-950/60 dark:text-rose-400';
}

function transactionStatus(status: string) {
    if (status === 'completed' || status === 'success') return { label: 'Thành công', color: 'success' };
    if (status === 'pending') return { label: 'Đang xử lý', color: 'warning' };
    return { label: 'Đã hủy', color: 'error' };
}

export default function Finance({ account }: { account: { id: number } }) {
    const desktop = Grid.useBreakpoint().lg;
    const wallet = useApi<Wallet | null>('/wallet');
    const bank = useApi<Bank | null>('/bank-account/' + account.id);
    const [amountText, setAmountText] = useState('');
    const [submitting, setSubmitting] = useState(false);
    const [errorMsg, setErrorMsg] = useState('');
    const [successMsg, setSuccessMsg] = useState('');
    const [historyRows, setHistoryRows] = useState<Transaction[]>([]);
    const [historyPage, setHistoryPage] = useState(1);
    const [historyTotal, setHistoryTotal] = useState(0);
    const [historyPageSize, setHistoryPageSize] = useState(10);
    const [historyLoading, setHistoryLoading] = useState(true);
    const [loadMoreLoading, setLoadMoreLoading] = useState(false);
    const [historyError, setHistoryError] = useState('');
    const [historyRevision, setHistoryRevision] = useState(0);

    const availableBalance = Number(wallet.data?.available_balance ?? 0);
    const amount = Number(amountText.replace(/\D/g, '')) || 0;
    const hasBankAccount = Boolean(bank.data?.bank_name && bank.data?.account_no);
    const maskedNumber = maskAccountValue(bank.data?.account_no, 4);
    const maskedName = maskAccountValue(bank.data?.account_name, 2);
    const amountError =
        amountText && amount < 10000
            ? 'Số tiền rút tối thiểu là 10.000đ'
            : amountText && amount > availableBalance
              ? 'Số dư khả dụng không đủ'
              : '';
    const totalPages = Math.ceil(historyTotal / historyPageSize);

    useEffect(() => {
        const controller = new AbortController();
        const firstPage = historyPage === 1;
        if (firstPage) setHistoryLoading(true);
        else setLoadMoreLoading(true);

        void sessionApi<PageData<Transaction>>(
            '/wallet/transactions?limit=10&page=' + historyPage,
            'GET',
            undefined,
            controller.signal,
        )
            .then((result) => {
                setHistoryRows((current) => (firstPage ? result.data : [...current, ...result.data]));
                setHistoryTotal(result.total);
                setHistoryPageSize(result.per_page || 10);
                setHistoryError('');
            })
            .catch((error: unknown) => {
                if (!controller.signal.aborted) setHistoryError(errorText(error));
            })
            .finally(() => {
                if (!controller.signal.aborted) {
                    setHistoryLoading(false);
                    setLoadMoreLoading(false);
                }
            });

        return () => controller.abort();
    }, [historyPage, historyRevision]);

    async function withdraw() {
        if (!hasBankAccount || amount < 10000 || amount > availableBalance || submitting) return;
        setSubmitting(true);
        setErrorMsg('');
        setSuccessMsg('');
        try {
            await sessionApi('/wallet/withdraw', 'POST', { amount });
            setSuccessMsg('Yêu cầu rút tiền thành công! Hệ thống đang xử lý đối soát tự động.');
            setAmountText('');
            wallet.reload();
            setHistoryRows([]);
            setHistoryPage(1);
            setHistoryRevision((revision) => revision + 1);
        } catch (error) {
            setErrorMsg(errorText(error));
        } finally {
            setSubmitting(false);
        }
    }

    function withdrawAll() {
        setAmountText(availableBalance ? numberFormat.format(availableBalance) : '');
    }

    function showRejectReason(reason?: string) {
        Modal.info({
            title: 'Lý do từ chối',
            content: reason || 'Không có lý do cụ thể hoặc yêu cầu bị huỷ bỏ.',
            okText: 'Đóng',
            centered: true,
        });
    }

    return (
        <PublicLayout>
            <Head title="Tài chính & Rút tiền | Saffi" />
            <div className="w-full">
                <header className="mb-4 sm:mb-6">
                    <h1 className="m-0 text-xl font-black tracking-tight text-slate-800 dark:text-slate-100 sm:text-2xl">
                        Quản Lý Tài Chính
                    </h1>
                    <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400 sm:mt-1 sm:text-[13px]">
                        Yêu cầu rút số dư hoa hồng tích lũy về tài khoản ngân hàng của bạn cực kỳ nhanh chóng.
                    </p>
                </header>

                {wallet.error && <Alert type="error" showIcon title={wallet.error} className="mb-4 rounded-xl" />}
                <div className="mb-6 grid grid-cols-1 gap-4 md:mb-8 md:grid-cols-3">
                    <Card bordered={false} className="rounded-2xl bg-orange-50 shadow-sm dark:bg-orange-950/20">
                        <div className="mb-2 flex items-start justify-between sm:mb-4">
                            <span className="text-[10px] font-bold uppercase tracking-widest text-slate-500 sm:text-[11px]">
                                Số dư khả dụng
                            </span>
                            <span className="flex size-8 items-center justify-center rounded-xl bg-orange-100 text-lg text-[#ee4d2d] dark:bg-orange-900/40 sm:size-10 sm:text-xl">
                                <BankOutlined />
                            </span>
                        </div>
                        <Skeleton active loading={wallet.loading} paragraph={{ rows: 1 }}>
                            <div className="text-2xl font-black text-slate-800 dark:text-slate-100 sm:text-3xl">
                                {moneyText(availableBalance)}
                            </div>
                            <div className="mt-1 text-[10px] font-bold text-slate-400 sm:mt-2">Có thể thanh toán</div>
                        </Skeleton>
                    </Card>
                    <Card bordered={false} className="rounded-2xl bg-white shadow-sm dark:bg-slate-900">
                        <div className="mb-2 flex items-start justify-between sm:mb-4">
                            <span className="text-[10px] font-bold uppercase tracking-widest text-slate-500 sm:text-[11px]">
                                Chờ xử lý
                            </span>
                            <span className="flex size-8 items-center justify-center rounded-xl bg-amber-50 text-lg text-amber-500 dark:bg-amber-900/20 sm:size-10 sm:text-xl">
                                <ClockCircleOutlined />
                            </span>
                        </div>
                        <Skeleton active loading={wallet.loading} paragraph={{ rows: 1 }}>
                            <div className="text-2xl font-black text-slate-800 dark:text-slate-100 sm:text-3xl">
                                {moneyText(Number(wallet.data?.pending_balance ?? 0))}
                            </div>
                            <div className="mt-1 text-[10px] font-bold text-slate-400 sm:mt-2">Chờ rút tiền</div>
                        </Skeleton>
                    </Card>
                    <Card bordered={false} className="rounded-2xl bg-white shadow-sm dark:bg-slate-900">
                        <div className="mb-2 flex items-start justify-between sm:mb-4">
                            <span className="text-[10px] font-bold uppercase tracking-widest text-slate-500 sm:text-[11px]">
                                Đã thanh toán
                            </span>
                            <span className="flex size-8 items-center justify-center rounded-xl bg-emerald-50 text-lg text-emerald-500 dark:bg-emerald-900/20 sm:size-10 sm:text-xl">
                                <CheckCircleOutlined />
                            </span>
                        </div>
                        <Skeleton active loading={wallet.loading} paragraph={{ rows: 1 }}>
                            <div className="text-2xl font-black text-slate-800 dark:text-slate-100 sm:text-3xl">
                                {moneyText(Number(wallet.data?.total_paid ?? 0))}
                            </div>
                            <div className="mt-1 text-[10px] font-bold text-slate-400 sm:mt-2">
                                Saffi đã thanh toán cho bạn
                            </div>
                        </Skeleton>
                    </Card>
                </div>

                <Card
                    bordered={false}
                    loading={bank.loading}
                    style={{ marginBottom: 24 }}
                    className="rounded-2xl bg-white shadow-sm dark:bg-slate-900"
                >
                    {bank.error ? (
                        <Alert type="error" showIcon title={bank.error} />
                    ) : hasBankAccount ? (
                        <>
                            <div className="mb-4 flex items-center gap-3 border-b border-slate-100 pb-4 dark:border-slate-800">
                                <span className="flex size-10 items-center justify-center rounded-full border border-slate-200 bg-slate-50 text-slate-500 dark:border-slate-700 dark:bg-slate-800">
                                    <BankOutlined className="text-lg" />
                                </span>
                                <h2 className="m-0 text-sm font-bold text-slate-800 dark:text-slate-200">
                                    Tài khoản đối soát
                                </h2>
                            </div>
                            <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                                <div>
                                    <span className="mb-1 block text-[10px] font-bold uppercase text-slate-400">
                                        Ngân hàng
                                    </span>
                                    <span className="text-sm font-bold text-slate-800 dark:text-slate-200">
                                        {bank.data?.bank_name}
                                    </span>
                                </div>
                                <div>
                                    <span className="mb-1 block text-[10px] font-bold uppercase text-slate-400">
                                        Số tài khoản
                                    </span>
                                    <span className="text-sm font-bold text-slate-800 dark:text-slate-200">
                                        {maskedNumber}
                                    </span>
                                </div>
                                <div>
                                    <span className="mb-1 block text-[10px] font-bold uppercase text-slate-400">
                                        Chủ tài khoản
                                    </span>
                                    <span className="text-sm font-bold uppercase text-slate-800 dark:text-slate-200">
                                        {maskedName}
                                    </span>
                                </div>
                            </div>
                        </>
                    ) : (
                        <div className="flex flex-col items-center justify-between gap-4 sm:flex-row">
                            <div className="flex items-center gap-4">
                                <span className="flex size-10 shrink-0 items-center justify-center rounded-full bg-amber-50 text-xl text-amber-500 dark:bg-amber-900/20">
                                    <WarningOutlined />
                                </span>
                                <div>
                                    <h3 className="m-0 text-sm font-bold text-slate-800 dark:text-slate-200">
                                        Chưa có tài khoản đối soát
                                    </h3>
                                    <p className="mt-1 text-xs text-slate-500">
                                        Vui lòng cài đặt trong phần chỉnh sửa thông tin cá nhân.
                                    </p>
                                </div>
                            </div>
                            <Link href="/ho-so">
                                <Button type="primary" className="font-bold">
                                    Cài đặt ngay
                                </Button>
                            </Link>
                        </div>
                    )}
                </Card>

                <Row gutter={[24, 24]}>
                    <Col xs={24} lg={14}>
                        <Card
                            bordered={false}
                            title="Yêu Cầu Rút Tiền"
                            className="min-w-0 rounded-2xl bg-white shadow-sm dark:bg-slate-900"
                        >
                            {hasBankAccount ? (
                                <div className="mb-6 flex flex-col justify-between gap-3 rounded-xl border border-slate-100 bg-slate-50 p-4 text-xs dark:border-slate-700 dark:bg-slate-800 sm:flex-row sm:items-center">
                                    <div className="flex items-center gap-3">
                                        <span className="flex size-8 items-center justify-center rounded-lg bg-orange-100 text-[#ee4d2d]">
                                            <BankOutlined />
                                        </span>
                                        <div>
                                            <span className="block text-[10px] font-bold uppercase text-slate-400">
                                                Rút về tài khoản
                                            </span>
                                            <span className="font-bold text-slate-800 dark:text-slate-200">
                                                {bank.data?.bank_name} • {maskedNumber}
                                            </span>
                                        </div>
                                    </div>
                                    <span className="text-[11px] font-bold uppercase text-slate-500">{maskedName}</span>
                                </div>
                            ) : (
                                <Alert
                                    type="warning"
                                    showIcon
                                    title="Vui lòng cài đặt trong phần chỉnh sửa thông tin cá nhân trước khi rút tiền."
                                    className="mb-6 rounded-xl"
                                />
                            )}

                            <Form layout="vertical" onFinish={() => void withdraw()}>
                                <div className="mb-2 flex items-center justify-between">
                                    <span className="text-[11px] font-bold uppercase text-slate-500">Số tiền rút</span>
                                    <Button
                                        type="link"
                                        disabled={wallet.loading || submitting || !availableBalance || !hasBankAccount}
                                        onClick={withdrawAll}
                                        className="!h-auto !p-0 !text-[10px] !font-bold !text-[#ee4d2d]"
                                    >
                                        RÚT TOÀN BỘ SỐ DƯ
                                    </Button>
                                </div>
                                <Form.Item
                                    validateStatus={amountError ? 'error' : ''}
                                    help={amountError || '* Hạn mức rút tối thiểu: 10.000đ • Miễn phí chuyển khoản'}
                                >
                                    <Input
                                        value={amountText}
                                        onChange={(event) => {
                                            const digits = event.target.value.replace(/\D/g, '');
                                            setAmountText(digits ? numberFormat.format(Number(digits)) : '');
                                        }}
                                        disabled={wallet.loading || bank.loading || submitting || !hasBankAccount}
                                        inputMode="numeric"
                                        placeholder="Nhập số tiền..."
                                        size="large"
                                        suffix={<span className="text-xs font-bold text-slate-400">ĐỒNG</span>}
                                        className="text-lg font-bold"
                                    />
                                </Form.Item>
                                {errorMsg && (
                                    <Alert
                                        type="error"
                                        showIcon
                                        title={errorMsg}
                                        style={{ marginBottom: 16 }}
                                        className="rounded-xl"
                                    />
                                )}
                                {successMsg && (
                                    <Alert
                                        type="success"
                                        showIcon
                                        title={successMsg}
                                        style={{ marginBottom: 16 }}
                                        className="rounded-xl"
                                    />
                                )}
                                <Button
                                    type="primary"
                                    htmlType="submit"
                                    size="large"
                                    block
                                    loading={submitting}
                                    disabled={!hasBankAccount || amount < 10000 || amount > availableBalance}
                                    className="font-bold shadow-md shadow-orange-500/20"
                                >
                                    Xác Nhận Rút Tiền
                                </Button>
                            </Form>
                        </Card>
                    </Col>

                    <Col xs={24} lg={10}>
                        <Card
                            bordered={false}
                            title="Lịch Sử Biến Động Ví"
                            className="min-w-0 rounded-2xl bg-white shadow-sm dark:bg-slate-900"
                        >
                            {historyError && (
                                <Alert type="error" showIcon title={historyError} className="mb-3 rounded-xl" />
                            )}
                            {historyLoading && historyPage === 1 ? (
                                <Skeleton active paragraph={{ rows: 4 }} />
                            ) : historyRows.length === 0 ? (
                                <div className="py-8 text-center text-xs font-medium text-slate-400">
                                    Chưa có thông tin biến động ví.
                                </div>
                            ) : (
                                <div
                                    style={
                                        desktop
                                            ? { height: 440, overflowY: 'auto' }
                                            : { maxHeight: 440, overflowY: 'auto' }
                                    }
                                    className="flex flex-col gap-3 pr-1"
                                >
                                    {historyRows.map((item) => {
                                        const state = transactionStatus(item.status);
                                        return (
                                            <div
                                                key={item.id}
                                                className="flex items-center justify-between gap-2 rounded-xl border border-slate-100 bg-slate-50 p-3.5 dark:border-slate-800 dark:bg-slate-800/50 sm:p-4"
                                            >
                                                <div className="flex min-w-0 items-center gap-3">
                                                    <span
                                                        className={
                                                            'flex size-9 shrink-0 items-center justify-center rounded-xl font-bold ' +
                                                            transactionTone(item.type)
                                                        }
                                                    >
                                                        {transactionIcon(item.type)}
                                                    </span>
                                                    <div className="min-w-0">
                                                        <div className="truncate text-xs font-bold text-slate-800 dark:text-slate-200">
                                                            {transactionName(item.type)}
                                                        </div>
                                                        <div
                                                            className="mt-0.5 truncate text-[11px] text-slate-400"
                                                            title={item.description || item.reference_id}
                                                        >
                                                            {item.description || item.reference_id || '#' + item.id}
                                                        </div>
                                                        <div className="mt-0.5 text-[10px] text-slate-400">
                                                            {dateText(item.created_at)}
                                                        </div>
                                                    </div>
                                                </div>
                                                <div className="flex shrink-0 flex-col items-end">
                                                    <span
                                                        className={
                                                            'mb-1 text-xs font-black sm:text-sm ' +
                                                            (item.amount > 0
                                                                ? 'text-emerald-600 dark:text-emerald-400'
                                                                : 'text-slate-800 dark:text-slate-100')
                                                        }
                                                    >
                                                        {item.amount > 0 ? '+' : '-'}
                                                        {moneyText(Math.abs(item.amount))}
                                                    </span>
                                                    <div className="flex items-center gap-1.5">
                                                        {!['completed', 'success', 'pending'].includes(item.status) && (
                                                            <Button
                                                                type="text"
                                                                size="small"
                                                                onClick={() => showRejectReason(item.reject_reason)}
                                                                className="!h-auto !p-0 !text-[10px] !text-blue-500"
                                                            >
                                                                Lý do
                                                            </Button>
                                                        )}
                                                        <Tag color={state.color} className="m-0">
                                                            {state.label}
                                                        </Tag>
                                                    </div>
                                                </div>
                                            </div>
                                        );
                                    })}
                                    {historyPage < totalPages && (
                                        <div className="mt-2 flex shrink-0 justify-center border-t border-slate-100 pt-2 dark:border-slate-800">
                                            <Button
                                                type="text"
                                                block
                                                disabled={loadMoreLoading}
                                                onClick={() => setHistoryPage((current) => current + 1)}
                                                style={{ color: '#ea580c', backgroundColor: '#f8fafc' }}
                                                className="!flex !h-10 !items-center !justify-center !gap-2 rounded-xl !border !border-transparent !bg-slate-50 !font-bold !text-orange-600 shadow-sm transition-all hover:!border-orange-200 hover:!bg-slate-100 dark:!bg-slate-800 dark:!text-orange-500 dark:hover:!border-orange-900/30 dark:hover:!bg-slate-700/80"
                                            >
                                                {loadMoreLoading ? (
                                                    <LoadingOutlined className="animate-spin text-sm" />
                                                ) : (
                                                    <DownOutlined className="text-xs" />
                                                )}
                                                <span>{loadMoreLoading ? 'Đang tải thêm dữ liệu...' : 'Xem thêm'}</span>
                                            </Button>
                                        </div>
                                    )}
                                </div>
                            )}
                        </Card>
                    </Col>
                </Row>
            </div>
        </PublicLayout>
    );
}
