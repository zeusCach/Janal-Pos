import { supabase } from "@/lib/supabase";
import * as Print from "expo-print";
import { Platform } from "react-native";
import type { Ticket } from "./api";

const money = (n: number) => `$${Number(n).toFixed(2)}`;

const METODO: Record<string, string> = {
  efectivo: "Efectivo",
  tarjeta: "Tarjeta",
  transferencia: "Transferencia",
};

export type Archivo = {
  blob: Blob;
  ext: "pdf" | "html";
  tipo: string;
  uri?: string;
};

const ESTADO: Record<Ticket["estado"], string> = {
  abierto: "PEDIDO ABIERTO · SIN COBRAR",
  cobrado: "COBRADO",
  cancelado: "CANCELADO",
};

const escapar = (s: string) =>
  s
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");

export const titulo = (t: Ticket) =>
  t.tipo === "mesa" ? `Mesa ${t.mesaNumero}` : "Para llevar";

export function ticketHtml(t: Ticket, negocio = "Taquería") {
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
    .wrap { max-width: 300px; margin: 0 auto; }
    h1 { font-size: 18px; text-align: center; margin: 0; }
    .sub { text-align: center; font-size: 12px; color: #444; margin-top: 2px; }
    .estado { text-align: center; font-size: 11px; font-weight: 700; margin: 8px 0; letter-spacing: .5px; }
    .bloque { border-top: 1px dashed #999; margin-top: 8px; padding-top: 8px; }
    .fila { display: flex; justify-content: space-between; font-size: 12px; padding: 2px 0; }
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
    <h1>${escapar(negocio)}</h1>
    <div class="sub">Folio ${t.folio} · ${titulo(t)}</div>
    <div class="estado">${ESTADO[t.estado]}</div>

    <div class="bloque">
      <div class="fila"><span>Fecha</span><span>${escapar(t.fecha)}</span></div>
      <div class="fila"><span>Atendió</span><span>${escapar(t.atendio ?? "—")}</span></div>
      ${t.cobro ? `<div class="fila"><span>Cobró</span><span>${escapar(t.cobro)}</span></div>` : ""}
    </div>

    <table>${filas}</table>

    <div class="bloque">
      <div class="fila"><span>Subtotal</span><span>${money(t.subtotal)}</span></div>
      <div class="fila total"><span>Total</span><span>${money(t.total)}</span></div>
      ${t.propina > 0 ? `<div class="fila"><span>Propina</span><span>${money(t.propina)}</span></div>` : ""}
    </div>

    ${pago}

    <div class="pie">Gracias por tu visita</div>
  </div>
</body>
</html>`;
}

export function mensajeWhatsApp(t: Ticket, enlace?: string) {
  return [
    `*Taquería* · Folio ${t.folio}`,
    `${titulo(t)} · ${t.estado === "cobrado" ? "Cobrado" : "Pedido abierto"}`,
    `Atendió: ${t.atendio ?? "—"}`,
    `Total: ${money(t.total)}`,
    enlace ? `Ticket PDF: ${enlace}` : null,
  ]
    .filter(Boolean)
    .join("\n");
}

// En la tableta: PDF real. En la web: el mismo ticket en HTML,
// porque no hay generador de PDF en el navegador.
export async function archivoParaEnvio(t: Ticket): Promise<Archivo> {
  if (Platform.OS === "web") {
    return {
      blob: new Blob([ticketHtml(t)], { type: "text/html;charset=utf-8" }),
      ext: "html",
      tipo: "text/html",
    };
  }
  const { uri } = await Print.printToFileAsync({ html: ticketHtml(t) });
  const blob = await (await fetch(uri)).blob();
  return { blob, ext: "pdf", tipo: "application/pdf", uri };
}

export async function subirTicket(t: Ticket, a: Archivo) {
  const path = `${t.negocioId}/folio-${t.folio}-${Date.now()}.${a.ext}`;

  const { error } = await supabase.storage
    .from("tickets")
    .upload(path, a.blob, { contentType: a.tipo });
  if (error) throw error;

  const { data, error: errEnlace } = await supabase.storage
    .from("tickets")
    .createSignedUrl(path, 60 * 60 * 24 * 7);
  if (errEnlace) throw errEnlace;

  return data.signedUrl;
}
