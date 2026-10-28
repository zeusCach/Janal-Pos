import { create } from "zustand";

export type Rol = "dueno" | "servicio" | "cocinero";

export type EmpleadoActivo = {
  id: string;
  nombre: string;
  rol: Rol;
  // Solo en memoria: se reenvía con cada acción sensible y nunca se guarda en disco
  pin: string;
};

type Estado = {
  empleado: EmpleadoActivo | null;
  entrar: (e: EmpleadoActivo) => void;
  salir: () => void;
};

export const useEmpleado = create<Estado>()((set) => ({
  empleado: null,
  entrar: (empleado) => set({ empleado }),
  salir: () => set({ empleado: null }),
}));
