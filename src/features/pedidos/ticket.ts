import { supabase } from "@/lib/supabase";
import * as Print from "expo-print";
import { Platform } from "react-native";
import type { Ticket } from "./api";

// IVA: 0 por ahora. Cuando el cliente lo confirme, cambiar a 0.16.
export const TASA_IVA = 0;

const money = (n: number) => `$${Number(n).toFixed(2)}`;

const METODO: Record<string, string> = {
  efectivo: "Efectivo",
  tarjeta: "Tarjeta",
  transferencia: "Transferencia",
};

const ESTADO: Record<Ticket["estado"], string> = {
  abierto: "PEDIDO ABIERTO · SIN COBRAR",
  cobrado: "COBRADO",
  cancelado: "CANCELADO",
};

export type Archivo = {
  blob: Blob;
  ext: "pdf";
  tipo: string;
  uri?: string;
};

const escapar = (s: string) =>
  s
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");

export const titulo = (t: Ticket) =>
  t.tipo === "mesa"
    ? `Mesa ${t.mesaNumero}`
    : t.tipo === "domicilio"
      ? "Domicilio"
      : "Para llevar";

export function datosEntregaTicket(t: Ticket) {
  if (t.tipo !== "domicilio") return [];

  return [
    { etiqueta: "Cliente", valor: t.nombreCliente?.trim() },
    { etiqueta: "Dirección", valor: t.direccion?.trim() },
  ].flatMap(({ etiqueta, valor }) => (valor ? [{ etiqueta, valor }] : []));
}

// Productos + servicio de domicilio; el IVA se aplica sobre ese monto.
function desglose(t: Ticket) {
  const subtotal = t.subtotal + t.costoEnvio;
  const iva = +(subtotal * TASA_IVA).toFixed(2);
  const total = +(subtotal + iva + t.propina).toFixed(2);
  return { subtotal, iva, total };
}

export function ticketHtml(t: Ticket) {
  const { subtotal, iva, total } = desglose(t);
  const entrega = datosEntregaTicket(t)
    .map(({ etiqueta, valor }) =>
      `<div class="entrega"><strong>${etiqueta}:</strong> ${escapar(valor)}</div>`,
    )
    .join("");

  const filas = t.items
    .map(
      (i) => `
      <tr>
        <td class="cant">${i.cantidad}</td>
        <td>
          ${escapar(i.nombre)}
          ${i.comentario ? `<div class="nota">* ${escapar(i.comentario)}</div>` : ""}
        </td>
        <td class="importe">${money(i.precio * i.cantidad)}</td>
      </tr>`,
    )
    .join("");

  const pago =
    t.estado === "cobrado"
      ? `
      <div class="bloque">
        <div class="fila"><span>Pago</span><span>${METODO[t.metodo ?? ""] ?? "—"}</span></div>
        ${
          t.metodo === "efectivo"
            ? `<div class="fila"><span>Recibido</span><span>${money(t.recibido ?? 0)}</span></div>
               <div class="fila"><span>Cambio</span><span>${money(t.cambio ?? 0)}</span></div>`
            : ""
        }
      </div>`
      : "";

  return `<!doctype html>
<html>
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <style>
    @page { margin: 6mm; }
    body { font-family: -apple-system, Helvetica, Arial, sans-serif; color: #111; margin: 0; padding: 16px; }
    .wrap { width: 300px; max-width: 100%; margin: 0 auto; }
    .logo { display: block; max-width: 90px; max-height: 90px; margin: 0 auto 6px; }
    h1 { font-size: 18px; text-align: center; margin: 0; }
    .sub { text-align: center; font-size: 12px; color: #444; margin-top: 2px; }
    .estado { text-align: center; font-size: 11px; font-weight: 700; margin: 8px 0; letter-spacing: .5px; }
    .bloque { border-top: 1px dashed #999; margin-top: 8px; padding-top: 8px; }
    .fila { display: flex; justify-content: space-between; font-size: 12px; padding: 2px 0; }
    .entrega { font-size: 12px; padding: 2px 0; overflow-wrap: anywhere; white-space: pre-line; }
    table { width: 100%; border-collapse: collapse; font-size: 12px; margin-top: 6px; }
    td { padding: 4px 0; vertical-align: top; }
    .cant { width: 28px; font-weight: 700; }
    .importe { text-align: right; white-space: nowrap; }
    .nota { font-size: 11px; color: #555; margin-top: 2px; }
    .total { font-size: 16px; font-weight: 700; }
    .pie { text-align: center; font-size: 11px; color: #555; margin-top: 14px; }
  </style>
</head>
<body>
  <div class="wrap">
    ${t.logoUrl ? `<img class="logo" src="${escapar(t.logoUrl)}" alt="" />` : ""}
    <h1>${escapar(t.negocioNombre)}</h1>
    <div class="sub">Folio ${t.folio} · ${titulo(t)}</div>
    <div class="estado">${ESTADO[t.estado]}</div>

    <div class="bloque">
      <div class="fila"><span>Fecha</span><span>${escapar(t.fecha)}</span></div>
      <div class="fila"><span>Atendió</span><span>${escapar(t.atendio ?? "—")}</span></div>
      ${t.cobro ? `<div class="fila"><span>Cobró</span><span>${escapar(t.cobro)}</span></div>` : ""}
      ${entrega}
    </div>

    <table>${filas}</table>

    <div class="bloque">
      ${t.costoEnvio > 0 ? `<div class="fila"><span>Servicio de domicilio</span><span>${money(t.costoEnvio)}</span></div>` : ""}
      <div class="fila"><span>Subtotal</span><span>${money(subtotal)}</span></div>
      <div class="fila"><span>IVA (${Math.round(TASA_IVA * 100)}%)</span><span>${money(iva)}</span></div>
      ${t.propina > 0 ? `<div class="fila"><span>Propina</span><span>${money(t.propina)}</span></div>` : ""}
      <div class="fila total"><span>Total</span><span>${money(total)}</span></div>
    </div>

    ${pago}

    <div class="pie">Muchas gracias por su preferencia</div>
  </div>
</body>
</html>`;
}

export function mensajeWhatsApp(t: Ticket) {
  const { subtotal, iva, total } = desglose(t);
  const lineas = t.items.map((i) => {
    const base = `${i.cantidad}x ${i.nombre} — ${money(i.precio * i.cantidad)}`;
    return i.comentario ? `${base}\n   * ${i.comentario}` : base;
  });

  const pago =
    t.estado === "cobrado"
      ? [
          `Pago: ${METODO[t.metodo ?? ""] ?? "—"}`,
          ...(t.metodo === "efectivo"
            ? [
                `Recibido: ${money(t.recibido ?? 0)}`,
                `Cambio: ${money(t.cambio ?? 0)}`,
              ]
            : []),
        ]
      : [];

  return [
    `*${t.negocioNombre}*`,
    `Folio ${t.folio} · ${titulo(t)}`,
    ESTADO[t.estado],
    `Fecha: ${t.fecha}`,
    `Atendió: ${t.atendio ?? "—"}`,
    t.cobro ? `Cobró: ${t.cobro}` : null,
    ...datosEntregaTicket(t).map(({ etiqueta, valor }) => `${etiqueta}: ${valor}`),
    "",
    ...lineas,
    "",
    t.costoEnvio > 0 ? `Servicio de domicilio: ${money(t.costoEnvio)}` : null,
    `Subtotal: ${money(subtotal)}`,
    `IVA (${Math.round(TASA_IVA * 100)}%): ${money(iva)}`,
    t.propina > 0 ? `Propina: ${money(t.propina)}` : null,
    `*Total: ${money(total)}*`,
    ...pago,
    "",
    "Muchas gracias por su preferencia",
  ]
    .filter((l) => l !== null)
    .join("\n");
}

// PDF en tableta (expo-print). En web se usa el diálogo de impresión.
export async function archivoParaEnvio(t: Ticket): Promise<Archivo> {
  if (Platform.OS === "web") {
    throw new Error("En web usa Guardar PDF desde el diálogo de impresión.");
  }
  const { uri } = await Print.printToFileAsync({
    html: ticketHtml(t),
    width: 226,
  });
  const blob = await (await fetch(uri)).blob();
  return { blob, ext: "pdf", tipo: "application/pdf", uri };
}

export async function subirTicket(t: Ticket, a: Archivo) {
  const path = `${t.negocioId}/folio-${t.folio}-${Date.now()}.pdf`;

  const { error } = await supabase.storage
    .from("tickets")
    .upload(path, a.blob, { contentType: "application/pdf" });
  if (error) throw error;

  const { data, error: errEnlace } = await supabase.storage
    .from("tickets")
    .createSignedUrl(path, 60 * 60 * 24 * 7);
  if (errEnlace) throw errEnlace;

  return data.signedUrl;
}
