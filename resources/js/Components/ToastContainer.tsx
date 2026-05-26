import { useGraphStore } from '@/lib/stores/graphStore'
import Toast from '@/Components/Toast'

export default function ToastContainer() {
  const toastQueue = useGraphStore((s) => s.toastQueue)
  const removeToast = useGraphStore((s) => s.removeToast)

  if (toastQueue.length === 0) return null

  return (
    <div className="fixed bottom-4 right-4 z-[100] flex flex-col gap-2">
      {toastQueue.map((t) => (
        <Toast key={t.id} toast={t} onDismiss={removeToast} />
      ))}
    </div>
  )
}
