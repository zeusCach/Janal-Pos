declare const Deno: {
  env: { get: (name: string) => string | undefined };
  serve: (handler: (request: Request) => Promise<Response>) => void;
};

type Evento = {
  object?: string;
  entry?: { changes?: { field?: string; value?: {
    metadata?: { phone_number_id?: string };
    contacts?: { wa_id?: string; profile?: { name?: string } }[];
    messages?: { id?: string; from?: string; timestamp?: string; type?: string; text?: { body?: string } }[];
  } }[] }[];
};

async function firmaValida(raw: ArrayBuffer, firma: string, secreto: string) {
  if (!/^sha256=[a-f0-9]{64}$/i.test(firma)) return false;
  const bytes = Uint8Array.from(firma.slice(7).match(/../g)!, (hex) => parseInt(hex, 16));
  const key = await crypto.subtle.importKey(
    "raw", new TextEncoder().encode(secreto), { name: "HMAC", hash: "SHA-256" }, false, ["verify"],
  );
  return crypto.subtle.verify("HMAC", key, bytes, raw);
}

Deno.serve(async (request) => {
  if (request.method === "GET") {
    const query = new URL(request.url).searchParams;
    const token = Deno.env.get("WHATSAPP_VERIFY_TOKEN");
    const challenge = query.get("hub.challenge");
    return token && challenge && query.get("hub.mode") === "subscribe" && query.get("hub.verify_token") === token
      ? new Response(challenge)
      : new Response(null, { status: 403 });
  }
  if (request.method !== "POST") return new Response(null, { status: 405 });

  const secreto = Deno.env.get("WHATSAPP_APP_SECRET");
  const url = Deno.env.get("SUPABASE_URL");
  const key = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  if (!secreto || !url || !key) return new Response(null, { status: 503 });
  const raw = await request.arrayBuffer();
  if (!(await firmaValida(raw, request.headers.get("x-hub-signature-256") ?? "", secreto))) {
    return new Response(null, { status: 401 });
  }

  try {
    const evento = JSON.parse(new TextDecoder().decode(raw)) as Evento;
    if (evento.object !== "whatsapp_business_account") return new Response(null, { status: 200 });
    const headers = { apikey: key, Authorization: `Bearer ${key}` };
    const mensajes = new Map<string, {
      id: string; phone_number_id: string; telefono: string; nombre: string | null;
      mensaje: string; recibido_at: string;
    }>();

    for (const entrada of evento.entry ?? []) {
      for (const { field, value } of entrada.changes ?? []) {
        const phoneId = value?.metadata?.phone_number_id;
        if (field !== "messages" || !phoneId || !/^\d+$/.test(phoneId)) continue;
        for (const m of value?.messages ?? []) {
          const cuerpo = m.text?.body?.trim();
          const fecha = new Date(Number(m.timestamp) * 1000);
          if (m.type !== "text" || !m.id || !m.from || !cuerpo || !Number.isFinite(fecha.getTime())) continue;
          mensajes.set(m.id, {
            id: m.id,
            phone_number_id: phoneId,
            telefono: m.from,
            nombre: value?.contacts?.find((c) => c.wa_id === m.from)?.profile?.name ?? null,
            mensaje: cuerpo,
            recibido_at: fecha.toISOString(),
          });
        }
      }
    }
    if (!mensajes.size) return new Response(null, { status: 200 });

    const ids = [...new Set([...mensajes.values()].map((m) => m.phone_number_id))];
    const conexiones = await fetch(`${url}/rest/v1/whatsapp_conexiones?select=phone_number_id&phone_number_id=in.(${ids.join(",")})`, { headers });
    if (!conexiones.ok) return new Response(null, { status: 503 });
    const activos = new Set((await conexiones.json() as { phone_number_id: string }[]).map((c) => c.phone_number_id));
    const filas = [...mensajes.values()].filter((m) => activos.has(m.phone_number_id));
    if (!filas.length) return new Response(null, { status: 200 });

    const guardado = await fetch(`${url}/rest/v1/whatsapp_mensajes?on_conflict=id`, {
      method: "POST",
      headers: { ...headers, "Content-Type": "application/json", Prefer: "resolution=ignore-duplicates,return=minimal" },
      body: JSON.stringify(filas),
    });
    return new Response(null, { status: guardado.ok ? 200 : 503 });
  } catch {
    return new Response(null, { status: 503 });
  }
});
