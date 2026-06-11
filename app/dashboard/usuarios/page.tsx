'use client';

import { useEffect, useState } from 'react';
import { collection, onSnapshot, updateDoc, doc, query, orderBy, getDocs } from 'firebase/firestore';
import { db } from '@/lib/firebase';
import { useAuth } from '@/contexts/AuthContext';
import type { ILSUser, UserRole, Department } from '@/lib/types';

const ROLES: { value: UserRole; label: string }[] = [
  { value: 'miembro',        label: 'Miembro' },
  { value: 'lider',          label: 'Líder de Departamento' },
  { value: 'segundo_pastor', label: '2do Pastor' },
  { value: 'pastor',         label: 'Pastor' },
  { value: 'superadmin',     label: '⭐ Super Admin' },
];

const ROLE_BADGE: Record<UserRole, string> = {
  miembro:        'badge-miembro',
  lider:          'badge-lider',
  segundo_pastor: 'badge-segundo_pastor',
  pastor:         'badge-pastor',
  superadmin:     'badge-superadmin',
};

export default function UsuariosPage() {
  const { user } = useAuth();
  const [users, setUsers] = useState<ILSUser[]>([]);
  const [departments, setDepartments] = useState<Department[]>([]);
  const [editing, setEditing] = useState<ILSUser | null>(null);
  const [editRole, setEditRole] = useState<UserRole>('miembro');
  const [editDept, setEditDept] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (user?.role !== 'superadmin') return;
    const q = query(collection(db, 'users'), orderBy('displayName'));
    const unsub = onSnapshot(q, snap => setUsers(snap.docs.map(d => d.data() as ILSUser)));
    getDocs(collection(db, 'departments')).then(snap =>
      setDepartments(snap.docs.map(d => ({ id: d.id, ...d.data() } as Department)))
    );
    return unsub;
  }, []);

  const handleSave = async () => {
    if (!editing) return;
    setSaving(true);
    const dept = departments.find(d => d.id === editDept);
    await updateDoc(doc(db, 'users', editing.uid), {
      role: editRole,
      departmentId: editDept || null,
      departmentName: dept?.name || null,
    });
    setSaving(false);
    setEditing(null);
  };

  if (user?.role !== 'superadmin') {
    return (
      <div className="card p-8 text-center">
        <p className="text-3xl mb-2">🔒</p>
        <p style={{ color: '#888' }}>Solo accesible para Super Admin</p>
      </div>
    );
  }

  return (
    <div className="animate-fadeIn">
      <div className="mb-6">
        <h1 className="text-2xl font-bold" style={{ fontFamily: 'Georgia', color: '#1a1a2e' }}>Usuarios</h1>
        <p className="text-sm" style={{ color: '#888' }}>{users.length} usuarios registrados</p>
      </div>

      <div className="card overflow-hidden">
        {users.length === 0 ? (
          <div className="py-16 text-center" style={{ color: '#bbb' }}>
            <p className="text-3xl mb-2">👥</p>
            <p className="text-sm">Sin usuarios aún</p>
          </div>
        ) : (
          <div className="divide-y" style={{ borderColor: '#f0ece4' }}>
            {users.map(u => (
              <div key={u.uid} className="px-6 py-4 flex flex-col sm:flex-row sm:items-center gap-3">
                <div className="flex-1">
                  <p className="font-medium text-sm" style={{ color: '#1a1a2e' }}>{u.displayName}</p>
                  <p className="text-xs" style={{ color: '#888' }}>{u.email}</p>
                  <div className="flex items-center gap-2 mt-1">
                    <span className={`text-xs px-2 py-0.5 rounded-full font-medium ${ROLE_BADGE[u.role]}`}>
                      {ROLES.find(r => r.value === u.role)?.label ?? u.role}
                    </span>
                    {u.departmentName && (
                      <span className="text-xs" style={{ color: '#aaa' }}>· {u.departmentName}</span>
                    )}
                  </div>
                </div>
                {u.uid !== user?.uid && (
                  <button
                    onClick={() => { setEditing(u); setEditRole(u.role); setEditDept(u.departmentId ?? ''); }}
                    className="text-xs px-3 py-1.5 rounded-lg"
                    style={{ border: '1px solid #ddd', color: '#666' }}
                  >
                    Editar rol
                  </button>
                )}
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Edit modal */}
      {editing && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4" style={{ background: 'rgba(0,0,0,.5)' }}>
          <div className="card w-full max-w-md p-6 animate-fadeIn">
            <div className="flex items-center justify-between mb-5">
              <h2 className="font-bold text-lg" style={{ color: '#1a1a2e' }}>Editar usuario</h2>
              <button onClick={() => setEditing(null)} style={{ color: '#aaa', fontSize: 20 }}>✕</button>
            </div>
            <p className="text-sm mb-4" style={{ color: '#555' }}>{editing.displayName} · {editing.email}</p>
            <div className="space-y-4">
              <div>
                <label className="text-xs font-medium mb-1 block" style={{ color: '#555' }}>Rol</label>
                <select value={editRole} onChange={e => setEditRole(e.target.value as UserRole)}
                        className="w-full px-3 py-2.5 rounded-lg text-sm outline-none" style={{ border: '1px solid #ddd' }}>
                  {ROLES.map(r => <option key={r.value} value={r.value}>{r.label}</option>)}
                </select>
              </div>
              <div>
                <label className="text-xs font-medium mb-1 block" style={{ color: '#555' }}>Departamento</label>
                <select value={editDept} onChange={e => setEditDept(e.target.value)}
                        className="w-full px-3 py-2.5 rounded-lg text-sm outline-none" style={{ border: '1px solid #ddd' }}>
                  <option value="">Sin departamento</option>
                  {departments.map(d => <option key={d.id} value={d.id}>{d.name}</option>)}
                </select>
              </div>
              <div className="flex gap-3 pt-2">
                <button onClick={handleSave} disabled={saving}
                        className="flex-1 py-2.5 rounded-lg text-sm font-semibold"
                        style={{ background: 'linear-gradient(135deg,#b8860b,#d4af37)', color: '#0a0a0a', opacity: saving ? .6 : 1 }}>
                  {saving ? 'Guardando...' : 'Guardar'}
                </button>
                <button onClick={() => setEditing(null)}
                        className="px-5 py-2.5 rounded-lg text-sm" style={{ border: '1px solid #ddd', color: '#666' }}>
                  Cancelar
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
