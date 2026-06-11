'use client';

import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { useAuth } from '@/contexts/AuthContext';
import Sidebar from '@/components/Sidebar';

export default function DashboardLayout({ children }: { children: React.ReactNode }) {
  const { user, loading } = useAuth();
  const router = useRouter();
  const [mobileOpen, setMobileOpen] = useState(false);

  useEffect(() => {
    if (!loading && !user) router.replace('/');
  }, [user, loading, router]);

  if (loading || !user) {
    return (
      <div className="min-h-screen flex items-center justify-center" style={{ background: '#f8f7f4' }}>
        <div className="text-center">
          <div className="w-10 h-10 rounded-full border-4 mx-auto mb-2"
               style={{ borderColor: '#d4af37', borderTopColor: 'transparent', animation: 'spin 1s linear infinite' }} />
          <style>{`@keyframes spin{to{transform:rotate(360deg)}}`}</style>
          <p className="text-sm" style={{ color: '#888' }}>Cargando...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="flex min-h-screen" style={{ background: '#f8f7f4' }}>
      {/* Desktop sidebar */}
      <div className="hidden md:flex">
        <Sidebar />
      </div>

      {/* Mobile sidebar overlay */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 flex md:hidden">
          <div className="w-64">
            <Sidebar mobile onClose={() => setMobileOpen(false)} />
          </div>
          <div className="flex-1" style={{ background: 'rgba(0,0,0,.5)' }} onClick={() => setMobileOpen(false)} />
        </div>
      )}

      {/* Main */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Mobile topbar */}
        <header className="md:hidden flex items-center justify-between px-4 py-3 shadow-sm"
                style={{ background: '#0a0a0a', borderBottom: '1px solid rgba(212,175,55,.2)' }}>
          <span className="font-bold text-sm" style={{ color: '#d4af37' }}>ILS Plataforma</span>
          <button onClick={() => setMobileOpen(true)} className="text-xl" style={{ color: '#d4af37' }}>☰</button>
        </header>

        <main className="flex-1 p-4 md:p-8">
          {children}
        </main>
      </div>
    </div>
  );
}
