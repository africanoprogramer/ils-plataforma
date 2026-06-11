'use client';

import { useEffect, useState } from 'react';
import {
  collection, addDoc, updateDoc, doc, onSnapshot,
  query, where, orderBy, getDocs,
} from 'firebase/firestore';
import { db } from '@/lib/firebase';
import { useAuth } from '@/contexts/AuthContext';
import type { Tarea, TareaEstado, TareaPrioridad, Department, ILSUser } from '@/lib/types';

const PRIORIDAD_COLORS: Record<TareaPrioridad, [string, string]> = {
  baja:  ['#f0fdf4','#16a34a'],
  media: ['#fffbeb','#d97706'],
  alta:  ['#fef2f2','#dc2626'],
};

const ESTADO_COLORS: Record<TareaEstado, [string, string]> = {
  pendiente:   ['#f3f4f6','#6b7280'],
  en_progreso: ['#eff6ff','#2563eb'],
  completada:  ['#f0fdf4','#16a34a'],
};

function TareaCard({ tarea, onUpdate, canEdit }: {
  tarea: Tarea;
  onUpdate: (id: string, data: Partial<Tarea>) => void;
  canEdit: boolean;
}) {
  const [completing, setCompleting] = useState(false);
  const [descripcion, setDescripcion] = useState('');
  const [tiempo, setTiempo] = useState('');
  const [expanded, setExpanded] = useState(false);

  const [esBg, esColor] = ESTADO_COLORS[tarea.estado];
  const [pBg, pColor] = PRIORIDAD_COLORS[tarea.prioridad];
  const overdue = tarea.fechaLimite && new Date(tarea.fechaLimite) < new Date() && tarea.estado !== 'completada';

  const handleComplete = async () => {
    await onUpdate(tarea.id, {
      estado: 'completada',
      descripcionCompletado: descripcion,
      tiempoInvertido: tiempo ? parseInt(tiempo) : undefined,
    });
    setCompleting(false);
  };

  return (
    <div className="card p-4 transition-all" style={{ opacity: tarea.estado === 'completada' ? .7 : 1 }}>
      <div className="flex items-start gap-3">
        <div className="flex-1 min-w-0">
          <div className="flex flex-wrap items-center gap-2 mb-1">
            <span className="text-xs px-2 py-0.5 rounded-full font-medium" style={{ background: esBg, color: esColor }}>
              {tarea.estado.replace('_', ' ')}
            </span>
            <span className="text-xs px-2 py-0.5 rounded-full font-medium" style={{ background: pBg, color: pColor }}>
              {tarea.prioridad}
            </span>
            {overdue && (
              <span className="text-xs px-2 py-0.5 rounded-full font-medium" style={{ background: '#fef2f2', color: '#dc2626' }}>
                ⚠ Vencida
              </span>
            )}
          </div>
          <p className="font-semibold text-sm" style={{ color: '#1a1a2e', textDecoration: tarea.estado === 'completada' ? 'line-through' : 'none' }}>
            {tarea.titulo}
          </p>
          {tarea.descripcion && (
            <p className="text-xs mt-1 line-clamp-2" style={{ color: '#888' }}>{tarea.descripcion}</p>
          )}
          <div className="flex flex-wrap gap-3 mt-2 text-xs" style={{ color: '#aaa' }}>
            <span>🏛 {tarea.departmentName}</span>
            <span>👤 {tarea.asignadoANombre}</span>
            {tarea.fechaLimite && <span>📅 {new Date(tarea.fechaLimite).toLocaleDateString('es-ES')}</span>}
            {tarea.tiempoInvertido && <span>⏱ {tarea.tiempoInvertido} min</span>}
          </div>
          {tarea.descripcionCompletado && (
            <div className="mt-2 text-xs px-3 py-2 rounded-lg" style={{ background: '#f0fdf4', color: '#15803d' }}>
              ✓ {tarea.descripcionCompletado}
            </div>
          )}
        </div>

        {canEdit && tarea.estado !== 'completada' && (
          <div className="flex flex-col gap-1">
            {tarea.estado === 'pendiente' && (
              <button
                onClick={() => onUpdate(tarea.id, { estado: 'en_progreso' })}
                className="text-xs px-2 py-1 rounded transition-all"
                style={{ background: '#eff6ff', color: '#2563eb' }}
              >
                Iniciar
              </button>
            )}
            <button
              onClick={() => setCompleting(!completing)}
              className="text-xs px-2 py-1 rounded transition-all"
              style={{ background: '#f0fdf4', color: '#16a34a' }}
            >
              Completar
            </button>
          </div>
        )}
      </div>

      {completing && (
        <div className="mt-3 pt-3 border-t" style={{ borderColor: '#f0ece4' }}>
          <textarea
            value={descripcion}
            onChange={e => setDescripcion(e.target.value)}
            placeholder="¿Qué hiciste? (opcional)"
            rows={2}
            className="w-full px-3 py-2 rounded-lg text-sm outline-none resize-none mb-2"
            style={{ border: '1px solid #ddd', background: '#fafafa' }}
          />
          <div className="flex gap-2">
            <input
              type="number"
              value={tiempo}
              onChange={e => setTiempo(e.target.value)}
              placeholder="Minutos invertidos"
              className="flex-1 px-3 py-2 rounded-lg text-sm outline-none"
              style={{ border: '1px solid #ddd', background: '#fafafa' }}
              min={1}
            />
            <button
              onClick={handleComplete}
              className="px-4 py-2 rounded-lg text-sm font-semibold"
              style={{ background: 'linear-gradient(135deg,#b8860b,#d4af37)', color: '#0a0a0a' }}
            >
              ✓ Marcar
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

const EMPTY_FORM = {
  titulo: '', descripcion: '', departmentId: '', asignadoA: '',
  fechaLimite: '', prioridad: 'media' as TareaPrioridad,
};

export default function TareasPage() {
  const { user } = useAuth();
  const [tareas, setTareas] = useState<Tarea[]>([]);
  const [departments, setDepartments] = useState<Department[]>([]);
  const [members, setMembers] = useState<ILSUser[]>([]);
  const [filterEstado, setFilterEstado] = useState<TareaEstado | 'todos'>('todos');
  const [filterDept, setFilterDept] = useState('todos');
  const [showForm, setShowForm] = useState(false);
  const [form, setForm] = useState(EMPTY_FORM);
  const [loading, setLoading] = useState(false);

  const isLider = ['lider', 'segundo_pastor', 'pastor', 'superadmin'].includes(user?.role ?? '');
  const canSeeAll = ['segundo_pastor', 'pastor', 'superadmin'].includes(user?.role ?? '');
  const canCreate = isLider;

  useEffect(() => {
    if (!user) return;
    let q;
    if (canSeeAll) {
      q = query(collection(db, 'tareas'), orderBy('fechaCreacion', 'desc'));
    } else if (isLider) {
      q = query(collection(db, 'tareas'), where('departmentId', '==', user.departmentId ?? ''), orderBy('fechaCreacion', 'desc'));
    } else {
      q = query(collection(db, 'tareas'), where('asignadoA', '==', user.uid), orderBy('fechaCreacion', 'desc'));
    }
    return onSnapshot(q, snap => setTareas(snap.docs.map(d => ({ id: d.id, ...d.data() } as Tarea))));
  }, [user]);

  useEffect(() => {
    getDocs(collection(db, 'departments')).then(snap => {
      setDepartments(snap.docs.map(d => ({ id: d.id, ...d.data() } as Department)));
    });
    getDocs(collection(db, 'users')).then(snap => {
      setMembers(snap.docs.map(d => d.data() as ILSUser));
    });
  }, []);

  const deptMembers = members.filter(m =>
    !form.departmentId || m.departmentId === form.departmentId
  );

  const handleUpdate = async (id: string, data: Partial<Tarea>) => {
    await updateDoc(doc(db, 'tareas', id), data);
  };

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) return;
    setLoading(true);
    try {
      const dept = departments.find(d => d.id === form.departmentId);
      const member = members.find(m => m.uid === form.asignadoA);
      await addDoc(collection(db, 'tareas'), {
        titulo: form.titulo.trim(),
        descripcion: form.descripcion.trim(),
        departmentId: form.departmentId,
        departmentName: dept?.name ?? '',
        asignadoA: form.asignadoA,
        asignadoANombre: member?.displayName ?? '',
        creadoPor: user.uid,
        creadoPorNombre: user.displayName,
        fechaCreacion: new Date().toISOString(),
        fechaLimite: form.fechaLimite || null,
        prioridad: form.prioridad,
        estado: 'pendiente',
      });
      setForm(EMPTY_FORM);
      setShowForm(false);
    } finally {
      setLoading(false);
    }
  };

  const filtered = tareas.filter(t => {
    const matchEstado = filterEstado === 'todos' || t.estado === filterEstado;
    const matchDept = filterDept === 'todos' || t.departmentId === filterDept;
    return matchEstado && matchDept;
  });

  const pendientes = filtered.filter(t => t.estado !== 'completada');
  const completadas = filtered.filter(t => t.estado === 'completada');

  const canEditTarea = (t: Tarea) => {
    if (canSeeAll) return true;
    if (isLider && t.departmentId === user?.departmentId) return true;
    return t.asignadoA === user?.uid;
  };

  return (
    <div className="animate-fadeIn">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-6">
        <div>
          <h1 className="text-2xl font-bold" style={{ fontFamily: 'Georgia', color: '#1a1a2e' }}>Tareas</h1>
          <p className="text-sm" style={{ color: '#888' }}>
            {pendientes.length} pendientes · {completadas.length} completadas
          </p>
        </div>
        {canCreate && (
          <button
            onClick={() => setShowForm(true)}
            className="px-5 py-2.5 rounded-lg text-sm font-semibold self-start"
            style={{ background: 'linear-gradient(135deg,#b8860b,#d4af37)', color: '#0a0a0a' }}
          >
            + Nueva tarea
          </button>
        )}
      </div>

      {/* Filters */}
      <div className="flex flex-col sm:flex-row gap-3 mb-6">
        {['todos', 'pendiente', 'en_progreso', 'completada'].map(v => (
          <button key={v}
                  onClick={() => setFilterEstado(v as TareaEstado | 'todos')}
                  className="px-4 py-2 rounded-lg text-sm transition-all"
                  style={{
                    background: filterEstado === v ? '#d4af37' : '#fff',
                    color: filterEstado === v ? '#0a0a0a' : '#666',
                    border: '1px solid #ddd',
                    fontWeight: filterEstado === v ? 600 : 400,
                  }}>
            {v === 'todos' ? 'Todas' : v.replace('_', ' ')}
          </button>
        ))}
        {canSeeAll && departments.length > 0 && (
          <select
            value={filterDept}
            onChange={e => setFilterDept(e.target.value)}
            className="px-3 py-2 rounded-lg text-sm outline-none"
            style={{ border: '1px solid #ddd', background: '#fff', marginLeft: 'auto' }}
          >
            <option value="todos">Todos los departamentos</option>
            {departments.map(d => <option key={d.id} value={d.id}>{d.name}</option>)}
          </select>
        )}
      </div>

      {/* Task list */}
      <div className="space-y-3">
        {filtered.length === 0 ? (
          <div className="card py-16 text-center" style={{ color: '#bbb' }}>
            <p className="text-3xl mb-2">✅</p>
            <p className="text-sm">No hay tareas aquí</p>
          </div>
        ) : (
          filtered.map(t => (
            <TareaCard key={t.id} tarea={t} onUpdate={handleUpdate} canEdit={canEditTarea(t)} />
          ))
        )}
      </div>

      {/* Add modal */}
      {showForm && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4" style={{ background: 'rgba(0,0,0,.5)' }}>
          <div className="card w-full max-w-lg p-6 animate-fadeIn max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between mb-5">
              <h2 className="font-bold text-lg" style={{ color: '#1a1a2e' }}>Nueva tarea</h2>
              <button onClick={() => setShowForm(false)} style={{ color: '#aaa', fontSize: 20 }}>✕</button>
            </div>
            <form onSubmit={handleAdd} className="space-y-4">
              <div>
                <label className="text-xs font-medium mb-1 block" style={{ color: '#555' }}>Título *</label>
                <input value={form.titulo} onChange={e => setForm(f => ({ ...f, titulo: e.target.value }))} required
                       className="w-full px-3 py-2.5 rounded-lg text-sm outline-none" style={{ border: '1px solid #ddd' }} />
              </div>
              <div>
                <label className="text-xs font-medium mb-1 block" style={{ color: '#555' }}>Descripción</label>
                <textarea value={form.descripcion} onChange={e => setForm(f => ({ ...f, descripcion: e.target.value }))}
                          rows={3} className="w-full px-3 py-2.5 rounded-lg text-sm outline-none resize-none"
                          style={{ border: '1px solid #ddd' }} />
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="text-xs font-medium mb-1 block" style={{ color: '#555' }}>Departamento *</label>
                  <select value={form.departmentId} onChange={e => setForm(f => ({ ...f, departmentId: e.target.value, asignadoA: '' }))}
                          required className="w-full px-3 py-2.5 rounded-lg text-sm outline-none" style={{ border: '1px solid #ddd' }}>
                    <option value="">Seleccionar</option>
                    {departments.map(d => <option key={d.id} value={d.id}>{d.name}</option>)}
                  </select>
                </div>
                <div>
                  <label className="text-xs font-medium mb-1 block" style={{ color: '#555' }}>Asignar a *</label>
                  <select value={form.asignadoA} onChange={e => setForm(f => ({ ...f, asignadoA: e.target.value }))}
                          required className="w-full px-3 py-2.5 rounded-lg text-sm outline-none" style={{ border: '1px solid #ddd' }}>
                    <option value="">Seleccionar</option>
                    {(deptMembers.length > 0 ? deptMembers : members).map(m => (
                      <option key={m.uid} value={m.uid}>{m.displayName}</option>
                    ))}
                  </select>
                </div>
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="text-xs font-medium mb-1 block" style={{ color: '#555' }}>Prioridad</label>
                  <select value={form.prioridad} onChange={e => setForm(f => ({ ...f, prioridad: e.target.value as TareaPrioridad }))}
                          className="w-full px-3 py-2.5 rounded-lg text-sm outline-none" style={{ border: '1px solid #ddd' }}>
                    <option value="baja">Baja</option>
                    <option value="media">Media</option>
                    <option value="alta">Alta</option>
                  </select>
                </div>
                <div>
                  <label className="text-xs font-medium mb-1 block" style={{ color: '#555' }}>Fecha límite</label>
                  <input type="date" value={form.fechaLimite} onChange={e => setForm(f => ({ ...f, fechaLimite: e.target.value }))}
                         className="w-full px-3 py-2.5 rounded-lg text-sm outline-none" style={{ border: '1px solid #ddd' }} />
                </div>
              </div>
              <div className="flex gap-3 pt-2">
                <button type="submit" disabled={loading}
                        className="flex-1 py-2.5 rounded-lg text-sm font-semibold"
                        style={{ background: 'linear-gradient(135deg,#b8860b,#d4af37)', color: '#0a0a0a', opacity: loading ? .6 : 1 }}>
                  {loading ? 'Creando...' : 'Crear tarea'}
                </button>
                <button type="button" onClick={() => setShowForm(false)}
                        className="px-5 py-2.5 rounded-lg text-sm"
                        style={{ border: '1px solid #ddd', color: '#666' }}>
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
