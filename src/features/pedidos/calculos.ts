import type { Linea } from "./carrito";

export function totalPedido(lineas: Linea[]) {
  return lineas.reduce(
    (suma, l) => suma + Number(l.precioUnitario) * l.cantidad,
    0,
  );
}
