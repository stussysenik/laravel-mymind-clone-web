import AuthenticatedLayout from '@/Layouts/AuthenticatedLayout';
import { Head } from '@inertiajs/react';

interface Preferences {
    graph_renderer: string | null;
    graph_dimension: string | null;
}

interface Props {
    preferences: Preferences | null;
}

export default function Settings({ preferences }: Props) {
    return (
        <AuthenticatedLayout>
            <Head title="Settings" />
            <div className="px-4 sm:px-6 pt-4" style={{ maxWidth: 800, margin: '0 auto' }}>
                <h1 className="text-lg font-semibold mb-6">Settings</h1>
                <div className="space-y-6">
                    <section>
                        <h2 className="text-sm font-medium mb-2">Graph</h2>
                        <p className="text-xs" style={{ color: 'var(--foreground-muted)' }}>
                            Renderer: {preferences?.graph_renderer ?? 'three'} &middot;
                            Dimension: {preferences?.graph_dimension ?? '2d'}
                        </p>
                    </section>
                </div>
            </div>
        </AuthenticatedLayout>
    );
}
