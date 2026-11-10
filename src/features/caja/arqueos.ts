export const denominaciones = [
  { id: "b100000", centavos: 100000 }, { id: "b50000", centavos: 50000 },
  { id: "b20000", centavos: 20000 }, { id: "b10000", centavos: 10000 },
  { id: "b5000", centavos: 5000 }, { id: "b2000", centavos: 2000 },
  { id: "m2000", centavos: 2000 }, { id: "m1000", centavos: 1000 },
  { id: "m500", centavos: 500 }, { id: "m200", centavos: 200 },
  { id: "m100", centavos: 100 }, { id: "m50", centavos: 50 },
  { id: "m20", centavos: 20 }, { id: "m10", centavos: 10 },
] as const;

export const formatoEfectivo = (centavos: number) => `$${(centavos / 100).toFixed(2)}`;

export function totalManual(texto: string) {
  const importe = texto.trim();
  if (!/^\d{1,7}(?:[.,]\d{1,2})?$/.test(importe)) return null;
  const [pesos, centavos = ""] = importe.split(/[.,]/);
  return Number(pesos) * 100 + Number(centavos.padEnd(2, "0"));
}

export function contarDenominaciones(cantidades: Record<string, string>) {
  const piezas: Record<string, number> = {};
  let total = 0;
  for (const { id, centavos } of denominaciones) {
    const cantidad = cantidades[id]?.trim();
    if (!cantidad) continue;
    if (!/^\d{1,4}$/.test(cantidad)) return null;
    piezas[id] = Number(cantidad);
    total += piezas[id] * centavos;
  }
  return Object.keys(piezas).length && total <= 999999999 ? { total, piezas } : null;
}
