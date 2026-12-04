import '../css/app.css';
import { createInertiaApp, router } from '@inertiajs/react';
import { useEffect, type ReactNode } from 'react';

function AppMount({ children }: { children: ReactNode }) {
    useEffect(() => {
        document.getElementById('app-loader')?.remove();
    }, []);

    return children;
}

void createInertiaApp({
    serverHead: true,
    withApp: (app) => <AppMount>{app}</AppMount>,
    progress: {
        color: '#F53003',
    },
}).catch((error: unknown) => {
    if (typeof document !== 'undefined') {
        document.getElementById('app-loader')?.setAttribute('data-failed', '');
        const label = document.getElementById('app-loader-label');
        if (label) label.textContent = 'Không thể tải ứng dụng. Vui lòng tải lại trang.';
    }
    console.error(error);
});

if (import.meta.env.DEV && typeof document !== 'undefined') {
    document.addEventListener('laravel:restarted', (event) => {
        event.preventDefault();
        router.reload();
    });
}
