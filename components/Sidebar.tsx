'use client';

import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useAuth } from '@/contexts/AuthContext';
import type { UserRole } from '@/lib/types';

const ROLE_LABELS: Record<UserRole, string> = {
  miembro: 'Miembro',
  lider: 'Líder',
  segundo_pastor: '2do Pastor',
  pastor: 'Pastor',
  superadmin: '⭐ Admin',
};

const ROLE_BADGE: Record<UserRole, string> = {
  miembro: 'badge-miembro',
  lider: 'badge-lider',
  segundo_pastor: 'badge-segundo_pastor',
  pastor: 'badge-pastor',
  superadmin: 'badge-superadmin',
};

interface NavItem {
  href: string;
  label: string;
  icon: string;
  minRole?: UserRole;
}

const ROLE_RANK: Record<UserRole, number> = {
  miembro: 0, lider: 1, segundo_pastor: 2, pastor: 3, superadmin: 4,
};

function hasAccess(userRole: UserRole, minRole?: UserRole) {
  if (!minRole) return true;
  return ROLE_RANK[userRole] >= ROLE_RANK[minRole];
}

const NAV: NavItem[] = [
  { href: '/dashboard', label: 'Dashboard', icon: '🏠' },
  { href: '/dashboard/almas', label: 'Seguimiento de Almas', icon: '✝', minRole: 'miembro' },
  { href: '/dashboard/tareas', label: 'Tareas', icon: '✅', minRole: 'miembro' },
  { href: '/dashboard/departamentos', label: 'Departamentos', icon: '🏛', minRole: 'lider' },
  { href: '/dashboard/usuarios', label: 'Usuarios', icon: '👥', minRole: 'superadmin' },
];

export default function Sidebar({ mobile, onClose }: { mobile?: boolean; onClose?: () => void }) {
  const pathname = usePathname();
  const router = useRouter();
  const { user, signOut } = useAuth();

  const handleSignOut = async () => {
    await signOut();
    router.push('/');
  };

  const visible = NAV.filter((i) => hasAccess(user?.role ?? 'miembro', i.minRole));

  return (
    <aside
      className="flex flex-col h-full"
      style={{ background: '#0a0a0a', color: '#fff', width: mobile ? '100%' : 240, minWidth: mobile ? undefined : 240 }}
    >
      {/* Logo */}
      <div className="px-6 py-5 border-b" style={{ borderColor: 'rgba(212,175,55,.2)' }}>
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-full flex items-center justify-center text-lg"
               style={{ background: 'linear-gradient(135deg,#b8860b,#d4af37)' }}>
            ✝
          </div>
          <div>
            <p className="font-bold text-sm" style={{ color: '#d4af37' }}>ILS Plataforma</p>
            <p className="text-xs" style={{ color: '#666' }}>Iglesia Luz y Salvación</p>
          </div>
        </div>
      </div>

      {/* Nav */}
      <nav className="flex-1 px-3 py-4 space-y-1">
        {visible.map((item) => {
          const active = pathname === item.href || (item.href !== '/dashboard' && pathname.startsWith(item.href));
          return (
            <Link
              key={item.href}
              href={item.href}
              onClick={onClose}
              className="flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm transition-all"
              style={{
                background: active ? 'rgba(212,175,55,.15)' : 'transparent',
                color: active ? '#d4af37' : '#aaa',
                fontWeight: active ? 600 : 400,
                borderLeft: active ? '3px solid #d4af37' : '3px solid transparent',
              }}
            >
              <span>{item.icon}</span>
              {item.label}
            </Link>
          );
        })}
      </nav>

      {/* User */}
      <div className="px-4 py-4 border-t" style={{ borderColor: 'rgba(212,175,55,.2)' }}>
        <div className="mb-3">
          <p className="text-sm font-medium" style={{ color: '#eee' }}>{user?.displayName}</p>
          <p className="text-xs mb-1" style={{ color: '#666' }}>{user?.email}</p>
          <span className={`text-xs px-2 py-0.5 rounded-full font-medium ${ROLE_BADGE[user?.role ?? 'miembro']}`}>
            {ROLE_LABELS[user?.role ?? 'miembro']}
          </span>
        </div>
        <button
          onClick={handleSignOut}
          className="w-full text-xs py-2 rounded-lg transition-all"
          style={{ background: 'rgba(255,255,255,.06)', color: '#aaa' }}
        >
          Cerrar sesión
        </button>
      </div>
    </aside>
  );
}
