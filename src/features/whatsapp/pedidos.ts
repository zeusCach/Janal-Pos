const campoDireccion = /^\s*(?:direcci[oó]n|domicilio)\s*:\s*(.+)$/i;
const direccionEnFrase = /(?:^|[\s,;])(?:(?:direcci[oó]n|domicilio)\s*:\s*|(?:(?:es|ser[ií]a)\s+)?(?:a|para)\s+domicilio\s*[,;:]?\s+(?=(?:calle|avenida|av\.?|colonia|col\.?|privada|fraccionamiento|fracc\.?)\s))(.+)$/i;
const lineaDireccion = /^\s*((?:calle|avenida|av\.?)\s+.*\d.*)$/i;

export function direccionWhatsapp(mensaje: string): string | undefined {
  for (const linea of mensaje.split(/\r?\n/)) {
    const direccion = (linea.match(campoDireccion) ?? linea.match(direccionEnFrase) ?? linea.match(lineaDireccion))?.[1].trim();
    if (direccion) return direccion;
  }
}

export function prepararMensajesWhatsapp(mensajes: { id: string; mensaje: string }[]) {
  const mensajesIds = mensajes.map((m) => m.id);
  return {
    mensajesIds,
    clave: `whatsapp-${[...mensajesIds].sort().join("|")}`,
    direccion: mensajes.map((m) => direccionWhatsapp(m.mensaje)).find(Boolean),
    texto: [...mensajes].reverse().map((m) => m.mensaje).join("\n"),
  };
}
