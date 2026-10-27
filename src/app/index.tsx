import { ModalCobro } from "@/components/ModalCobro";
import { ModalTicket } from "@/components/ModalTicket";
import {
  fetchCatalogo,
  fetchMesas,
  fetchNegocioId,
} from "@/features/catalogo/api";
import type { Carne, Mesa, Producto } from "@/features/catalogo/tipos";
import { useEmpleado } from "@/features/empleados/sesion";
import {
  cobrarPedido,
  fetchPedidosAbiertos,
  fetchTicket,
  guardarPedido,
  type Ticket,
} from "@/features/pedidos/api";
import { totalPedido } from "@/features/pedidos/calculos";
import { useCarrito } from "@/features/pedidos/carrito";
import { useRealtimeNegocio } from "@/features/realtime/useRealtimeNegocio";
import { colorHex, iconoDe } from "@/theme/colores";
import { tema } from "@/theme/tema";
import {
  IconCash,
  IconClock,
  IconLogout,
  IconMinus,
  IconPencil,
  IconPlus,
  IconShoppingBag,
  IconTrash,
} from "@tabler/icons-react-native";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useRouter } from "expo-router";
import { useEffect, useRef, useState } from "react";
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  Text,
  TextInput,
  View,
} from "react-native";

const ESTADO_COLOR: Record<string, string> = {
  libre: "#7CB342",
  ocupada: "#E0A030",
  por_cobrar: "#E5736F",
};

const firma = (lineas: unknown) => JSON.stringify(lineas);

const chip = (activo: boolean, acento: string = tema.acento) => ({
  flexDirection: "row" as const,
  alignItems: "center" as const,
  gap: 6,
  paddingVertical: 8,
  paddingHorizontal: 12,
  borderRadius: 8,
  borderWidth: 1,
  borderColor: activo ? acento : tema.borde,
  backgroundColor: activo ? acento : tema.superficie,
});

const txt = { color: tema.texto };

export default function Venta() {
  const qc = useQueryClient();
  const router = useRouter();
  const empleado = useEmpleado((s) => s.empleado);
  const salir = useEmpleado((s) => s.salir);
  const rol = empleado?.rol;
  const carrito = useCarrito();
  const [catId, setCatId] = useState<string | null>(null);
  const [pendiente, setPendiente] = useState<Producto | null>(null);
  const [editando, setEditando] = useState<string | null>(null);
  const [cobrando, setCobrando] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [cobroAbierto, setCobroAbierto] = useState(false);
  const [ticket, setTicket] = useState<Ticket | null>(null);

  const negocio = useQuery({ queryKey: ["negocio"], queryFn: fetchNegocioId });
  const negocioId = negocio.data ?? null;

  const catalogo = useQuery({
    queryKey: ["catalogo", negocioId],
    queryFn: () => fetchCatalogo(negocioId!),
    enabled: !!negocioId,
  });

  const mesas = useQuery({
    queryKey: ["mesas", negocioId],
    queryFn: () => fetchMesas(negocioId!),
    enabled: !!negocioId,
  });

  useRealtimeNegocio(negocioId);

  const abiertos = useQuery({
    queryKey: ["abiertos", negocioId],
    queryFn: () => fetchPedidosAbiertos(negocioId!),
    enabled: !!negocioId,
  });

  const ultimoGuardado = useRef<Record<string, string>>({});
  const timers = useRef<Record<string, ReturnType<typeof setTimeout>>>({});
  const lastSaveAt = useRef(0);

  // Sincroniza con el servidor sin pisar lo que estás editando
  useEffect(() => {
    if (!abiertos.data) return;
    const locales = carrito.pedidos;
    const remotos = new Set(abiertos.data.map((p) => p.clave));

    for (const p of abiertos.data) {
      const local = locales[p.clave];
      const pendiente =
        !!local && firma(local.lineas) !== ultimoGuardado.current[p.clave];
      if (pendiente) continue;
      ultimoGuardado.current[p.clave] = firma(p.lineas);
      carrito.hidratar([p]);
    }

    // Si otra caja cobró o canceló un pedido que tenías en memoria, lo quitamos
    for (const clave of Object.keys(locales)) {
      const local = locales[clave];
      const pendiente = firma(local.lineas) !== ultimoGuardado.current[clave];
      const yaGuardado = !!local.pedidoId;
      const datosPosterioresAlGuardado =
        (abiertos.dataUpdatedAt ?? 0) > lastSaveAt.current;
      if (
        yaGuardado &&
        !pendiente &&
        !remotos.has(clave) &&
        datosPosterioresAlGuardado
      ) {
        carrito.cerrar(clave);
      }
    }
  }, [abiertos.dataUpdatedAt]);

  // Guarda cambios locales con un pequeño retraso
  useEffect(() => {
    if (!negocioId || !empleado) return;
    Object.values(carrito.pedidos).forEach((p) => {
      const f = firma(p.lineas);
      if (ultimoGuardado.current[p.clave] === f) return;
      clearTimeout(timers.current[p.clave]);
      timers.current[p.clave] = setTimeout(async () => {
        try {
          const id = await guardarPedido(negocioId, p, {
            id: empleado.id,
            pin: empleado.pin,
          });
          ultimoGuardado.current[p.clave] = f;
          lastSaveAt.current = Date.now();
          if (id && !p.pedidoId) carrito.setPedidoId(p.clave, id);
          qc.invalidateQueries({ queryKey: ["mesas", negocioId] });
          qc.invalidateQueries({ queryKey: ["abiertos", negocioId] });
        } catch (e) {
          setError(
            e instanceof Error
              ? e.message
              : "No se pudo guardar el pedido. Revisa la conexión.",
          );
        }
      }, 400);
    });
  }, [carrito.pedidos, negocioId, empleado]);
  if (negocio.isLoading || catalogo.isLoading || mesas.isLoading)
    return <Centro />;
  if (!negocioId) {
    return (
      <Mensaje texto="Tu usuario no tiene negocio asignado. Revisa la tabla negocio_usuarios." />
    );
  }
  if (catalogo.error || mesas.error) {
    return (
      <Mensaje texto="No se pudo cargar el catálogo. Revisa la conexión." />
    );
  }

  const { categorias, productos, carnes } = catalogo.data!;
  const categoriaActiva = catId ?? categorias[0]?.id;
  const productosVisibles = productos.filter(
    (p) => p.categoria_id === categoriaActiva,
  );
  const pedido = carrito.activa ? carrito.pedidos[carrito.activa] : null;
  const total = totalPedido(pedido?.lineas ?? []);

  function agregarLinea(p: Producto, carne: Carne | null) {
    const cat = categorias.find((c) => c.id === p.categoria_id);
    carrito.agregar({
      productoId: p.id,
      nombre: carne ? `${p.nombre} (${carne.nombre})` : p.nombre,
      color: cat?.color ?? "c-gray",
      icono: cat?.icono ?? null,
      precioUnitario: Number(p.precio) + Number(carne?.precio_extra ?? 0),
      carneId: carne?.id ?? null,
    });
    setPendiente(null);
  }

  function tocarProducto(p: Producto) {
    if (!pedido) return;
    if (p.pide_carne) return setPendiente(p);
    agregarLinea(p, null);
  }

  async function cobrar(
    metodo: "efectivo" | "tarjeta" | "transferencia",
    recibido: number | null,
    propina: number,
  ) {
    if (!pedido || !pedido.lineas.length || !negocioId || !empleado) return;
    setCobrando(true);
    setError(null);
    try {
      clearTimeout(timers.current[pedido.clave]);
      const res = await cobrarPedido(
        negocioId,
        pedido,
        metodo,
        recibido,
        { id: empleado.id, pin: empleado.pin },
        propina,
      );

      carrito.cerrar(pedido.clave);
      setPendiente(null);
      setCobroAbierto(false);
      qc.invalidateQueries({ queryKey: ["mesas", negocioId] });
      qc.invalidateQueries({ queryKey: ["abiertos", negocioId] });

      try {
        setTicket(await fetchTicket(res.pedido_id));
      } catch {
        setError("Cobro guardado, pero no se pudo cargar el ticket.");
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : "No se pudo cobrar");
    } finally {
      setCobrando(false);
    }
  }
  return (
    <View
      style={{
        flex: 1,
        flexDirection: "row",
        gap: 12,
        padding: 12,
        backgroundColor: tema.fondo,
      }}
    >
      {/* CATÁLOGO */}
      <View style={{ flex: 1, gap: 10 }}>
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          style={{ flexGrow: 0 }}
          contentContainerStyle={{ gap: 6 }}
        >
          {categorias.map((c) => {
            const Icono = iconoDe(c.icono);
            const activa = c.id === categoriaActiva;
            const color = colorHex(c.color);
            return (
              <Pressable
                key={c.id}
                onPress={() => {
                  setCatId(c.id);
                  setPendiente(null);
                }}
                style={chip(activa, color)}
              >
                <Icono size={16} color={activa ? "#fff" : color} />
                <Text
                  style={{ color: activa ? "#fff" : tema.texto, fontSize: 14 }}
                >
                  {c.nombre}
                </Text>
              </Pressable>
            );
          })}
        </ScrollView>

        {pendiente && (
          <View
            style={{
              gap: 8,
              padding: 12,
              borderRadius: 10,
              borderWidth: 1,
              borderColor: tema.borde,
              backgroundColor: tema.superficie2,
            }}
          >
            <Text style={{ ...txt, fontSize: 14 }}>
              Elige la carne para {pendiente.nombre}
            </Text>
            <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 6 }}>
              {carnes.map((c) => (
                <Pressable
                  key={c.id}
                  onPress={() => agregarLinea(pendiente, c)}
                  style={chip(false, "#BA7517")}
                >
                  <Text style={{ ...txt, fontSize: 14 }}>
                    {c.nombre}
                    {Number(c.precio_extra) > 0
                      ? ` +$${Number(c.precio_extra)}`
                      : ""}
                  </Text>
                </Pressable>
              ))}
              <Pressable onPress={() => setPendiente(null)} style={chip(false)}>
                <Text style={{ ...txt, fontSize: 14 }}>Cancelar</Text>
              </Pressable>
            </View>
          </View>
        )}

        <ScrollView
          style={{ flex: 1 }}
          contentContainerStyle={{
            flexDirection: "row",
            flexWrap: "wrap",
            gap: 8,
            alignContent: "flex-start",
          }}
        >
          {productosVisibles.map((p) => {
            const cat = categorias.find((c) => c.id === p.categoria_id);
            const color = colorHex(cat?.color ?? "c-gray");
            const Icono = iconoDe(cat?.icono ?? null);
            return (
              <Pressable
                key={p.id}
                onPress={() => tocarProducto(p)}
                disabled={!pedido}
                style={{
                  width: 150,
                  minHeight: 88,
                  padding: 12,
                  gap: 6,
                  borderRadius: 10,
                  borderWidth: 1,
                  borderColor: tema.borde,
                  borderLeftWidth: 4,
                  borderLeftColor: color,
                  backgroundColor: tema.superficie,
                  opacity: pedido ? 1 : 0.4,
                }}
              >
                <Icono size={20} color={color} />
                <Text style={{ ...txt, fontSize: 14, fontWeight: "500" }}>
                  {p.nombre}
                </Text>
                <Text style={{ color: tema.textoSec, fontSize: 13 }}>
                  ${Number(p.precio)}
                </Text>
              </Pressable>
            );
          })}
        </ScrollView>
      </View>

      {/* MESAS */}
      <View style={{ width: 240, gap: 8 }}>
        <View style={{ flexDirection: "row", gap: 6 }}>
          <Pressable
            onPress={() => router.push("/caja")}
            style={[chip(false), { flex: 1, justifyContent: "center" }]}
          >
            <IconClock size={16} color={tema.texto} />
            <Text style={{ color: tema.texto, fontSize: 14 }}>Caja</Text>
          </Pressable>
          <Pressable
            onPress={() => {
              salir();
              router.replace("/acceso");
            }}
            style={[chip(false), { flex: 1, justifyContent: "center" }]}
          >
            <IconLogout size={16} color={tema.texto} />
            <Text style={{ color: tema.texto, fontSize: 14 }}>Salir</Text>
          </Pressable>
        </View>

        <Pressable
          onPress={() => {
            carrito.abrir({ tipo: "llevar" });
            setPendiente(null);
          }}
          style={[
            chip(pedido?.tipo === "llevar", "#3B8F7A"),
            { justifyContent: "center" },
          ]}
        >
          <IconShoppingBag
            size={16}
            color={pedido?.tipo === "llevar" ? "#fff" : "#3B8F7A"}
          />
          <Text
            style={{
              fontSize: 14,
              color: pedido?.tipo === "llevar" ? "#fff" : tema.texto,
            }}
          >
            Para llevar
          </Text>
        </Pressable>

        <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 6 }}>
          {(mesas.data ?? []).map((m: Mesa) => {
            const activa = pedido?.tipo === "mesa" && pedido.mesaId === m.id;
            return (
              <Pressable
                key={m.id}
                onPress={() => {
                  carrito.abrir({
                    tipo: "mesa",
                    mesaId: m.id,
                    mesaNumero: m.numero,
                  });
                  setPendiente(null);
                }}
                style={{
                  width: "31%",
                  paddingVertical: 12,
                  alignItems: "center",
                  gap: 4,
                  borderRadius: 8,
                  borderWidth: 1,
                  borderColor: activa ? tema.acento : tema.borde,
                  backgroundColor: activa ? tema.acentoSuave : tema.superficie,
                }}
              >
                <Text style={{ ...txt, fontSize: 16, fontWeight: "500" }}>
                  {m.numero}
                </Text>
                <View
                  style={{
                    width: 8,
                    height: 8,
                    borderRadius: 4,
                    backgroundColor: ESTADO_COLOR[m.estado],
                  }}
                />
              </Pressable>
            );
          })}
        </View>
      </View>

      {/* PEDIDO */}
      <View
        style={{
          width: 300,
          padding: 12,
          gap: 8,
          borderRadius: 12,
          borderWidth: 1,
          borderColor: tema.borde,
          backgroundColor: tema.superficie,
        }}
      >
        <View
          style={{
            flexDirection: "row",
            justifyContent: "space-between",
            alignItems: "center",
          }}
        >
          <Text style={{ ...txt, fontSize: 16, fontWeight: "500" }}>
            {!pedido
              ? "Sin pedido"
              : pedido.tipo === "mesa"
                ? `Mesa ${pedido.mesaNumero}`
                : "Para llevar"}
          </Text>
          {pedido && (
            <Pressable
              onPress={() => carrito.limpiar()}
              accessibilityLabel="Limpiar pedido"
            >
              <IconTrash size={18} color={tema.peligro} />
            </Pressable>
          )}
        </View>

        <ScrollView style={{ flex: 1 }}>
          <View style={{ gap: 6 }}>
            {!pedido?.lineas.length && (
              <Text style={{ color: tema.textoMuted, fontSize: 13 }}>
                {pedido
                  ? "Toca un producto para agregarlo"
                  : "Elige mesa o para llevar"}
              </Text>
            )}
            {pedido?.lineas.map((l) => (
              <View
                key={l.key}
                style={{
                  padding: 8,
                  gap: 6,
                  borderRadius: 8,
                  backgroundColor: tema.superficie2,
                  borderLeftWidth: 4,
                  borderLeftColor: colorHex(l.color),
                }}
              >
                <View
                  style={{ flexDirection: "row", alignItems: "center", gap: 6 }}
                >
                  <View style={{ flex: 1 }}>
                    <Text style={{ ...txt, fontSize: 14 }}>{l.nombre}</Text>
                    <Text style={{ color: tema.textoSec, fontSize: 12 }}>
                      ${l.precioUnitario} c/u
                    </Text>
                  </View>
                  <Pressable
                    onPress={() => carrito.cambiarCantidad(l.key, -1)}
                    style={chip(false)}
                  >
                    <IconMinus size={14} color={tema.texto} />
                  </Pressable>
                  <Text style={{ ...txt, minWidth: 18, textAlign: "center" }}>
                    {l.cantidad}
                  </Text>
                  <Pressable
                    onPress={() => carrito.cambiarCantidad(l.key, 1)}
                    style={chip(false)}
                  >
                    <IconPlus size={14} color={tema.texto} />
                  </Pressable>
                  <Pressable
                    onPress={() =>
                      setEditando(editando === l.key ? null : l.key)
                    }
                    accessibilityLabel="Agregar comentario"
                  >
                    <IconPencil size={16} color={tema.textoSec} />
                  </Pressable>
                </View>

                {editando === l.key ? (
                  <TextInput
                    autoFocus
                    placeholder="Ej. sin cebolla"
                    placeholderTextColor={tema.textoMuted}
                    value={l.comentario}
                    onChangeText={(t) => carrito.comentar(l.key, t)}
                    onBlur={() => setEditando(null)}
                    style={{
                      borderWidth: 1,
                      borderColor: tema.borde,
                      borderRadius: 6,
                      padding: 6,
                      fontSize: 13,
                      color: tema.texto,
                      backgroundColor: tema.fondo,
                    }}
                  />
                ) : l.comentario ? (
                  <Text style={{ color: tema.textoSec, fontSize: 12 }}>
                    {l.comentario}
                  </Text>
                ) : null}
              </View>
            ))}
          </View>
        </ScrollView>

        {error && (
          <Text style={{ color: tema.peligro, fontSize: 13 }}>{error}</Text>
        )}

        <View
          style={{
            borderTopWidth: 1,
            borderColor: tema.borde,
            paddingTop: 8,
            flexDirection: "row",
            justifyContent: "space-between",
          }}
        >
          <Text style={{ ...txt, fontSize: 18, fontWeight: "500" }}>Total</Text>
          <Text style={{ ...txt, fontSize: 18, fontWeight: "500" }}>
            ${total.toFixed(2)}
          </Text>
        </View>

        {rol !== "cocinero" && (
          <Pressable
            onPress={() => setCobroAbierto(true)}
            disabled={!pedido?.lineas.length || cobrando}
            style={{
              flexDirection: "row",
              justifyContent: "center",
              alignItems: "center",
              gap: 8,
              padding: 14,
              borderRadius: 10,
              backgroundColor: tema.acento,
              opacity: !pedido?.lineas.length ? 0.4 : 1,
            }}
          >
            {cobrando ? (
              <ActivityIndicator color="#fff" />
            ) : (
              <>
                <IconCash size={18} color="#fff" />
                <Text style={{ color: "#fff", fontSize: 16 }}>Cobrar</Text>
              </>
            )}
          </Pressable>
        )}
      </View>

      <ModalCobro
        visible={cobroAbierto}
        total={total}
        cobrando={cobrando}
        error={error}
        onCobrar={cobrar}
        onClose={() => setCobroAbierto(false)}
      />
      <ModalTicket ticket={ticket} onClose={() => setTicket(null)} />
    </View>
  );
}

function Centro() {
  return (
    <View
      style={{
        flex: 1,
        justifyContent: "center",
        alignItems: "center",
        backgroundColor: tema.fondo,
      }}
    >
      <ActivityIndicator color={tema.texto} />
    </View>
  );
}

function Mensaje({ texto }: { texto: string }) {
  return (
    <View
      style={{
        flex: 1,
        justifyContent: "center",
        alignItems: "center",
        padding: 24,
        backgroundColor: tema.fondo,
      }}
    >
      <Text style={{ ...txt, fontSize: 15, textAlign: "center" }}>{texto}</Text>
    </View>
  );
}
