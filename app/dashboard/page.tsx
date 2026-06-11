'use client';

import { useEffect, useState } from 'react';
import { collection, getDocs, query, where, orderBy, limit } from 'firebase/firestore';
import { db } from '@/lib/firebase';
import { useAuth } from '@/contexts/AuthContext';
import type { Alma, Tarea } from '@/lib/types';

export default function DashboardPage() {
  const { user } = useAuth();
  const [stats, setStats] = useState({ almas: 0, tareasPendientes: 0, tareasCompletadas: 0, nuevasEstaSemana: 0 });
  const [ultimasAlmas, setUltimasAlmas] = useState<Alma[]>([]);
  const [misTareas, setMisTareas] = useState<Tarea[]>([]);

  const isLider = ['lider', 'segundo_pastor', 'pastor', 'superadmin'].includes(user?.role ?? '');
  const canSeeAll = ['segundo_pastor', 'pastor', 'superadmin'].includes(user?.role ?? '');

  useEffect(() => {
    if (!user) return;
    const load = async () => {
      try {
        const almasSnap = await getDocs(collection(db, 'almas'));
        const semana = new Date(); semana.setDate(semana.getDate() - 7);
        const nuevas = almasSnap.docs.filter(d => new Date(d.data().fechaContacto) >= semana);

        let tareasQ;
        if (canSeeAll) {
          tareasQ = query(collection(db, 'tareas'), orderBy('fechaCreacion', 'desc'), limit(20));
        } else if (isLider) {
          tareasQ = query(collection(db, 'tareas'), where('departmentId', '==', user.departmentId ?? ''), orderBy('fechaCreacion', 'desc'), limit(20));
        } else {
          tareasQ = query(collection(db, 'tareas'), where('asignadoA', '==', user.uid), orderBy('fechaCreacion', 'desc'), limit(20));
        }
        const tareasSnap = await getDocs(tareasQ);
        const tareas = tareasSnap.docs.map(d => ({ id: d.id, ...d.data() } as Tarea));

        const almasRecientes = almasSnap.docs
          .map(d => ({ id: d.id, ...d.data() } as Alma))
          .sort((a, b) => new Date(b.fechaContacto).getTime() - new Date(a.fechaContacto).getTime())
          .slice(0, 5);

        setStats({
          almas: almasSnap.size,
          tareasPendientes: tareas.filter(t => t.estado !== 'completada').length,
          tareasCompletadas: tareas.filter(t => t.estado === 'completada').length,
          nuevasEstaSemana: nuevas.length,
        });
        setUltimasAlmas(almasRecientes);
        setMisTareas(tareas.filter(t => t.estado !== 'completada').slice(0, 5));
      } catch { /* empty collection case */ }
    };
    load();
  }, [user]);

  const ESTADO_COLORS: Record<string, string> = {
    contactado: '#e5e7eb', evangelizado: '#bfdbfe', clase1: '#fef08a',
    clase2: '#fed7aa', clase3: '#f9a8d4', bautizado: '#bbf7d0', miembro: '#e9d5ff',
  };
  const ESTADO_TEXT: Record<string, string> = {
    contactado: '#555', evangelizado: '#1d4ed8', clase1: '#854d0e',
    clase2: '#c2410c', clase3: '#9d174d', bautizado: '#15803d', miembro: '#6b21a8',
  };

  return (
    <div className="animate-fadeIn">
      <div className="mb-8">
        <h1 className="text-2xl font-bold mb-1" style={{ color: '#1a1a2e', fontFamily: 'Georgia' }}>
          Bienvenido, {user?.displayName?.split(' ')[0]} 🙏
        </h1>
        <p className="text-sm" style={{ color: '#888' }}>Panel de la Iglesia Luz y Salvación</p>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-8">
        {[
          { label: 'Total Almas', value: stats.almas, icon: '✝', color: '#8b5cf6' },
          { label: 'Nuevas esta semana', value: stats.nuevasEstaSemana, icon: '🌱', color: '#10b981' },
          { label: 'Tareas pendientes', value: stats.tareasPendientes, icon: '📋', color: '#f59e0b' },
          { label: 'Tareas completadas', value: stats.tareasCompletadas, icon: '✅', color: '#3b82f6' },
        ].map((s) => (
          <div key={s.label} className="card p-5 flex items-center gap-4">
            <div className="w-11 h-11 rounded-xl flex items-center justify-center text-xl flex-shrink-0"
                 style={{ background: s.color + '18' }}>
              {s.icon}
            </div>
            <div>
              <p className="text-2xl font-bold" style={{ color: s.color }}>{s.value}</p>
              <p className="text-xs" style={{ color: '#888' }}>{s.label}</p>
            </div>
          </div>
        ))}
      </div>

      {/* Two columns */}
      <div className="grid md:grid-cols-2 gap-6">
        {/* Últimas almas */}
        <div className="card p-6">
          <div className="flex items-center justify-between mb-4">
            <h2 className="font-bold" style={{ color: '#1a1a2e' }}>Últimas Almas Registradas</h2>
            <a href="/dashboard/almas" className="text-xs" style={{ color: '#d4af37' }}>Ver todas →</a>
          </div>
          {ultimasAlmas.length === 0 ? (
            <p className="text-sm text-center py-6" style={{ color: '#bbb' }}>Sin registros aún</p>
          ) : (
            <div className="space-y-3">
              {ultimasAlmas.map((a) => (
                <div key={a.id} className="flex items-center justify-between py-2 border-b last:border-0" style={{ borderColor: '#f0ece4' }}>
                  <div>
                    <p className="text-sm font-medium" style={{ color: '#1a1a2e' }}>{a.nombre} {a.apellido}</p>
                    <p className="text-xs" style={{ color: '#888' }}>{a.evangelizadoPorNombre}</p>
                  </div>
                  <span className="text-xs px-2 py-0.5 rounded-full font-medium"
                        style={{ background: ESTADO_COLORS[a.estado] ?? '#eee', color: ESTADO_TEXT[a.estado] ?? '#555' }}>
                    {a.estado}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Mis tareas */}
        <div className="card p-6">
          <div className="flex items-center justify-between mb-4">
            <h2 className="font-bold" style={{ color: '#1a1a2e' }}>Tareas Pendientes</h2>
            <a href="/dashboard/tareas" className="text-xs" style={{ color: '#d4af37' }}>Ver todas →</a>
          </div>
          {misTareas.length === 0 ? (
            <p className="text-sm text-center py-6" style={{ color: '#bbb' }}>Sin tareas pendientes 🎉</p>
          ) : (
            <div className="space-y-3">
              {misTareas.map((t) => (
                <div key={t.id} className="flex items-center gap-3 py-2 border-b last:border-0" style={{ borderColor: '#f0ece4' }}>
                  <div className={`w-2.5 h-2.5 rounded-full flex-shrink-0`}
                       style={{ background: t.prioridad === 'alta' ? '#ef4444' : t.prioridad === 'media' ? '#f59e0b' : '#10b981' }} />
                  <div className="min-w-0">
                    <p className="text-sm font-medium truncate" style={{ color: '#1a1a2e' }}>{t.titulo}</p>
                    <p className="text-xs" style={{ color: '#888' }}>{t.departmentName} · {t.asignadoANombre}</p>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
