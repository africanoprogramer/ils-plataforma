export type UserRole = 'miembro' | 'lider' | 'segundo_pastor' | 'pastor' | 'superadmin';

export interface ILSUser {
  uid: string;
  email: string;
  displayName: string;
  role: UserRole;
  departmentId?: string;
  departmentName?: string;
  createdAt: string;
}

export interface Department {
  id: string;
  name: string;
  description?: string;
  leaderId?: string;
  leaderName?: string;
  color: string;
}

export type AlmaEstado =
  | 'contactado'
  | 'evangelizado'
  | 'clase1'
  | 'clase2'
  | 'clase3'
  | 'bautizado'
  | 'miembro';

export interface AlmaHistorial {
  fecha: string;
  accion: string;
  userId: string;
  userName: string;
}

export interface Alma {
  id: string;
  nombre: string;
  apellido: string;
  telefono?: string;
  direccion?: string;
  edad?: number;
  evangelizadoPor: string;
  evangelizadoPorNombre: string;
  fechaContacto: string;
  estado: AlmaEstado;
  notas?: string;
  historial: AlmaHistorial[];
}

export type TareaEstado = 'pendiente' | 'en_progreso' | 'completada';
export type TareaPrioridad = 'baja' | 'media' | 'alta';

export interface Tarea {
  id: string;
  titulo: string;
  descripcion?: string;
  departmentId: string;
  departmentName: string;
  asignadoA: string;
  asignadoANombre: string;
  creadoPor: string;
  creadoPorNombre: string;
  fechaCreacion: string;
  fechaLimite?: string;
  estado: TareaEstado;
  prioridad: TareaPrioridad;
  descripcionCompletado?: string;
  tiempoInvertido?: number;
}
