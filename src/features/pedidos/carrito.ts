import { create } from "zustand";

export type Tipo = "mesa" | "llevar" | "domicilio";

export type DatosDomicilio = {
  nombreCliente?: string | null;
  telefono?: string | null;
  direccion?: string | null;
  referencia?: string | null;
  costoEnvio?: number;
};

export type Linea = {
  key: string;
  productoId: string;
  nombre: string;
  color: string;
  icono: string | null;
  precioUnitario: number;
  cantidad: number;
  carneId: string | null;
  comentario: string;
  enviada?: boolean;
  comandaNumero?: number | null;
  anulada?: boolean;
  motivoAnulacion?: string | null;
};

export type Pedido = {
  clave: string;
  pedidoId: string | null;
  tipo: Tipo;
  mesaId: string | null;
  mesaNumero: number | null;
  lineas: Linea[];
  domicilio?: DatosDomicilio;
  whatsapp?: { id: string; mensaje: string; mensajesIds?: string[] };
  nombreCliente?: string | null;
  folio?: number | null;
};

export const claveMesa = (mesaId: string) => `mesa-${mesaId}`;

type Estado = {
  pedidos: Record<string, Pedido>;
  activa: string | null;
  abrir: (p: {
    tipo: Tipo;
    mesaId?: string;
    mesaNumero?: number;
    clave?: string;
    domicilio?: DatosDomicilio;
    whatsapp?: Pedido["whatsapp"];
  }) => void;
  agregar: (linea: Omit<Linea, "key" | "cantidad" | "comentario">) => void;
  cambiarCantidad: (key: string, delta: number) => void;
  comentar: (key: string, texto: string) => void;
  limpiar: () => void;
  cerrar: (clave: string) => void;
  renombrar: (anterior: string, nueva: string) => void;
  hidratar: (pedidos: Pedido[]) => void;
  setPedidoId: (clave: string, pedidoId: string) => void;
};

const nuevaKey = () => `${Date.now()}-${Math.random().toString(36).slice(2)}`;

export const useCarrito = create<Estado>()((set, get) => {
  const editarActiva = (fn: (lineas: Linea[]) => Linea[]) => {
    const { activa, pedidos } = get();
    if (!activa || !pedidos[activa]) return;
    set({
      pedidos: {
        ...pedidos,
        [activa]: { ...pedidos[activa], lineas: fn(pedidos[activa].lineas) },
      },
    });
  };

  return {
    pedidos: {},
    activa: null,

    abrir: ({ tipo, mesaId, mesaNumero, clave: claveForzada, domicilio, whatsapp }) => {
      const clave =
        claveForzada ??
        (tipo === "mesa"
          ? claveMesa(mesaId!)
          : `${tipo}-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`);
      set((s) => ({
        activa: clave,
        pedidos: s.pedidos[clave]
          ? s.pedidos
          : {
              ...s.pedidos,
              [clave]: {
                clave,
                pedidoId: null,
                tipo,
                mesaId: mesaId ?? null,
                mesaNumero: mesaNumero ?? null,
                domicilio,
                whatsapp,
                nombreCliente: null,
                folio: null,
                lineas: [],
              },
            },
      }));
    },

    agregar: (linea) =>
      editarActiva((lineas) => {
        const igual = lineas.find(
          (l) =>
            !l.enviada &&
            l.productoId === linea.productoId &&
            l.carneId === linea.carneId &&
            l.comentario === "",
        );
        if (igual) {
          return lineas.map((l) =>
            l.key === igual.key ? { ...l, cantidad: l.cantidad + 1 } : l,
          );
        }
        return [
          ...lineas,
          {
            ...linea,
            key: nuevaKey(),
            cantidad: 1,
            comentario: "",
            enviada: false,
            comandaNumero: null,
          },
        ];
      }),

    cambiarCantidad: (key, delta) =>
      editarActiva((lineas) =>
        lineas
          .map((l) =>
            l.key === key && !l.enviada
              ? { ...l, cantidad: l.cantidad + delta }
              : l,
          )
          .filter((l) => l.cantidad > 0),
      ),

    comentar: (key, texto) =>
      editarActiva((lineas) =>
        lineas.map((l) =>
          l.key === key && !l.enviada ? { ...l, comentario: texto } : l,
        ),
      ),

    limpiar: () => editarActiva(() => []),

    cerrar: (clave) =>
      set((s) => {
        const { [clave]: _cerrado, ...resto } = s.pedidos;
        return { pedidos: resto, activa: s.activa === clave ? null : s.activa };
      }),

    // Cambia la clave de un pedido en memoria (para llevar: de local a la del servidor)
    renombrar: (anterior, nueva) =>
      set((s) => {
        if (anterior === nueva || !s.pedidos[anterior]) return s;
        const { [anterior]: viejo, ...resto } = s.pedidos;
        return {
          pedidos: { ...resto, [nueva]: { ...viejo, clave: nueva } },
          activa: s.activa === anterior ? nueva : s.activa,
        };
      }),

    hidratar: (lista) =>
      set((s) => {
        const pedidos = { ...s.pedidos };
        for (const p of lista) {
          const whatsapp = p.whatsapp ?? pedidos[p.clave]?.whatsapp;
          pedidos[p.clave] = whatsapp ? { ...p, whatsapp } : p;
        }
        return { pedidos };
      }),

    setPedidoId: (clave, pedidoId) =>
      set((s) =>
        s.pedidos[clave]
          ? {
              pedidos: {
                ...s.pedidos,
                [clave]: { ...s.pedidos[clave], pedidoId },
              },
            }
          : s,
      ),
  };
});
