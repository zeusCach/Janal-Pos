import type { Linea } from "./carrito";

export function totalPedido(lineas: Linea[]) {
  return lineas
    .filter((l) => !l.anulada)
    .reduce((suma, l) => suma + Number(l.precioUnitario) * l.cantidad, 0);
}
