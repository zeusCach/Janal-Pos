import type { Categoria, Producto } from "./tipos";

const normal = (s: string) =>
  s
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .trim();

// Busca por nombre de producto o de categoría, sin importar acentos ni mayúsculas.
// Sin texto, respeta la categoría activa. Con texto, busca en todo el catálogo.
export function buscarProductos(
  productos: Producto[],
  categorias: Categoria[],
  texto: string,
  categoriaActiva: string | null,
): Producto[] {
  const q = normal(texto);

  if (!q) {
    return productos.filter((p) => p.categoria_id === categoriaActiva);
  }

  const catPorId = new Map(categorias.map((c) => [c.id, normal(c.nombre)]));

  return productos.filter(
    (p) =>
      normal(p.nombre).includes(q) ||
      (catPorId.get(p.categoria_id) ?? "").includes(q),
  );
}
