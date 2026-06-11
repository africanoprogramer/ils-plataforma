'use client';

import { useEffect, useState } from 'react';
import { collection, addDoc, onSnapshot, query, orderBy } from 'firebase/firestore';
import { db } from '@/lib/firebase';
import { useAuth } from '@/contexts/AuthContext';
import type { Department } from '@/lib/types';

const COLORS = ['#d4af37','#3b82f6','#10b981','#8b5cf6','#ef4444','#f59e0b','#ec4899','#14b8a6'];

export default function DepartamentosPage() {
  const { user } = useAuth();
  const [departments, setDepartments] = useState<Department[]>([]);
  const [showForm, setShowForm] = useState(false);
  const [form, setForm] = useState({ name: '', description: '', color: COLORS[0] });
  const [loading, setLoading] = useState(false);

  const canManage = ['pastor', 'superadmin'].includes(user?.role ?? '');

  useEffect(() => {
    const q = query(collection(db, 'departments'), orderBy('name'));
    return onSnapshot(q, snap => setDepartments(snap.docs.map(d => ({ id: d.id, ...d.data() } as Department))));
  }, []);

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    try {
      await addDoc(collection(db, 'departments'), {
        name: form.name.trim(),
        description: form.description.trim(),
        color: form.color,
      });
      setForm({ name: '', description: '', color: COLORS[0] });
      setShowForm(false);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="animate-fadeIn">
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-2xl font-bold" style={{ fontFamily: 'Georgia', color: '#1a1a2e' }}>Departamentos</h1>
          <p className="text-sm" style={{ color: '#888' }}>{departments.length} departamentos activos</p>
        </div>
        {canManage && (
          <button onClick={() => setShowForm(true)}
                  className="px-5 py-2.5 rounded-lg text-sm font-semibold"
                  style={{ background: 'linear-gradient(135deg,#b8860b,#d4af37)', color: '#0a0a0a' }}>
            + Añadir
          </button>
        )}
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
        {departments.map(d => (
          <div key={d.id} className="card p-5">
            <div className="flex items-center gap-3 mb-2">
              <div className="w-10 h-10 rounded-xl flex items-center justify-center text-white font-bold"
                   style={{ background: d.color }}>
                {d.name.charAt(0).toUpperCase()}
              </div>
              <h3 className="font-semibold" style={{ color: '#1a1a2e' }}>{d.name}</h3>
            </div>
            {d.description && <p className="text-sm" style={{ color: '#888' }}>{d.description}</p>}
          </div>
        ))}
        {departments.length === 0 && (
          <div className="col-span-full card py-16 text-center" style={{ color: '#bbb' }}>
            <p className="text-3xl mb-2">🏛</p>
            <p className="text-sm">Sin departamentos aún</p>
          </div>
        )}
      </div>

      {showForm && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4" style={{ background: 'rgba(0,0,0,.5)' }}>
          <div className="card w-full max-w-md p-6 animate-fadeIn">
            <div className="flex items-center justify-between mb-5">
              <h2 className="font-bold text-lg" style={{ color: '#1a1a2e' }}>Nuevo departamento</h2>
              <button onClick={() => setShowForm(false)} style={{ color: '#aaa', fontSize: 20 }}>✕</button>
            </div>
            <form onSubmit={handleAdd} className="space-y-4">
              <div>
                <label className="text-xs font-medium mb-1 block" style={{ color: '#555' }}>Nombre *</label>
                <input value={form.name} onChange={e => setForm(f => ({ ...f, name: e.target.value }))} required
                       placeholder="Ej: Ministerio de Alabanza"
                       className="w-full px-3 py-2.5 rounded-lg text-sm outline-none" style={{ border: '1px solid #ddd' }} />
              </div>
              <div>
                <label className="text-xs font-medium mb-1 block" style={{ color: '#555' }}>Descripción</label>
                <textarea value={form.description} onChange={e => setForm(f => ({ ...f, description: e.target.value }))}
                          rows={2} className="w-full px-3 py-2.5 rounded-lg text-sm outline-none resize-none"
                          style={{ border: '1px solid #ddd' }} />
              </div>
              <div>
                <label className="text-xs font-medium mb-1 block" style={{ color: '#555' }}>Color</label>
                <div className="flex gap-2 flex-wrap">
                  {COLORS.map(c => (
                    <button key={c} type="button" onClick={() => setForm(f => ({ ...f, color: c }))}
                            className="w-8 h-8 rounded-full transition-all"
                            style={{ background: c, outline: form.color === c ? `3px solid ${c}` : 'none', outlineOffset: 2 }} />
                  ))}
                </div>
              </div>
              <div className="flex gap-3 pt-2">
                <button type="submit" disabled={loading}
                        className="flex-1 py-2.5 rounded-lg text-sm font-semibold"
                        style={{ background: 'linear-gradient(135deg,#b8860b,#d4af37)', color: '#0a0a0a', opacity: loading ? .6 : 1 }}>
                  {loading ? 'Creando...' : 'Crear'}
                </button>
                <button type="button" onClick={() => setShowForm(false)}
                        className="px-5 py-2.5 rounded-lg text-sm" style={{ border: '1px solid #ddd', color: '#666' }}>
                  Cancelar
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
