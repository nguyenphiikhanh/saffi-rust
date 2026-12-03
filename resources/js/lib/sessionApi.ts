export type PageData<T> = { data: T[]; total: number; per_page: number; current_page: number };

export async function sessionApi<T>(path: string, method = 'GET', body?: unknown, signal?: AbortSignal): Promise<T> {
    const csrf = document.cookie
        .split(';')
        .map((part) => part.trim())
        .find((part) => part.startsWith('XSRF-TOKEN='));
    const multipart = body instanceof FormData;
    const response = await fetch(`/app-data${path}`, {
        method,
        signal,
        headers: {
            Accept: 'application/json',
            ...(body !== undefined && !multipart ? { 'Content-Type': 'application/json' } : {}),
            ...(csrf && method !== 'GET'
                ? { 'X-XSRF-TOKEN': decodeURIComponent(csrf.slice('XSRF-TOKEN='.length)) }
                : {}),
        },
        body: body === undefined ? undefined : multipart ? body : JSON.stringify(body),
    });
    if (response.status === 401 || response.status === 419) throw new Error('Phiên đăng nhập đã hết hạn.');
    const result = await response.json();
    if (!response.ok || result.success === false) {
        const fields = Object.values(result.errors ?? {})
            .flat()
            .filter((value) => typeof value === 'string');
        throw new Error(fields.join(' ') || result.message || 'Không thể xử lý yêu cầu.');
    }
    return result.data as T;
}

export const vnd = new Intl.NumberFormat('vi-VN', { style: 'currency', currency: 'VND' });
export function dateText(value?: string | null) {
    if (!value) return '—';
    const date = new Date(value);
    return Number.isNaN(date.valueOf()) ? value : date.toLocaleString('vi-VN');
}

export function errorText(error: unknown) {
    return error instanceof Error ? error.message : 'Đã xảy ra lỗi. Vui lòng thử lại.';
}
