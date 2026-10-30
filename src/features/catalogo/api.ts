import { supabase } from "@/lib/supabase";
import type { Carne, Categoria, Mesa, Producto } from "./tipos";

export async function fetchNegocioId(): Promise<string | null> {
  const { data, error } = await supabase
    .from("negocios")
    .select("id")
    .limit(1)
    .maybeSingle();
  if (error) throw error;
  return data?.id ?? null;
}

export async function fetchCatalogo(negocioId: string) {
  const [categorias, productos, carnes] = await Promise.all([
    supabase
      .from("categorias")
      .select("id, nombre, color, icono, orden")
      .eq("negocio_id", negocioId)
      .eq("activo", true)
      .order("orden"),
    supabase
      .from("productos")
      .select("id, categoria_id, nombre, precio, pide_carne, orden")
      .eq("negocio_id", negocioId)
      .eq("activo", true)
      .order("orden"),
    supabase
      .from("carnes")
      .select("id, nombre, precio_extra")
      .eq("negocio_id", negocioId)
      .eq("disponible", true)
      .order("nombre"),
  ]);

  for (const r of [categorias, productos, carnes]) {
    if (r.error) throw r.error;
  }

  return {
    categorias: (categorias.data ?? []) as Categoria[],
    productos: (productos.data ?? []) as Producto[],
    carnes: (carnes.data ?? []) as Carne[],
  };
}

export async function fetchMesas(negocioId: string) {
  const { data, error } = await supabase
    .from("mesas")
    .select("id, numero, estado")
    .eq("negocio_id", negocioId)
    .order("numero");
  if (error) throw error;
  return (data ?? []) as Mesa[];
}

export async function fetchLogoNegocio(
  negocioId: string,
): Promise<string | null> {
  const { data, error } = await supabase
    .from("negocios")
    .select("logo_url")
    .eq("id", negocioId)
    .single();
  if (error) throw error;
  return (data?.logo_url as string | null) ?? null;
}
