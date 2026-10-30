import {
    fetchCatalogo,
    fetchMesas,
    fetchNegocioId,
} from "@/features/catalogo/api";
import { buscarProductos } from "@/features/catalogo/buscar";
import type { Carne, Mesa, Producto } from "@/features/catalogo/tipos";
import { useEmpleado } from "@/features/empleados/sesion";
import {
    enviarComanda,
    fetchPedidosAbiertos,
    guardarPedido,
    pasarACaja,
} from "@/features/pedidos/api";
import { totalPedido } from "@/features/pedidos/calculos";
import { useCarrito } from "@/features/pedidos/carrito";
import { useRealtimeNegocio } from "@/features/realtime/useRealtimeNegocio";
import { supabase } from "@/lib/supabase";
import { colorHex, iconoDe } from "@/theme/colores";
import { tema } from "@/theme/tema";
import {
    IconCash,
    IconLogout,
    IconMinus,
    IconPlus,
    IconToolsKitchen2,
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
  libre: "#3FB27F",
  ocupada: "#E0A030",
  por_cobrar: "#E5736F",
};

type Atencion = Record<string, { porId: string | null; nombre: string }>;

// Quién tiene abierta cada mesa, para bloquear mesas de otro mesero
async function fetchAtencion(negocioId: string): Promise<Atencion> {
  const { data, error } = await supabase
    .from("pedidos")
    .select("mesa_id, abierto_por, empleados!pedidos_abierto_por_fkey(nombre)")
    .eq("negocio_id", negocioId)
    .eq("estado", "abierto")
    .eq("tipo", "mesa");
  if (error) throw error;

  return Object.fromEntries(
    (data ?? []).map((p: any) => [
      p.mesa_id,
      { porId: p.abierto_por, nombre: p.empleados?.nombre ?? "—" },
    ]),
  );
}

const firma = (lineas: unknown) => JSON.stringify(lineas);

export default function Comandero() {
  const router = useRouter();
  const qc = useQueryClient();
  const empleado = useEmpleado((s) => s.empleado);
  const salir = useEmpleado((s) => s.salir);
  const carrito = useCarrito();

  const [mesaSel, setMesaSel] = useState<Mesa | null>(null);
  const [llevarSel, setLlevarSel] = useState(false);
  const [catId, setCatId] = useState<string | null>(null);
  const [busqueda, setBusqueda] = useState("");
  const [pendiente, setPendiente] = useState<Producto | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [aviso, setAviso] = useState<string | null>(null);

  const ultimoGuardado = useRef<Record<string, string>>({});
  const timers = useRef<Record<string, ReturnType<typeof setTimeout>>>({});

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
  const abiertos = useQuery({
    queryKey: ["abiertos", negocioId],
    queryFn: () => fetchPedidosAbiertos(negocioId!),
    enabled: !!negocioId,
  });
  const atencion = useQuery({
    queryKey: ["atencion", negocioId],
    queryFn: () => fetchAtencion(negocioId!),
    enabled: !!negocioId,
  });

  useRealtimeNegocio(negocioId);

  const pedido = carrito.activa ? carrito.pedidos[carrito.activa] : null;
  const sinEnviar =
    pedido?.lineas.filter((l) => !l.enviada && !l.anulada).length ?? 0;
  const total = totalPedido(pedido?.lineas ?? []);

  // Mesa de otro mesero: solo lectura, salvo para el dueño
  const duenaDeMesa = mesaSel ? atencion.data?.[mesaSel.id] : undefined;
  const bloqueada =
    !!duenaDeMesa &&
    duenaDeMesa.porId !== empleado?.id &&
    empleado?.rol !== "dueno";

  function elegirMesa(m: Mesa) {
    setError(null);
    setAviso(null);
    setPendiente(null);
    setLlevarSel(false);
    // Carga la cuenta existente antes de abrirla, para no perder productos ya enviados
    const existente = abiertos.data?.find((p) => p.clave === `mesa-${m.id}`);
    if (existente) {
      ultimoGuardado.current[existente.clave] = firma(existente.lineas);
      carrito.hidratar([existente]);
    }
    carrito.abrir({ tipo: "mesa", mesaId: m.id, mesaNumero: m.numero });
    setMesaSel(m);
  }

  function elegirLlevar() {
    setError(null);
    setAviso(null);
    setPendiente(null);
    setMesaSel(null);
    setLlevarSel(true);
    carrito.abrir({ tipo: "llevar" });
  }

  // Guarda cambios con un pequeño retraso, con el PIN de quien comanda
  useEffect(() => {
    if (!negocioId || !empleado || !pedido || bloqueada) return;
    const clave = pedido.clave;
    const f = firma(pedido.lineas);
    if (ultimoGuardado.current[clave] === f) return;

    clearTimeout(timers.current[clave]);
    timers.current[clave] = setTimeout(async () => {
      try {
        const id = await guardarPedido(negocioId, pedido, {
          id: empleado.id,
          pin: empleado.pin,
        });
        ultimoGuardado.current[clave] = f;
        if (id && id !== pedido.pedidoId) carrito.setPedidoId(clave, id);
        qc.invalidateQueries({ queryKey: ["mesas", negocioId] });
        qc.invalidateQueries({ queryKey: ["abiertos", negocioId] });
        qc.invalidateQueries({ queryKey: ["atencion", negocioId] });
      } catch (e) {
        setError(e instanceof Error ? e.message : "No se pudo guardar");
      }
    }, 400);
  }, [carrito.pedidos, negocioId, empleado, bloqueada]);

  function agregar(p: Producto, carne: Carne | null) {
    if (!pedido || bloqueada) return;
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

  function tocar(p: Producto) {
    if (p.pide_carne) return setPendiente(p);
    agregar(p, null);
  }

  async function enviar() {
    if (!pedido || !negocioId || !empleado || sinEnviar === 0) return;
    setBusy(true);
    setError(null);
    setAviso(null);
    try {
      const cred = { id: empleado.id, pin: empleado.pin };
      const id = await guardarPedido(negocioId, pedido, cred);
      const pedidoId = id ?? pedido.pedidoId;
      if (!pedidoId) throw new Error("No se pudo crear la cuenta");
      const r = await enviarComanda(negocioId, pedidoId, cred);
      ultimoGuardado.current[pedido.clave] = firma(pedido.lineas);
      setAviso(`Comanda #${r.comanda} enviada a cocina`);
      qc.invalidateQueries({ queryKey: ["abiertos", negocioId] });
      qc.invalidateQueries({ queryKey: ["mesas", negocioId] });
      qc.invalidateQueries({ queryKey: ["atencion", negocioId] });
    } catch (e) {
      setError(e instanceof Error ? e.message : "No se pudo enviar a cocina");
    } finally {
      setBusy(false);
    }
  }

  async function pasar() {
    if (!pedido?.pedidoId || !negocioId || !empleado) return;
    setBusy(true);
    setError(null);
    try {
      await pasarACaja(negocioId, pedido.pedidoId, {
        id: empleado.id,
        pin: empleado.pin,
      });
      carrito.cerrar(pedido.clave);
      setMesaSel(null);
      setLlevarSel(false);
      setAviso("Cuenta enviada a caja");
      qc.invalidateQueries({ queryKey: ["mesas", negocioId] });
      qc.invalidateQueries({ queryKey: ["abiertos", negocioId] });
      qc.invalidateQueries({ queryKey: ["atencion", negocioId] });
    } catch (e) {
      setError(e instanceof Error ? e.message : "No se pudo pasar la cuenta");
    } finally {
      setBusy(false);
    }
  }

  if (negocio.isLoading || catalogo.isLoading || mesas.isLoading) {
    return (
      <View
        style={{
          flex: 1,
          justifyContent: "center",
          backgroundColor: tema.fondo,
        }}
      >
        <ActivityIndicator color={tema.textoSec} />
      </View>
    );
  }
  if (!negocioId || !catalogo.data) {
    return (
      <View
        style={{
          flex: 1,
          justifyContent: "center",
          padding: 24,
          backgroundColor: tema.fondo,
        }}
      >
        <Text style={{ color: tema.texto, textAlign: "center" }}>
          No se pudo cargar el menú. Revisa la conexión.
        </Text>
      </View>
    );
  }

  const { categorias, productos, carnes } = catalogo.data;
  const categoriaActiva = catId ?? categorias[0]?.id;
  const productosVisibles = buscarProductos(
    productos,
    categorias,
    busqueda,
    categoriaActiva,
  );
  const seleccionado = mesaSel || llevarSel;

  return (
    <View style={{ flex: 1, backgroundColor: tema.fondo }}>
      {/* Barra */}
      <View
        style={{
          flexDirection: "row",
          alignItems: "center",
          justifyContent: "space-between",
          paddingHorizontal: 16,
          paddingVertical: 10,
          borderBottomWidth: 1,
          borderColor: tema.borde,
        }}
      >
        <View>
          <Text style={{ color: tema.texto, fontSize: 15, fontWeight: "600" }}>
            {empleado?.nombre}
          </Text>
          <Text style={{ color: tema.textoSec, fontSize: 12 }}>
            {seleccionado
              ? mesaSel
                ? `Mesa ${mesaSel.numero}`
                : "Para llevar"
              : "Elige una mesa"}
          </Text>
        </View>
        <Pressable
          onPress={() => {
            salir();
            router.replace("/acceso");
          }}
          style={{
            flexDirection: "row",
            alignItems: "center",
            gap: 6,
            padding: 8,
          }}
        >
          <IconLogout size={16} color={tema.textoSec} />
          <Text style={{ color: tema.textoSec, fontSize: 13 }}>Salir</Text>
        </Pressable>
      </View>

      {!seleccionado ? (
        /* MESAS */
        <ScrollView contentContainerStyle={{ padding: 12, gap: 12 }}>
          <Pressable
            onPress={elegirLlevar}
            style={{
              padding: 14,
              borderRadius: 14,
              borderWidth: 1,
              borderColor: tema.borde,
              backgroundColor: tema.superficie,
            }}
          >
            <Text
              style={{ color: tema.texto, fontSize: 15, fontWeight: "500" }}
            >
              Para llevar
            </Text>
          </Pressable>

          <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 10 }}>
            {(mesas.data ?? []).map((m) => {
              const at = atencion.data?.[m.id];
              return (
                <Pressable
                  key={m.id}
                  onPress={() => elegirMesa(m)}
                  style={{
                    width: "31%",
                    minHeight: 84,
                    padding: 10,
                    gap: 4,
                    borderRadius: 14,
                    borderWidth: 1,
                    borderColor: tema.borde,
                    backgroundColor: tema.superficie,
                  }}
                >
                  <View
                    style={{
                      flexDirection: "row",
                      justifyContent: "space-between",
                    }}
                  >
                    <Text
                      style={{
                        color: tema.texto,
                        fontSize: 18,
                        fontWeight: "600",
                      }}
                    >
                      {m.numero}
                    </Text>
                    <View
                      style={{
                        width: 8,
                        height: 8,
                        borderRadius: 4,
                        marginTop: 6,
                        backgroundColor:
                          ESTADO_COLOR[m.estado] ?? tema.textoMuted,
                      }}
                    />
                  </View>
                  {at && (
                    <Text
                      numberOfLines={1}
                      style={{ color: tema.textoSec, fontSize: 11 }}
                    >
                      {at.nombre}
                    </Text>
                  )}
                </Pressable>
              );
            })}
          </View>
        </ScrollView>
      ) : (
        /* COMANDA */
        <View style={{ flex: 1 }}>
          <Pressable
            onPress={() => {
              setMesaSel(null);
              setLlevarSel(false);
              setPendiente(null);
            }}
            style={{
              flexDirection: "row",
              alignItems: "center",
              gap: 6,
              padding: 12,
            }}
          >
            <Text style={{ color: tema.acento, fontSize: 14 }}>← Mesas</Text>
          </Pressable>

          {bloqueada && (
            <View
              style={{
                marginHorizontal: 12,
                padding: 12,
                borderRadius: 12,
                backgroundColor: "#3A2A2C",
              }}
            >
              <Text style={{ color: tema.peligro, fontSize: 13 }}>
                La atiende {duenaDeMesa?.nombre}. Solo puede modificarla quien
                la abrió.
              </Text>
            </View>
          )}

          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            style={{ flexGrow: 0 }}
            contentContainerStyle={{ paddingHorizontal: 12, gap: 8 }}
          >
            {categorias.map((c) => {
              const activa = c.id === categoriaActiva;
              const color = colorHex(c.color);
              const Icono = iconoDe(c.icono);
              return (
                <Pressable
                  key={c.id}
                  onPress={() => {
                    setCatId(c.id);
                    setPendiente(null);
                  }}
                  style={{
                    flexDirection: "row",
                    alignItems: "center",
                    gap: 6,
                    paddingVertical: 8,
                    paddingHorizontal: 12,
                    borderRadius: 10,
                    borderWidth: 1,
                    borderColor: activa ? color : tema.borde,
                    backgroundColor: activa ? color : tema.superficie,
                  }}
                >
                  <Icono size={14} color={activa ? "#fff" : color} />
                  <Text
                    style={{
                      color: activa ? "#fff" : tema.texto,
                      fontSize: 13,
                    }}
                  >
                    {c.nombre}
                  </Text>
                </Pressable>
              );
            })}
          </ScrollView>

          <TextInput
            value={busqueda}
            onChangeText={setBusqueda}
            placeholder="Buscar producto"
            placeholderTextColor={tema.textoMuted}
            editable={!bloqueada}
            style={{
              marginHorizontal: 12,
              marginTop: 10,
              padding: 10,
              borderRadius: 10,
              fontSize: 14,
              color: tema.texto,
              backgroundColor: tema.superficie,
              borderWidth: 1,
              borderColor: tema.borde,
            }}
          />

          {pendiente && (
            <View
              style={{
                margin: 12,
                padding: 12,
                gap: 10,
                borderRadius: 12,
                backgroundColor: tema.superficie,
              }}
            >
              <Text style={{ color: tema.texto, fontSize: 14 }}>
                Carne para {pendiente.nombre}
              </Text>
              <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 6 }}>
                {carnes.map((c) => (
                  <Pressable
                    key={c.id}
                    onPress={() => agregar(pendiente, c)}
                    style={{
                      paddingVertical: 8,
                      paddingHorizontal: 12,
                      borderRadius: 10,
                      backgroundColor: tema.superficie2,
                    }}
                  >
                    <Text style={{ color: tema.texto, fontSize: 13 }}>
                      {c.nombre}
                    </Text>
                  </Pressable>
                ))}
                <Pressable
                  onPress={() => setPendiente(null)}
                  style={{ padding: 8 }}
                >
                  <Text style={{ color: tema.textoSec, fontSize: 13 }}>
                    Cancelar
                  </Text>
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
              padding: 12,
            }}
          >
            {productosVisibles.map((p) => {
              const cat = categorias.find((c) => c.id === p.categoria_id);
              const color = colorHex(cat?.color ?? "c-gray");
              return (
                <Pressable
                  key={p.id}
                  onPress={() => tocar(p)}
                  disabled={bloqueada}
                  style={{
                    width: "48%",
                    padding: 12,
                    gap: 4,
                    borderRadius: 12,
                    borderWidth: 1,
                    borderColor: tema.borde,
                    borderLeftWidth: 4,
                    borderLeftColor: color,
                    backgroundColor: tema.superficie,
                    opacity: bloqueada ? 0.4 : 1,
                  }}
                >
                  <Text
                    numberOfLines={2}
                    style={{
                      color: tema.texto,
                      fontSize: 14,
                      fontWeight: "500",
                    }}
                  >
                    {p.nombre}
                  </Text>
                  <Text style={{ color: tema.textoSec, fontSize: 12 }}>
                    ${Number(p.precio)}
                  </Text>
                </Pressable>
              );
            })}
          </ScrollView>

          {/* Pedido */}
          <View
            style={{
              padding: 12,
              gap: 8,
              borderTopWidth: 1,
              borderColor: tema.borde,
              backgroundColor: tema.superficie,
              maxHeight: 300,
            }}
          >
            <ScrollView style={{ maxHeight: 140 }}>
              {!pedido?.lineas.length && (
                <Text style={{ color: tema.textoMuted, fontSize: 13 }}>
                  Toca un producto para agregarlo
                </Text>
              )}
              {pedido?.lineas.map((l) => (
                <View
                  key={l.key}
                  style={{
                    flexDirection: "row",
                    alignItems: "center",
                    gap: 8,
                    paddingVertical: 6,
                    opacity: l.anulada ? 0.5 : 1,
                  }}
                >
                  <Text
                    numberOfLines={1}
                    style={{
                      flex: 1,
                      color: tema.texto,
                      fontSize: 14,
                      textDecorationLine: l.anulada ? "line-through" : "none",
                    }}
                  >
                    {l.nombre}
                  </Text>
                  {l.enviada || l.anulada || bloqueada ? (
                    <Text style={{ color: tema.textoSec, fontSize: 12 }}>
                      {l.cantidad}×{" "}
                      {l.enviada ? `C-${l.comandaNumero ?? "?"}` : ""}
                    </Text>
                  ) : (
                    <>
                      <Pressable
                        onPress={() => carrito.cambiarCantidad(l.key, -1)}
                        style={{ padding: 6 }}
                      >
                        <IconMinus size={14} color={tema.texto} />
                      </Pressable>
                      <Text
                        style={{
                          color: tema.texto,
                          minWidth: 16,
                          textAlign: "center",
                        }}
                      >
                        {l.cantidad}
                      </Text>
                      <Pressable
                        onPress={() => carrito.cambiarCantidad(l.key, 1)}
                        style={{ padding: 6 }}
                      >
                        <IconPlus size={14} color={tema.texto} />
                      </Pressable>
                    </>
                  )}
                </View>
              ))}
            </ScrollView>

            {(error || aviso) && (
              <Text
                style={{
                  color: error ? tema.peligro : "#3FB27F",
                  fontSize: 12,
                }}
              >
                {error ?? aviso}
              </Text>
            )}

            <View
              style={{
                flexDirection: "row",
                justifyContent: "space-between",
                alignItems: "center",
              }}
            >
              <Text style={{ color: tema.textoSec, fontSize: 14 }}>Total</Text>
              <Text
                style={{ color: tema.texto, fontSize: 20, fontWeight: "600" }}
              >
                ${total.toFixed(2)}
              </Text>
            </View>

            <View style={{ flexDirection: "row", gap: 8 }}>
              <Pressable
                onPress={enviar}
                disabled={!sinEnviar || busy || bloqueada}
                style={({ pressed }) => ({
                  flex: 1,
                  flexDirection: "row",
                  justifyContent: "center",
                  alignItems: "center",
                  gap: 6,
                  paddingVertical: 14,
                  borderRadius: 12,
                  backgroundColor: "#D85A30",
                  opacity:
                    !sinEnviar || busy || bloqueada ? 0.4 : pressed ? 0.9 : 1,
                })}
              >
                {busy ? (
                  <ActivityIndicator color="#fff" />
                ) : (
                  <IconToolsKitchen2 size={16} color="#fff" />
                )}
                <Text
                  style={{ color: "#fff", fontSize: 14, fontWeight: "500" }}
                >
                  Cocina{sinEnviar ? ` (${sinEnviar})` : ""}
                </Text>
              </Pressable>

              <Pressable
                onPress={pasar}
                disabled={
                  !pedido?.pedidoId || sinEnviar > 0 || busy || bloqueada
                }
                style={({ pressed }) => ({
                  flex: 1,
                  flexDirection: "row",
                  justifyContent: "center",
                  alignItems: "center",
                  gap: 6,
                  paddingVertical: 14,
                  borderRadius: 12,
                  backgroundColor: tema.acento,
                  opacity:
                    !pedido?.pedidoId || sinEnviar > 0 || busy || bloqueada
                      ? 0.4
                      : pressed
                        ? 0.9
                        : 1,
                })}
              >
                <IconCash size={16} color="#fff" />
                <Text
                  style={{ color: "#fff", fontSize: 14, fontWeight: "500" }}
                >
                  A caja
                </Text>
              </Pressable>
            </View>
          </View>
        </View>
      )}
    </View>
  );
}
