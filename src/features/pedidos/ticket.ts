import type { Ticket } from "./api";

const money = (n: number) => `$${Number(n).toFixed(2)}`;

// Texto para WhatsApp (*negritas*)
export function ticketTexto(t: Ticket, negocio = "Taquería") {
  const lineas = t.items.flatMap((i) => {
    const base = `${i.cantidad} x ${i.nombre}  ${money(i.precio * i.cantidad)}`;
    return i.comentario ? [base, `   * ${i.comentario}`] : [base];
  });

  return [
    `*${negocio}*`,
    `Folio ${t.folio} · ${t.tipo === "mesa" ? `Mesa ${t.mesaNumero}` : "Para llevar"}`,
    t.fecha,
    "------------------------",
    ...lineas,
    "------------------------",
    `*Total: ${money(t.total)}*`,
    t.metodo ? `Pago: ${t.metodo}` : null,
    t.metodo === "efectivo"
      ? `Recibido ${money(t.recibido ?? 0)} · Cambio ${money(t.cambio ?? 0)}`
      : null,
    "",
    "Gracias por tu visita",
  ]
    .filter((l): l is string => l !== null)
    .join("\n");
}

// HTML para impresora térmica o diálogo de impresión
export function ticketHtml(t: Ticket, negocio = "Taquería") {
  const filas = t.items
    .map(
      (i) => `
      <tr>
        <td>${i.cantidad} x ${i.nombre}${i.comentario ? `<br><small>* ${i.comentario}</small>` : ""}</td>
        <td style="text-align:right">${money(i.precio * i.cantidad)}</td>
      </tr>`,
    )
    .join("");

  return `
  <html>
    <body style="font-family: monospace; width: 280px; font-size: 12px; margin: 8px;">
      <h3 style="text-align:center; margin: 0;">${negocio}</h3>
      <p style="text-align:center; margin: 4px 0;">
        Folio ${t.folio} · ${t.tipo === "mesa" ? `Mesa ${t.mesaNumero}` : "Para llevar"}<br>${t.fecha}
      </p>
      <table style="width:100%; border-collapse: collapse;">${filas}</table>
      <hr>
      <p style="text-align:right; font-size:14px;"><b>Total ${money(t.total)}</b></p>
      ${t.metodo ? `<p style="margin:0;">Pago: ${t.metodo}</p>` : ""}
      ${
        t.metodo === "efectivo"
          ? `<p style="margin:0;">Recibido ${money(t.recibido ?? 0)} · Cambio ${money(t.cambio ?? 0)}</p>`
          : ""
      }
      <p style="text-align:center; margin-top: 12px;">Gracias por tu visita</p>
    </body>
  </html>`;
}
