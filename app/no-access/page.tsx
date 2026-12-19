'use client';

import { useRouter } from 'next/navigation';
import { useAuthStore } from '@/store/auth-store';

export default function NoAccessPage() {
  const router = useRouter();
  const clearSession = useAuthStore((s) => s.clearSession);
  return (
    <div className="min-h-screen flex items-center justify-center bg-cream px-4">
      <div className="card max-w-sm p-6 text-center">
        <h1 className="font-display text-xl font-bold">No screens assigned</h1>
        <p className="mt-2 text-sm text-muted">Your account has no role yet. Ask a manager to assign you one.</p>
        <button
          className="btn-outline mt-5 w-full"
          onClick={() => {
            clearSession();
            router.replace('/login');
          }}
        >
          Back to sign in
        </button>
      </div>
    </div>
  );
}
