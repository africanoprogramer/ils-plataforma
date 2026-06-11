'use client';

import { useEffect, useState, useCallback } from 'react';
import {
  collection, addDoc, updateDoc, doc, onSnapshot, query, orderBy, serverTimestamp,
} from 'firebase/firestore';
import { db } from '@/lib/firebase';
import { useAuth } from '@/contexts/AuthContext';
import type { Alma, AlmaEstado, AlmaHistorial } from '@/lib/types';

const ESTADOS: { value: AlmaEstado; label: string }[] = [
  { value: 'contactado',   label: 'Contactado' },
  { value: 'evangelizado', label: 'Evangelizado' },
  { value: 'clase1',       label: 'Clase 1' },
  { value: 'clase2',       label: 'Clase 2' },
  { value: 'clase3',       label: 'Clase 3' },
  { value: 'bautizado',    label: 'Bautizado' },
  { value: 'miembro',      label: 'Miembro' },
];

const ESTADO_STEP: Record<AlmaEstado, number> = {
  contactado: 0, evangelizado: 1, clase1: 2, clase2: 3, clase3: 4, bautizado: 5, miembro: 6,
};

const ESTADO_NEXT: Partial<Record<AlmaEstado, AlmaEstado>> = {
  contactado: 'evangelizado', evangelizado: 'clase1', clase1: 'clase2',
  clase2: 'clase3', clase3: 'bautizado', bautizado: 'miembro',
};

function EstadoBadge({ estado }: { estado: AlmaEstado }) {
  const MAP: Record<AlmaEstado, [string, string]> = {
    contactado:   ['#f0f0f0','#666'],
    evangelizado: ['#dbeafe','#1d4ed8'],
    clase1:       ['#fef9c3','#854d0e'],
    clase2:       ['#ffedd5','#c2410c'],
    clase3:       ['#fce7f3','#9d174d'],
    bautizado:    ['#dcfce7','#15803d'],
    miembro:      ['#f3e8ff','#6b21a8'],
  };
  const [bg, color] = MAP[estado];
  return (
    <span className="text-xs px-2 py-0.5 rounded-full font-medium"
          style={{ background: bg, color }}>
      {ESTADOS.find(e => e.value === estado)?.label ?? estado}
    </span>
  );
}

function Stepper({ estado }: { estado: AlmaEstado }) {
  const step = ESTADO_STEP[estado];
  return (
    <div className="flex items-center gap-1">
      {ESTADOS.map((e, i) => (
        <div key={e.value} className="flex items-center gap-1">
          <div className="w-2.5 h-2.5 rounded-full transition-all"
               style={{ background: i <= step ? '#d4af37' : '#e5e7eb' }} />
          {i < ESTADOS.length - 1 && (
            <div className="w-4 h-0.5" style={{ background: i < step ? '#d4af37' : '#e5e7eb' }} />
          )}
        </div>
      ))}
    </div>
  );
}

const EMPTY_FORM = {
  nombre: '', apellido: '', telefono: '', direccion: '', edad: '', notas: '', estado: 'contactado' as AlmaEstado,
};

export default function AlmasPage() {
  const { user } = useAuth();
  const [almas, setAlmas] = useState<Alma[]>([]);
  const [search, setSearch] = useState('');
  const [filterEstado, setFilterEstado] = useState<AlmaEstado | 'todos'>('todos');
  const [showForm, setShowForm] = useState(false);
  const [form, setForm] = useState(EMPTY_FORM);
  const [loading, setLoading] = useState(false);
  const [selected, setSelected] = useState<Alma | null>(null);
  const [advancing, setAdvancing] = useState(false);
  const [notaAvance, setNotaAvance] = useState('');

  useEffect(() => {
    const q = query(collection(db, 'almas'), orderBy('fechaContacto', 'desc'));
    return onSnapshot(q, (snap) => {
      setAlmas(snap.docs.map(d => ({ id: d.id, ...d.data() } as Alma)));
    });
  }, []);

  const filtered = almas.filter(a => {
    const matchSearch = !search ||
      `${a.nombre} ${a.apellido}`.toLowerCase().includes(search.toLowerCase()) ||
      (a.telefono ?? '').includes(search);
    const matchEstado = filterEstado === 'todos' || a.estado === filterEstado;
    return matchSearch && matchEstado;
  });

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) return;
    setLoading(true);
    try {
      const now = new Date().toISOString();
      const historial: AlmaHistorial[] = [{
        fecha: now,
        accion: `Registrado como ${form.estado}`,
        userId: user.uid,
        userName: user.displayName,
      }];
      await addDoc(collection(db, 'almas'), {
        nombre: form.nombre.trim(),
        apellido: form.apellido.trim(),
        telefono: form.telefono.trim(),
        direccion: form.direccion.trim(),
        edad: form.edad ? parseInt(form.edad) : null,
        notas: form.notas.trim(),
        estado: form.estado,
        evangelizadoPor: user.uid,
        evangelizadoPorNombre: user.displayName,
        fechaContacto: now,
        historial,
      });
      setForm(EMPTY_FORM);
      setShowForm(false);
    } finally {
      setLoading(false);
    }
  };

  const handleAdvance = async () => {
    if (!selected || !user) return;
    const next = ESTADO_NEXT[selected.estado];
    if (!next) return;
    setAdvancing(true);
    try {
      const now = new Date().toISOString();
      const entrada: AlmaHistorial = {
        fecha: now,
        accion: `Avanzó de ${selected.estado} → ${next}${notaAvance ? ': ' + notaAvance : ''}`,
        userId: user.uid,
        userName: user.displayName,
      };
      await updateDoc(doc(db, 'almas', selected.id), {
        estado: next,
        historial: [...selected.historial, entrada],
      });
      setSelected({ ...selected, estado: next, historial: [...selected.historial, entrada] });
      setNotaAvance('');
    } finally {
      setAdvancing(false);
    }
  };

  const handleNota = async () => {
    if (!selected || !user || !notaAvance.trim()) return;
    const now = new Date().toISOString();
    const entrada: AlmaHistorial = {
      fecha: now,
      accion: `Nota: ${notaAvance}`,
      userId: user.uid,
      userName: user.displayName,
    };
    await updateDoc(doc(db, 'almas', selected.id), {
      historial: [...selected.historial, entrada],
      notas: notaAvance,
    });
    setSelected({ ...selected, historial: [...selected.historial, entrada] });
    setNotaAvance('');
  };

  return (
    <div className="animate-fadeIn">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-6">
        <div>
          <h1 className="text-2xl font-bold" style={{ fontFamily: 'Georgia', color: '#1a1a2e' }}>
            Seguimiento de Almas
          </h1>
          <p className="text-sm" style={{ color: '#888' }}>{almas.length} almas registradas</p>
        </div>
        <button
          onClick={() => setShowForm(true)}
          className="px-5 py-2.5 rounded-lg text-sm font-semibold transition-all self-start"
          style={{ background: 'linear-gradient(135deg,#b8860b,#d4af37)', color: '#0a0a0a' }}
        >
          + Registrar alma
        </button>
      </div>

      {/* Filters */}
      <div className="flex flex-col sm:flex-row gap-3 mb-6">
        <input
          type="text"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Buscar por nombre o teléfono..."
          className="flex-1 px-4 py-2.5 rounded-lg text-sm outline-none"
          style={{ border: '1px solid #ddd', background: '#fff' }}
        />
        <select
          value={filterEstado}
          onChange={(e) => setFilterEstado(e.target.value as AlmaEstado | 'todos')}
          className="px-4 py-2.5 rounded-lg text-sm outline-none"
          style={{ border: '1px solid #ddd', background: '#fff', minWidth: 160 }}
        >
          <option value="todos">Todos los estados</option>
          {ESTADOS.map(e => <option key={e.value} value={e.value}>{e.label}</option>)}
        </select>
      </div>

      {/* Stats bar */}
      <div className="flex gap-2 mb-6 flex-wrap">
        {ESTADOS.map(e => {
          const count = almas.filter(a => a.estado === e.value).length;
          return (
            <button key={e.value} onClick={() => setFilterEstado(e.value === filterEstado ? 'todos' : e.value)}
                    className="text-xs px-3 py-1 rounded-full transition-all"
                    style={{
                      background: filterEstado === e.value ? '#d4af37' : '#f0ece4',
                      color: filterEstado === e.value ? '#0a0a0a' : '#666',
                      fontWeight: filterEstado === e.value ? 600 : 400,
                    }}>
              {e.label} ({count})
            </button>
          );
        })}
      </div>

      {/* List */}
      <div className="card overflow-hidden">
        {filtered.length === 0 ? (
          <div className="py-16 text-center" style={{ color: '#bbb' }}>
            <p className="text-3xl mb-2">✝</p>
            <p className="text-sm">Sin resultados</p>
          </div>
        ) : (
          <div className="divide-y" style={{ borderColor: '#f0ece4' }}>
            {filtered.map((alma) => (
              <button
                key={alma.id}
                onClick={() => setSelected(alma)}
                className="w-full text-left px-6 py-4 hover:bg-stone-50 transition-colors flex flex-col sm:flex-row sm:items-center gap-2"
              >
                <div className="flex-1">
                  <p className="font-medium text-sm" style={{ color: '#1a1a2e' }}>{alma.nombre} {alma.apellido}</p>
                  <p className="text-xs mt-0.5" style={{ color: '#888' }}>
                    Evangelizado por {alma.evangelizadoPorNombre} · {alma.telefono || 'Sin tel.'}
                  </p>
                  <div className="mt-2">
                    <Stepper estado={alma.estado} />
                  </div>
                </div>
                <div className="flex items-center gap-3">
                  <EstadoBadge estado={alma.estado} />
                  <span style={{ color: '#ccc' }}>›</span>
                </div>
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Add form modal */}
      {showForm && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4" style={{ background: 'rgba(0,0,0,.5)' }}>
          <div className="card w-full max-w-lg p-6 animate-fadeIn max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between mb-5">
              <h2 className="font-bold text-lg" style={{ color: '#1a1a2e' }}>Registrar alma</h2>
              <button onClick={() => setShowForm(false)} style={{ color: '#aaa', fontSize: 20 }}>✕</button>
            </div>
            <form onSubmit={handleAdd} className="space-y-4">
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="text-xs font-medium mb-1 block" style={{ color: '#555' }}>Nombre *</label>
                  <input value={form.nombre} onChange={e => setForm(f => ({ ...f, nombre: e.target.value }))} required
                         className="w-full px-3 py-2.5 rounded-lg text-sm outline-none" style={{ border: '1px solid #ddd' }} />
                </div>
                <div>
                  <label className="text-xs font-medium mb-1 block" style={{ color: '#555' }}>Apellido *</label>
                  <input value={form.apellido} onChange={e => setForm(f => ({ ...f, apellido: e.target.value }))} required
                         className="w-full px-3 py-2.5 rounded-lg text-sm outline-none" style={{ border: '1px solid #ddd' }} />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="text-xs font-medium mb-1 block" style={{ color: '#555' }}>Teléfono</label>
                  <input value={form.telefono} onChange={e => setForm(f => ({ ...f, telefono: e.target.value }))}
                         className="w-full px-3 py-2.5 rounded-lg text-sm outline-none" style={{ border: '1px solid #ddd' }} />
                </div>
                <div>
                  <label className="text-xs font-medium mb-1 block" style={{ color: '#555' }}>Edad</label>
                  <input type="number" value={form.edad} onChange={e => setForm(f => ({ ...f, edad: e.target.value }))}
                         className="w-full px-3 py-2.5 rounded-lg text-sm outline-none" style={{ border: '1px solid #ddd' }} min={1} max={120} />
                </div>
              </div>
              <div>
                <label className="text-xs font-medium mb-1 block" style={{ color: '#555' }}>Dirección</label>
                <input value={form.direccion} onChange={e => setForm(f => ({ ...f, direccion: e.target.value }))}
                       className="w-full px-3 py-2.5 rounded-lg text-sm outline-none" style={{ border: '1px solid #ddd' }} />
              </div>
              <div>
                <label className="text-xs font-medium mb-1 block" style={{ color: '#555' }}>Estado inicial</label>
                <select value={form.estado} onChange={e => setForm(f => ({ ...f, estado: e.target.value as AlmaEstado }))}
                        className="w-full px-3 py-2.5 rounded-lg text-sm outline-none" style={{ border: '1px solid #ddd' }}>
                  {ESTADOS.map(e => <option key={e.value} value={e.value}>{e.label}</option>)}
                </select>
              </div>
              <div>
                <label className="text-xs font-medium mb-1 block" style={{ color: '#555' }}>Notas</label>
                <textarea value={form.notas} onChange={e => setForm(f => ({ ...f, notas: e.target.value }))} rows={3}
                          className="w-full px-3 py-2.5 rounded-lg text-sm outline-none resize-none" style={{ border: '1px solid #ddd' }} />
              </div>
              <div className="flex gap-3 pt-2">
                <button type="submit" disabled={loading}
                        className="flex-1 py-2.5 rounded-lg text-sm font-semibold"
                        style={{ background: 'linear-gradient(135deg,#b8860b,#d4af37)', color: '#0a0a0a', opacity: loading ? .6 : 1 }}>
                  {loading ? 'Guardando...' : 'Registrar'}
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

      {/* Detail modal */}
      {selected && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4" style={{ background: 'rgba(0,0,0,.5)' }}>
          <div className="card w-full max-w-lg p-6 animate-fadeIn max-h-[90vh] overflow-y-auto">
            <div className="flex items-start justify-between mb-5">
              <div>
                <h2 className="font-bold text-lg" style={{ color: '#1a1a2e' }}>
                  {selected.nombre} {selected.apellido}
                </h2>
                <p className="text-xs mt-1" style={{ color: '#888' }}>
                  {selected.telefono} · {selected.edad ? `${selected.edad} años` : ''}
                </p>
              </div>
              <button onClick={() => setSelected(null)} style={{ color: '#aaa', fontSize: 20 }}>✕</button>
            </div>

            {/* Progress */}
            <div className="mb-5">
              <EstadoBadge estado={selected.estado} />
              <div className="mt-3">
                <Stepper estado={selected.estado} />
              </div>
              <div className="flex gap-2 flex-wrap mt-1">
                {ESTADOS.map((e, i) => (
                  <span key={e.value} className="text-xs" style={{ color: i <= ESTADO_STEP[selected.estado] ? '#d4af37' : '#ccc' }}>
                    {e.label}
                  </span>
                ))}
              </div>
            </div>

            {/* Advance */}
            {ESTADO_NEXT[selected.estado] && (
              <div className="mb-5 p-4 rounded-lg" style={{ background: '#fef9e7', border: '1px solid #fde68a' }}>
                <p className="text-sm font-medium mb-2" style={{ color: '#854d0e' }}>
                  Avanzar a: <strong>{ESTADOS.find(e => e.value === ESTADO_NEXT[selected.estado])?.label}</strong>
                </p>
                <input
                  value={notaAvance}
                  onChange={e => setNotaAvance(e.target.value)}
                  placeholder="Nota opcional (ej. completó clase 1 el 10/06)"
                  className="w-full px-3 py-2 rounded-lg text-sm mb-2 outline-none"
                  style={{ border: '1px solid #fde68a', background: '#fff' }}
                />
                <button
                  onClick={handleAdvance}
                  disabled={advancing}
                  className="w-full py-2 rounded-lg text-sm font-semibold"
                  style={{ background: 'linear-gradient(135deg,#b8860b,#d4af37)', color: '#0a0a0a', opacity: advancing ? .6 : 1 }}
                >
                  {advancing ? 'Avanzando...' : `Marcar como ${ESTADOS.find(e => e.value === ESTADO_NEXT[selected.estado])?.label}`}
                </button>
              </div>
            )}

            {/* Add note only */}
            {!ESTADO_NEXT[selected.estado] && (
              <div className="mb-5">
                <input
                  value={notaAvance}
                  onChange={e => setNotaAvance(e.target.value)}
                  placeholder="Añadir nota de seguimiento..."
                  className="w-full px-3 py-2 rounded-lg text-sm mb-2 outline-none"
                  style={{ border: '1px solid #ddd' }}
                />
                <button onClick={handleNota} disabled={!notaAvance.trim()}
                        className="px-4 py-2 rounded-lg text-sm font-medium"
                        style={{ background: '#f0f0f0', color: '#555' }}>
                  Añadir nota
                </button>
              </div>
            )}

            {/* Historial */}
            <div>
              <h3 className="text-sm font-semibold mb-3" style={{ color: '#1a1a2e' }}>Historial</h3>
              <div className="space-y-2 max-h-48 overflow-y-auto">
                {[...selected.historial].reverse().map((h, i) => (
                  <div key={i} className="flex gap-3 text-xs">
                    <div className="w-1.5 h-1.5 rounded-full mt-1.5 flex-shrink-0" style={{ background: '#d4af37' }} />
                    <div>
                      <p style={{ color: '#1a1a2e' }}>{h.accion}</p>
                      <p style={{ color: '#aaa' }}>{h.userName} · {new Date(h.fecha).toLocaleDateString('es-ES')}</p>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
