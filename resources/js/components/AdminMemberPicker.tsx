import { LeftOutlined, RightOutlined } from '@ant-design/icons';
import { Alert, Avatar, Button, Empty, Input, Space, Spin, Tag } from 'antd';
import { useState } from 'react';
import type { PageData } from '../lib/sessionApi';
import useApi from '../lib/useApi';

export type Member = { id: number; name?: string; email: string; image?: string | null };

export default function MemberPicker({
    onSelect,
    existingIds = [],
    adding = false,
    disabled = false,
}: {
    onSelect: (user: Member) => void;
    existingIds?: number[];
    adding?: boolean;
    disabled?: boolean;
}) {
    const [page, setPage] = useState(1);
    const [search, setSearch] = useState('');
    const pageSize = 20;
    const params = new URLSearchParams({ page: String(page), limit: String(pageSize), search });
    const users = useApi<PageData<Member>>(`/user/list?${params}`);
    const totalPages = Math.ceil((users.data?.total ?? 0) / pageSize);

    return (
        <div className="space-y-4">
            <Input.Search
                placeholder={adding ? 'Tìm kiếm theo tên hoặc email...' : 'Tìm kiếm thành viên...'}
                aria-label="Tìm kiếm thành viên"
                enterButton="Tìm"
                onSearch={(value) => {
                    setSearch(value.trim());
                    setPage(1);
                }}
            />
            <div className="min-h-[150px] max-h-[min(400px,55dvh)] overflow-y-auto" aria-busy={users.loading}>
                {users.loading ? (
                    <div role="status" className="flex flex-col items-center gap-3 py-8">
                        <Spin />
                        <span className="text-xs font-semibold text-slate-400">Đang tải...</span>
                    </div>
                ) : users.error ? (
                    <Alert type="error" showIcon title={users.error} />
                ) : users.data?.data.length ? (
                    <div className="flex flex-col gap-1">
                        {users.data.data.map((user) => (
                            <button
                                key={user.id}
                                type="button"
                                disabled={disabled || existingIds.includes(user.id)}
                                onClick={() => onSelect(user)}
                                className="flex w-full cursor-pointer disabled:cursor-default items-center justify-between gap-3 rounded-xl border border-transparent p-3 text-left transition-colors hover:border-slate-200 hover:bg-slate-50 dark:hover:border-slate-700 dark:hover:bg-slate-800"
                            >
                                <div className="flex min-w-0 items-center gap-3">
                                    <Avatar
                                        size={40}
                                        src={user.image || undefined}
                                        className="shrink-0 border border-indigo-100 bg-indigo-50! font-bold text-indigo-600! uppercase dark:bg-indigo-950!"
                                    >
                                        {user.name?.charAt(0) || 'U'}
                                    </Avatar>
                                    <div className="flex min-w-0 flex-col">
                                        <span className="truncate text-sm font-bold text-slate-800 dark:text-slate-100">
                                            {user.name || 'Người dùng Saffi'}
                                        </span>
                                        <span className="mt-0.5 truncate text-[11px] font-medium text-slate-500">
                                            {user.email}
                                        </span>
                                    </div>
                                </div>
                                <Tag
                                    color={existingIds.includes(user.id) ? 'default' : adding ? 'red' : 'green'}
                                    className="m-0!"
                                >
                                    {existingIds.includes(user.id) ? 'ĐÃ CÓ' : adding ? 'THÊM' : 'CHỌN'}
                                </Tag>
                            </button>
                        ))}
                    </div>
                ) : (
                    <Empty description="Không tìm thấy người dùng" />
                )}
            </div>
            {totalPages > 1 && (
                <div className="flex items-center justify-between border-t border-slate-100 pt-4 dark:border-slate-800">
                    <span className="text-[11px] font-bold text-slate-400 uppercase">
                        Trang {page} / {totalPages}
                    </span>
                    <Space>
                        <Button
                            size="small"
                            icon={<LeftOutlined />}
                            aria-label="Trang trước"
                            disabled={page === 1}
                            onClick={() => setPage(page - 1)}
                        />
                        <Button
                            size="small"
                            icon={<RightOutlined />}
                            aria-label="Trang sau"
                            disabled={page >= totalPages}
                            onClick={() => setPage(page + 1)}
                        />
                    </Space>
                </div>
            )}
        </div>
    );
}
