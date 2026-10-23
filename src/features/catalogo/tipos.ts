export type Categoria = {
  id: string;
  nombre: string;
  color: string;
  icono: string | null;
  orden: number;
};

export type Producto = {
  id: string;
  categoria_id: string;
  nombre: string;
  precio: number;
  pide_carne: boolean;
  orden: number;
};

export type Carne = {
  id: string;
  nombre: string;
  precio_extra: number;
};

export type Mesa = {
  id: string;
  numero: number;
  estado: "libre" | "ocupada" | "por_cobrar";
};
