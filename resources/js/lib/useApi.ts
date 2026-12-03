import { useCallback, useEffect, useState } from 'react';
import { errorText, sessionApi } from './sessionApi';

export default function useApi<T>(path: string | null) {
    const [state, setState] = useState<{ path: string; revision: number; data?: T; error?: string }>();
    const [revision, setRevision] = useState(0);
    const reload = useCallback(() => setRevision((previous) => previous + 1), []);
    useEffect(() => {
        if (!path) return;
        const abort = new AbortController();
        void sessionApi<T>(path, 'GET', undefined, abort.signal)
            .then((data) => {
                if (!abort.signal.aborted) setState({ path, revision, data });
            })
            .catch((error: unknown) => {
                if (!abort.signal.aborted) setState({ path, revision, error: errorText(error) });
            });
        return () => abort.abort();
    }, [path, revision]);
    const active = state?.path === path && state.revision === revision;
    return {
        data: active ? state.data : undefined,
        error: active ? state.error : undefined,
        loading: Boolean(path) && !active,
        reload,
    };
}
