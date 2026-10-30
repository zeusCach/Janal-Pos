import { supabase } from "@/lib/supabase";

// Sube el logo a la carpeta del negocio y guarda la URL pública
export async function subirLogo(
  negocioId: string,
  dueno: { id: string; pin: string },
  archivo: Blob,
  extension: string,
) {
  const path = `${negocioId}/logo-${Date.now()}.${extension}`;

  const { error } = await supabase.storage
    .from("logos")
    .upload(path, archivo, {
      contentType: archivo.type || "image/png",
      upsert: false,
    });
  if (error) throw error;

  const { data } = supabase.storage.from("logos").getPublicUrl(path);

  const { data: r, error: errRpc } = await supabase.rpc(
    "actualizar_logo_negocio",
    {
      p_negocio: negocioId,
      p_dueno: dueno.id,
      p_pin: dueno.pin,
      p_url: data.publicUrl,
    },
  );
  if (errRpc) throw errRpc;

  const res = r as { ok: boolean; error?: string };
  if (!res.ok) throw new Error(res.error ?? "No se pudo guardar el logo");
  return data.publicUrl;
}

export async function quitarLogo(
  negocioId: string,
  dueno: { id: string; pin: string },
) {
  const { data, error } = await supabase.rpc("actualizar_logo_negocio", {
    p_negocio: negocioId,
    p_dueno: dueno.id,
    p_pin: dueno.pin,
    p_url: "",
  });
  if (error) throw error;
  const res = data as { ok: boolean; error?: string };
  if (!res.ok) throw new Error(res.error ?? "No se pudo quitar el logo");
}
