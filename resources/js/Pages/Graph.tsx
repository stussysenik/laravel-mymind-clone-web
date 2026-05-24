import AuthenticatedLayout from '@/Layouts/AuthenticatedLayout';
import { Head } from '@inertiajs/react';

export default function Graph() {
    return (
        <AuthenticatedLayout>
            <Head title="Graph" />
            <div className="flex items-center justify-center h-[calc(100vh-56px)]" style={{ color: 'var(--foreground-muted)' }}>
                <p className="text-sm">Knowledge graph coming soon</p>
            </div>
        </AuthenticatedLayout>
    );
}
