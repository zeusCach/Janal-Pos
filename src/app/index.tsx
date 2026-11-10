import { BuscadorProductos } from "@/components/BuscadorProductos";
import { FormularioDomicilio } from "@/components/FormularioDomicilio";
import { ModalCobro } from "@/components/ModalCobro";
import { ModalTicket } from "@/components/ModalTicket";
import { RielNavegacion } from "@/components/RielNavegacion";
import { BotonAtajo, VentaEscritorio } from "@/components/VentaEscritorio";
import {
  fetchCatalogo,
  fetchMesas,
  fetchNegocioId,
} from "@/features/catalogo/api";
import { buscarProductos } from "@/features/catalogo/buscar";
import type { Carne, Mesa, Producto } from "@/features/catalogo/tipos";
import { useEmpleado } from "@/features/empleados/sesion";
import {
  cobrarPedido,
  enviarComanda,
  fetchPedidosAbiertos,
  fetchTicket,
  guardarPedido,
  type Ticket,
} from "@/features/pedidos/api";
import { totalPedido } from "@/features/pedidos/calculos";
import { useCarrito, type Linea, type Pedido } from "@/features/pedidos/carrito";
import { useRealtimeNegocio } from "@/features/realtime/useRealtimeNegocio";
import { useEsEscritorio, useEsMovil } from "@/hooks/useAnchoPantalla";
import { supabase } from "@/lib/supabase";
import { colorHex, iconoDe } from "@/theme/colores";
import {
  IconArrowLeft,
  IconCash,
  IconLock,
  IconMinus,
  IconPencil,
  IconPlus,
  IconShoppingBag,
  IconToolsKitchen2,
  IconTrash,
} from "@/theme/iconos";
import { tema } from "@/theme/tema";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useLocalSearchParams, useRouter } from "expo-router";
import { useEffect, useRef, useState } from "react";
import {
  ActivityIndicator,
  Platform,
  Pressable,
  ScrollView,
  Text,
  TextInput,
  View,
} from "react-native";
import Animated, { FadeIn } from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";

const ESTADO_COLOR: Record<string, string> = {
  libre: "#3FB27F",
  ocupada: "#E0A030",
  por_cobrar: "#E5736F",
};

const ROL_TEXTO: Record<string, string> = {
  dueno: "Dueño",
  servicio: "Servicio",
  cocinero: "Cocina",
};

const firma = (lineas: unknown) => JSON.stringify(lineas);

export default function Venta() {
  const router = useRouter();
  const params = useLocalSearchParams<{
    tipo?: string;
    mesaId?: string;
    mesaNumero?: string;
    pedidoCuenta?: string;
    pedidoWhatsapp?: string;
    borradorWhatsapp?: string;
  }>();
  const qc = useQueryClient();
  const carrito = useCarrito();
  const empleado = useEmpleado((s) => s.empleado);
  const esCocina = empleado?.rol === "cocinero";

  const esEscritorio = useEsEscritorio();
  const esMovil = useEsMovil();
  const insets = useSafeAreaInsets();
  const ventaDomicilio = params.tipo === "domicilio";
  const [vistaMovil, setVistaMovil] = useState<"cuentas" | "menu" | "pedido">("menu");
  const [busqueda, setBusqueda] = useState("");
  const [buscando, setBuscando] = useState(false);

  const [catId, setCatId] = useState<string | null>(null);
  const [pendiente, setPendiente] = useState<Producto | null>(null);
  const [editando, setEditando] = useState<string | null>(null);
  const [cobrando, setCobrando] = useState(false);
  const [enviando, setEnviando] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [aviso, setAviso] = useState<string | null>(null);
  const [cobroAbierto, setCobroAbierto] = useState(false);
  const [ticket, setTicket] = useState<Ticket | null>(null);
  const [formDomicilio, setFormDomicilio] = useState(false);

  // Acciones actuales para los atajos de teclado
  const accionesRef = useRef({
    cobrar: () => {},
    enviar: () => {},
    producto: (_i: number) => {},
  });

  const negocio = useQuery({ queryKey: ["negocio"], queryFn: fetchNegocioId });
  const negocioId = negocio.data ?? null;

  const nombreNegocio = useQuery({
    queryKey: ["negocio-nombre", negocioId],
    enabled: !!negocioId,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("negocios")
        .select("nombre")
        .eq("id", negocioId!)
        .single();
      if (error) throw error;
      return data.nombre as string;
    },
  });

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

  const pedidoSolicitado = params.pedidoCuenta ?? params.pedidoWhatsapp;
  const pedidoAbierto = useRef<string | null>(null);
  useEffect(() => {
    if (!pedidoSolicitado || (esCocina && !params.pedidoCuenta) || !abiertos.data || pedidoAbierto.current === pedidoSolicitado) return;
    const remoto = abiertos.data.find((p) => p.pedidoId === pedidoSolicitado);
    if (!remoto) return;
    pedidoAbierto.current = pedidoSolicitado;
    const { activa, pedidos, abrir, hidratar } = useCarrito.getState();
    if (activa === remoto.clave) return;
    if (!pedidos[remoto.clave]) {
      ultimoGuardado.current[remoto.clave] = firma(remoto.lineas);
      hidratar([remoto]);
    }
    abrir({ tipo: remoto.tipo, clave: remoto.clave });
  }, [pedidoSolicitado, params.pedidoCuenta, esCocina, abiertos.data]);

  // Abrir una cuenta que llega desde la pantalla de Cuentas
  useEffect(() => {
    if (params.tipo === "llevar") {
      carrito.abrir({ tipo: "llevar" });
    } else if (params.tipo === "mesa" && params.mesaId) {
      carrito.abrir({
        tipo: "mesa",
        mesaId: params.mesaId,
        mesaNumero: Number(params.mesaNumero),
      });
    } else {
      return;
    }
    router.setParams({
      tipo: undefined,
      mesaId: undefined,
      mesaNumero: undefined,
    });
  }, [params.tipo, params.mesaId, params.mesaNumero]);

  // Sincroniza con el servidor sin pisar cambios que aún no se guardan
  useEffect(() => {
    if (!abiertos.data) return;
    const locales = carrito.pedidos;
    const remotos = new Set(abiertos.data.map((p) => p.clave));
    const remotosIds = new Set(abiertos.data.map((p) => p.pedidoId));

    for (const p of abiertos.data) {
      const local = locales[p.clave];
      const pendienteLocal =
        !!local &&
        local.lineas.length > 0 &&
        firma(local.lineas) !== ultimoGuardado.current[p.clave];
      if (pendienteLocal) continue;
      // Si la cuenta ya existe en memoria con otra clave, no la duplicamos
      const yaLocal = Object.values(locales).some(
        (l) => l.pedidoId === p.pedidoId && l.clave !== p.clave,
      );
      if (yaLocal) continue;
      ultimoGuardado.current[p.clave] = firma(p.lineas);
      carrito.hidratar([p]);
    }

    // Quitamos solo cuentas que ya tienen id en el servidor y ya no están abiertas
    for (const clave of Object.keys(locales)) {
      const local = locales[clave];
      if (!local.pedidoId) continue;
      const pendienteLocal =
        local.lineas.length > 0 &&
        firma(local.lineas) !== ultimoGuardado.current[clave];
      const datosPosteriores =
        (abiertos.dataUpdatedAt ?? 0) > lastSaveAt.current;
      const sigueAbierta = remotos.has(clave) || remotosIds.has(local.pedidoId);
      if (!pendienteLocal && !sigueAbierta && datosPosteriores) {
        carrito.cerrar(clave);
      }
    }
  }, [abiertos.dataUpdatedAt]);

  // Guarda solo los productos que aún no van a cocina
  useEffect(() => {
    if (!negocioId || !empleado) return;
    Object.values(carrito.pedidos).forEach((p) => {
      if (p.whatsapp && !p.pedidoId) return;
      const f = firma(p.lineas);
      if (ultimoGuardado.current[p.clave] === f) return;
      clearTimeout(timers.current[p.clave]);
      timers.current[p.clave] = setTimeout(async () => {
        try {
          const id = await guardarPedido(
            negocioId,
            p,
            { id: empleado.id, pin: empleado.pin },
          );

          let clave = p.clave;
          // Para llevar y domicilio: la clave local pasa a ser la del servidor
          if (id && p.tipo !== "mesa" && clave !== `${p.tipo}-${id}`) {
            clave = `${p.tipo}-${id}`;
            carrito.renombrar(p.clave, clave);
          }

          ultimoGuardado.current[clave] = f;
          lastSaveAt.current = Date.now();
          if (id && id !== p.pedidoId) carrito.setPedidoId(clave, id);
          qc.invalidateQueries({ queryKey: ["mesas", negocioId] });
          qc.invalidateQueries({ queryKey: ["abiertos", negocioId] });
        } catch (e) {
          console.log("GUARDAR_PEDIDO_ERROR", JSON.stringify(e));
          setError(
            e instanceof Error
              ? e.message
              : "No se pudo guardar el pedido. Revisa la conexión.",
          );
        }
      }, 400);
    });
  }, [carrito.pedidos, negocioId, empleado]);

  // Atajos de teclado: solo en web, donde hay teclado físico
  useEffect(() => {
    if (Platform.OS !== "web") return;
    if (typeof window === "undefined" || !window.addEventListener) return;

    function onKey(e: KeyboardEvent) {
      const tag = (e.target as HTMLElement)?.tagName;
      const enCampo = tag === "INPUT" || tag === "TEXTAREA";

      if (e.key === "Escape") {
        setBuscando(false);
        setBusqueda("");
        return;
      }
      if (enCampo) return;

      if (e.key === "/") {
        e.preventDefault();
        setBuscando(true);
        return;
      }
      if (e.key === "F2") {
        e.preventDefault();
        accionesRef.current.cobrar();
        return;
      }
      if (e.key === "F3") {
        e.preventDefault();
        accionesRef.current.enviar();
        return;
      }
      if (/^[1-9]$/.test(e.key)) {
        accionesRef.current.producto(Number(e.key) - 1);
      }
    }

    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  if (negocio.isLoading || catalogo.isLoading || mesas.isLoading) {
    return <Centro />;
  }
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
  const productosVisibles = buscarProductos(
    productos,
    categorias,
    busqueda,
    categoriaActiva,
  );
  const pedidoActivo = carrito.activa ? carrito.pedidos[carrito.activa] : null;
  const pedido = !esMovil || !pedidoSolicitado || pedidoActivo?.pedidoId === pedidoSolicitado ? pedidoActivo : null;
  const total = totalPedido(pedido?.lineas ?? []);
  const sinEnviar = pedido?.lineas.filter((l) => !l.enviada).length ?? 0;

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

  async function guardarBorradorWhatsapp(p: Pedido, negocio: string, cred: { id: string; pin: string }) {
    if (!p.whatsapp || p.pedidoId) return p;
    const id = await guardarPedido(negocio, p, cred);
    if (!id) throw new Error("No se pudo crear el pedido de WhatsApp");
    const clave = `domicilio-${id}`;
    ultimoGuardado.current[clave] = firma(p.lineas);
    lastSaveAt.current = Math.max(lastSaveAt.current, abiertos.dataUpdatedAt);
    carrito.renombrar(p.clave, clave);
    carrito.setPedidoId(clave, id);
    void qc.invalidateQueries({ queryKey: ["whatsapp", negocio] });
    return { ...p, clave, pedidoId: id };
  }

  async function enviarACocina() {
    if (!pedido || !negocioId || !empleado || sinEnviar === 0 || enviando || cobrando) return;
    setEnviando(true);
    setError(null);
    setAviso(null);
    try {
      const cred = { id: empleado.id, pin: empleado.pin };
      clearTimeout(timers.current[pedido.clave]);
      const guardado = await guardarBorradorWhatsapp(pedido, negocioId, cred);
      const id = guardado === pedido ? await guardarPedido(negocioId, pedido, cred) : guardado.pedidoId;
      const pedidoId = id ?? guardado.pedidoId;
      if (!pedidoId) throw new Error("No se pudo crear la cuenta");
      if (id && id !== guardado.pedidoId) carrito.setPedidoId(guardado.clave, id);

      const r = await enviarComanda(negocioId, pedidoId, cred);

      ultimoGuardado.current[guardado.clave] = firma(guardado.lineas);
      lastSaveAt.current = Date.now();
      setAviso(`Comanda #${r.comanda} enviada a cocina`);
      await qc.invalidateQueries({ queryKey: ["abiertos", negocioId] });
      qc.invalidateQueries({ queryKey: ["mesas", negocioId] });
    } catch (e) {
      setError(e instanceof Error ? e.message : "No se pudo enviar a cocina");
    } finally {
      setEnviando(false);
    }
  }

  async function cobrar(
    metodo: "efectivo" | "tarjeta" | "transferencia",
    recibido: number | null,
    propina: number,
  ) {
    if (!pedido || !pedido.lineas.length || !negocioId || !empleado || cobrando || enviando) return;
    setCobrando(true);
    setError(null);
    try {
      clearTimeout(timers.current[pedido.clave]);
      const cred = { id: empleado.id, pin: empleado.pin };
      const guardado = await guardarBorradorWhatsapp(pedido, negocioId, cred);
      const res = await cobrarPedido(
        negocioId,
        guardado,
        metodo,
        recibido,
        cred,
        propina,
      );

      carrito.cerrar(guardado.clave);
      if (guardado.whatsapp) void qc.invalidateQueries({ queryKey: ["whatsapp", negocioId] });
      setCobroAbierto(false);
      setAviso(null);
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

  // Refresca las acciones que usan los atajos con el estado actual
  accionesRef.current = {
    cobrar: () => {
      if (!esCocina && pedido?.lineas.length && !cobrando) {
        setCobroAbierto(true);
      }
    },
    enviar: () => {
      if (!esCocina && sinEnviar && !enviando) enviarACocina();
    },
    producto: (i: number) => {
      const p = productosVisibles[i];
      if (p && pedido) tocarProducto(p);
    },
  };

  const tituloPedido = !pedido
    ? "Sin pedido"
    : pedido.tipo === "mesa"
      ? `Mesa ${pedido.mesaNumero}`
      : pedido.tipo === "domicilio"
        ? ["Domicilio", pedido.domicilio?.nombreCliente].filter(Boolean).join(" · ")
        : "Para llevar";

  // ---------- Bloques reutilizables por ambos layouts ----------

  const barra = (
    <View
      style={{
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "space-between",
        paddingHorizontal: 20,
        paddingVertical: 12,
        borderBottomWidth: 1,
        borderColor: tema.borde,
      }}
    >
      <View style={{ flex: 1, gap: 2 }}>
        <Text style={{ color: tema.texto, fontSize: 16, fontWeight: "600" }}>
          {nombreNegocio.data ?? ""}
        </Text>
        {empleado && (
          <Text style={{ color: tema.textoSec, fontSize: 12 }}>
            {empleado.nombre} · {ROL_TEXTO[empleado.rol] ?? empleado.rol}
          </Text>
        )}
      </View>
      {(esMovil || (ventaDomicilio && !esEscritorio)) && (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Volver"
          onPress={() => router.canGoBack() ? router.back() : router.replace("/comandero")}
          style={{ padding: 12 }}
        >
          <IconArrowLeft size={20} color={tema.texto} />
        </Pressable>
      )}
    </View>
  );

  const ContenedorCategorias = esEscritorio ? ScrollView : View;
  const ContenedorProductos = esEscritorio ? ScrollView : View;
  const rejilla = { flexDirection: "row", flexWrap: "wrap", gap: esEscritorio ? 8 : 10, alignContent: "flex-start" } as const;
  const catalogoUI = (
    <>
      {buscando && (
        <BuscadorProductos
          valor={busqueda}
          onChange={setBusqueda}
          onCerrar={() => {
            setBuscando(false);
            setBusqueda("");
          }}
          autoFocus
        />
      )}

      {formDomicilio && (
        <FormularioDomicilio
          onConfirmar={(d) => {
            setFormDomicilio(false);
            carrito.abrir({ tipo: "domicilio", domicilio: d });
          }}
          onCancelar={() => setFormDomicilio(false)}
        />
      )}

      <ContenedorCategorias
        {...(!esEscritorio ? { style: rejilla } : {
          horizontal: true, showsHorizontalScrollIndicator: false,
          style: { flexGrow: 0, flexShrink: 0 }, contentContainerStyle: { gap: 8 },
        })}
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
              style={({ pressed }) => ({
                flexDirection: "row",
                alignItems: "center",
                gap: 8,
                maxWidth: !esEscritorio ? "100%" : undefined,
                paddingVertical: 10,
                paddingHorizontal: 14,
                borderRadius: 12,
                borderWidth: 1,
                borderColor: activa ? color : tema.borde,
                backgroundColor: activa ? color : tema.superficie,
                opacity: pressed ? 0.85 : 1,
              })}
            >
              <Icono size={16} color={activa ? "#fff" : color} />
              <Text
                style={{
                  color: activa ? "#fff" : tema.texto,
                  fontSize: 14,
                  fontWeight: "500",
                  flexShrink: 1,
                }}
              >
                {c.nombre}
              </Text>
            </Pressable>
          );
        })}
      </ContenedorCategorias>

      {busqueda.trim() !== "" && (
        <Text style={{ color: tema.textoSec, fontSize: 13 }}>
          {productosVisibles.length} resultado(s) para "{busqueda}"
        </Text>
      )}

      {pendiente && (
        <Animated.View
          entering={FadeIn.duration(160)}
          style={{
            gap: 12,
            padding: 16,
            borderRadius: 16,
            backgroundColor: tema.superficie,
            borderWidth: 1,
            borderColor: tema.borde,
          }}
        >
          <Text style={{ color: tema.texto, fontSize: 15, fontWeight: "500" }}>
            ¿Qué carne para {pendiente.nombre}?
          </Text>
          <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
            {carnes.map((c) => (
              <Pressable
                key={c.id}
                onPress={() => agregarLinea(pendiente, c)}
                style={({ pressed }) => ({
                  paddingVertical: 10,
                  maxWidth: "100%",
                  width: !esEscritorio ? "100%" : undefined,
                  paddingHorizontal: 14,
                  borderRadius: 10,
                  backgroundColor: tema.superficie2,
                  borderWidth: 1,
                  borderColor: tema.borde,
                  opacity: pressed ? 0.8 : 1,
                })}
              >
                <Text style={{ color: tema.texto, fontSize: 14 }}>{c.nombre}</Text>
                {Number(c.precio_extra) > 0 && (
                  <Text style={{ color: tema.textoSec, fontSize: 13 }}>+${Number(c.precio_extra).toFixed(2)}</Text>
                )}
              </Pressable>
            ))}
            <Pressable
              onPress={() => setPendiente(null)}
              style={{ paddingVertical: 10, paddingHorizontal: 14 }}
            >
              <Text style={{ color: tema.textoSec, fontSize: 14 }}>
                Cancelar
              </Text>
            </Pressable>
          </View>
        </Animated.View>
      )}

      <ContenedorProductos
        {...(!esEscritorio ? { style: rejilla } : { style: { flex: 1 }, contentContainerStyle: rejilla })}
      >
        {productosVisibles.map((p, idx) => {
          const cat = categorias.find((c) => c.id === p.categoria_id);
          const color = colorHex(cat?.color ?? "c-gray");
          const Icono = iconoDe(cat?.icono ?? null);
          const compacto = esEscritorio;
          return (
            <Pressable
              key={p.id}
              onPress={() => tocarProducto(p)}
              disabled={!pedido}
              style={({ pressed }) => ({
                width: esMovil ? "48%" : compacto ? 136 : "31%",
                padding: compacto ? 10 : 14,
                gap: compacto ? 6 : 10,
                borderRadius: 14,
                borderWidth: 1,
                borderColor: tema.borde,
                backgroundColor: tema.superficie,
                opacity: !pedido ? 0.4 : 1,
                transform: [{ scale: pressed ? 0.97 : 1 }],
              })}
            >
              {compacto && idx < 9 && (
                <Text
                  style={{
                    position: "absolute",
                    top: 6,
                    right: 8,
                    color: tema.textoMuted,
                    fontSize: 11,
                    fontWeight: "600",
                  }}
                >
                  {idx + 1}
                </Text>
              )}
              <View
                style={{
                  width: compacto ? 32 : 40,
                  height: compacto ? 32 : 40,
                  borderRadius: 10,
                  alignItems: "center",
                  justifyContent: "center",
                  backgroundColor: `${color}26`,
                }}
              >
                <Icono size={compacto ? 16 : 20} color={color} />
              </View>
              <View style={{ gap: 2 }}>
                <Text
                  numberOfLines={esEscritorio ? 2 : undefined}
                  style={{
                    color: tema.texto,
                    fontSize: compacto ? 14 : 15,
                    fontWeight: "500",
                  }}
                >
                  {p.nombre}
                </Text>
                <Text style={{ color: tema.textoSec, fontSize: 13 }}>
                  ${esEscritorio ? Number(p.precio) : Number(p.precio).toFixed(2)}
                </Text>
              </View>
            </Pressable>
          );
        })}
      </ContenedorProductos>
    </>
  );

  const mesasUI = (
    <>
      <Pressable
        onPress={() => {
          carrito.abrir({ tipo: "llevar" });
          setVistaMovil("menu");
          setPendiente(null);
        }}
        style={({ pressed }) => ({
          flexDirection: "row",
          alignItems: "center",
          justifyContent: "center",
          gap: 8,
          paddingVertical: 12,
          borderRadius: 12,
          borderWidth: 1,
          borderColor: pedido?.tipo === "llevar" ? "#3B8F7A" : tema.borde,
          backgroundColor:
            pedido?.tipo === "llevar" ? "#3B8F7A" : tema.superficie,
          opacity: pressed ? 0.85 : 1,
        })}
      >
        <IconShoppingBag
          size={16}
          color={pedido?.tipo === "llevar" ? "#fff" : tema.texto}
        />
        <Text
          style={{
            color: pedido?.tipo === "llevar" ? "#fff" : tema.texto,
            fontSize: 14,
            fontWeight: "500",
          }}
        >
          Para llevar
        </Text>
      </Pressable>

      <Pressable
        onPress={() => {
          setPendiente(null);
          setFormDomicilio(true);
          setVistaMovil("menu");
        }}
        style={({ pressed }) => ({
          flexDirection: "row",
          alignItems: "center",
          justifyContent: "center",
          gap: 8,
          paddingVertical: 12,
          borderRadius: 12,
          borderWidth: 1,
          borderColor: pedido?.tipo === "domicilio" ? "#B5651D" : tema.borde,
          backgroundColor:
            pedido?.tipo === "domicilio" ? "#B5651D" : tema.superficie,
          opacity: pressed ? 0.85 : 1,
        })}
      >
        <IconShoppingBag
          size={16}
          color={pedido?.tipo === "domicilio" ? "#fff" : tema.texto}
        />
        <Text
          style={{
            color: pedido?.tipo === "domicilio" ? "#fff" : tema.texto,
            fontSize: 14,
            fontWeight: "500",
          }}
        >
          Domicilio
        </Text>
      </Pressable>

      <Text style={{ color: tema.textoSec, fontSize: 13 }}>Mesas</Text>

      <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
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
                setVistaMovil("menu");
                setPendiente(null);
              }}
              style={({ pressed }) => ({
                width: "31%",
                paddingVertical: esEscritorio ? 10 : 14,
                alignItems: "center",
                gap: 6,
                borderRadius: 14,
                borderWidth: 1,
                borderColor: activa ? tema.acento : tema.borde,
                backgroundColor: activa ? tema.acentoSuave : tema.superficie,
                opacity: pressed ? 0.85 : 1,
              })}
            >
              <Text
                style={{ color: tema.texto, fontSize: 18, fontWeight: "600" }}
              >
                {m.numero}
              </Text>
              <View
                style={{
                  width: 8,
                  height: 8,
                  borderRadius: 4,
                  backgroundColor: ESTADO_COLOR[m.estado] ?? tema.textoMuted,
                }}
              />
            </Pressable>
          );
        })}
      </View>
    </>
  );

  const pedidoPanel = (
    <View
      style={{
        flex: 1,
        padding: 16,
        gap: 12,
        borderRadius: 18,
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
        <Text style={{ flex: 1, color: tema.texto, fontSize: 17, fontWeight: "600" }}>
          {tituloPedido}
        </Text>
        {pedido && (
          <Pressable
            onPress={() => carrito.limpiar()}
            accessibilityLabel="Limpiar pedido sin enviar"
            style={{ padding: 6 }}
          >
            <IconTrash size={18} color={tema.peligro} />
          </Pressable>
        )}
      </View>

      <ScrollView style={{ flex: 1 }} contentContainerStyle={{ gap: 8 }}>
        {!pedido?.lineas.length && (
          <Text style={{ color: tema.textoMuted, fontSize: 14 }}>
            {pedido
              ? "Toca un producto para agregarlo"
              : pedidoSolicitado
                ? abiertos.isPending ? "Cargando pedido…" : abiertos.isError
                  ? "No se pudo cargar el pedido" : "El pedido ya no está abierto"
                : ventaDomicilio
                ? "Vuelve al comandero para iniciar otro domicilio"
                : "Elige mesa, para llevar o domicilio"}
          </Text>
        )}
        {!pedido && pedidoSolicitado && abiertos.isError && (
          <Pressable accessibilityRole="button" onPress={() => void abiertos.refetch()} style={{ minHeight: 44, justifyContent: "center" }}>
            <Text style={{ color: tema.acento }}>Reintentar</Text>
          </Pressable>
        )}

        {pedido?.lineas.map((l) => (
          <LineaPedido
            key={l.key}
            linea={l}
            movil={!esEscritorio}
            editando={editando === l.key}
            onMas={() => carrito.cambiarCantidad(l.key, 1)}
            onMenos={() => carrito.cambiarCantidad(l.key, -1)}
            onEditar={() => setEditando(editando === l.key ? null : l.key)}
            onComentar={(t) => carrito.comentar(l.key, t)}
            onBlur={() => setEditando(null)}
          />
        ))}
      </ScrollView>

      {aviso && <Text style={{ color: "#3FB27F", fontSize: 13 }}>{aviso}</Text>}
      {error && (
        <Text style={{ color: tema.peligro, fontSize: 13 }}>{error}</Text>
      )}

      <View
        style={{
          flexDirection: "row",
          flexWrap: "wrap",
          justifyContent: "space-between",
          alignItems: "center",
          gap: 8,
          paddingTop: 12,
          borderTopWidth: 1,
          borderColor: tema.borde,
        }}
      >
        <Text style={{ color: tema.textoSec, fontSize: 15 }}>Total</Text>
        <Text style={{ color: tema.texto, fontSize: 24, fontWeight: "600" }}>
          ${total.toFixed(2)}
        </Text>
      </View>

      {!esCocina && esEscritorio && (
        <View style={{ gap: 8 }}>
          <BotonAtajo
            texto={
              enviando
                ? "Enviando…"
                : `Enviar a cocina${sinEnviar ? ` (${sinEnviar})` : ""}`
            }
            atajo="F3"
            color="#D85A30"
            onPress={enviarACocina}
            disabled={!sinEnviar || enviando}
          />
          <BotonAtajo
            texto={cobrando ? "Cobrando…" : "Cobrar"}
            atajo="F2"
            color={tema.acento}
            onPress={() => setCobroAbierto(true)}
            disabled={!pedido?.lineas.length || cobrando}
          />
        </View>
      )}

      {!esCocina && !esEscritorio && (
        <>
          <Pressable
            onPress={enviarACocina}
            disabled={!sinEnviar || enviando}
            style={({ pressed }) => ({
              flexDirection: "row",
              justifyContent: "center",
              alignItems: "center",
              gap: 8,
              paddingVertical: 13,
              borderRadius: 14,
              borderWidth: 1,
              borderColor: sinEnviar ? "#D85A30" : tema.borde,
              backgroundColor: sinEnviar ? "#D85A3022" : "transparent",
              opacity: !sinEnviar ? 0.4 : pressed ? 0.85 : 1,
            })}
          >
            {enviando ? (
              <ActivityIndicator color="#D85A30" />
            ) : (
              <>
                <IconToolsKitchen2 size={18} color="#D85A30" />
                <Text
                  style={{ color: "#D85A30", fontSize: 15, fontWeight: "500" }}
                >
                  Enviar a cocina{sinEnviar ? ` (${sinEnviar})` : ""}
                </Text>
              </>
            )}
          </Pressable>

          <Pressable
            onPress={() => setCobroAbierto(true)}
            disabled={!pedido?.lineas.length || cobrando}
            style={({ pressed }) => ({
              flexDirection: "row",
              justifyContent: "center",
              alignItems: "center",
              gap: 8,
              paddingVertical: 15,
              borderRadius: 14,
              backgroundColor: tema.acento,
              opacity: !pedido?.lineas.length ? 0.4 : pressed ? 0.9 : 1,
              transform: [{ scale: pressed ? 0.985 : 1 }],
            })}
          >
            {cobrando ? (
              <ActivityIndicator color="#fff" />
            ) : (
              <>
                <IconCash size={18} color="#fff" />
                <Text
                  style={{ color: "#fff", fontSize: 16, fontWeight: "500" }}
                >
                  Cobrar
                </Text>
              </>
            )}
          </Pressable>
        </>
      )}
    </View>
  );

  const vistasCompactas = esMovil ? (["menu", "pedido"] as const) : (["cuentas", "menu", "pedido"] as const);
  const vistaCompacta = esMovil && vistaMovil === "cuentas" ? "menu"
    : !esMovil && !pedido && !formDomicilio && !pedidoSolicitado && vistaMovil === "menu" ? "cuentas"
    : vistaMovil;
  const mensajeWhatsapp = pedido?.whatsapp && (
    <View style={{ paddingHorizontal: 16, paddingVertical: 10, gap: 4, backgroundColor: tema.superficie }}>
      <Text style={{ color: tema.textoSec, fontWeight: "600" }}>Mensaje de WhatsApp</Text>
      {esEscritorio ? (
        <ScrollView style={{ maxHeight: 96 }} nestedScrollEnabled>
          <Text selectable style={{ color: tema.texto }}>{pedido.whatsapp.mensaje}</Text>
        </ScrollView>
      ) : <Text selectable style={{ color: tema.texto }}>{pedido.whatsapp.mensaje}</Text>}
      {!!pedido.domicilio?.direccion && <Text style={{ color: tema.textoSec }}>Entrega · {pedido.domicilio.direccion}</Text>}
    </View>
  );
  const contenido = (
    <View style={{ flex: 1 }}>
      {barra}
      {esEscritorio && mensajeWhatsapp}
      {!esEscritorio ? (
        <View style={{ flex: 1, minHeight: 0, padding: 12, gap: 12 }}>
          <View style={{ flexDirection: "row", gap: 6, padding: 4, borderRadius: 12, backgroundColor: tema.superficie }}>
            {vistasCompactas.map((vista) => (
              <Pressable key={vista} accessibilityRole="tab" accessibilityState={{ selected: vistaCompacta === vista }}
                onPress={() => setVistaMovil(vista)} style={{ flex: 1, minWidth: 0, minHeight: 44, justifyContent: "center",
                  alignItems: "center", paddingHorizontal: 8, borderRadius: 8,
                  backgroundColor: vistaCompacta === vista ? tema.acentoSuave : "transparent" }}>
                <Text style={{ color: tema.texto, fontSize: 14, fontWeight: "600", textAlign: "center" }}>
                  {vista === "cuentas" ? "Mesas y pedidos" : vista === "menu" ? "Menú" : `Pedido · $${total.toFixed(2)}`}
                </Text>
              </Pressable>
            ))}
          </View>
          {vistaCompacta === "cuentas" || (vistaCompacta === "menu" && (pedido || formDomicilio)) ? (
            <ScrollView keyboardShouldPersistTaps="handled" style={{ flex: 1 }}
              contentContainerStyle={{ gap: 12, paddingBottom: 12 }}>
              {vistaCompacta === "cuentas" ? mesasUI : <>{mensajeWhatsapp}{catalogoUI}</>}
            </ScrollView>
          ) : pedidoPanel}
        </View>
      ) : (
        <VentaEscritorio
          izquierda={catalogoUI}
          centro={mesasUI}
          derecha={pedidoPanel}
        />
      )}
    </View>
  );

  return (
    <View
      style={{
        flex: 1,
        backgroundColor: tema.fondo,
        paddingTop: esEscritorio ? 0 : insets.top,
        paddingBottom: esEscritorio ? 0 : insets.bottom,
      }}
    >
      {esEscritorio ? (
        <View style={{ flex: 1, flexDirection: "row" }}>
          <RielNavegacion activa="venta" />
          <View style={{ flex: 1 }}>{contenido}</View>
        </View>
      ) : (
        <>
          {!esMovil && <RielNavegacion activa="venta" horizontal />}
          {contenido}
        </>
      )}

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

function LineaPedido({
  linea: l,
  movil,
  editando,
  onMas,
  onMenos,
  onEditar,
  onComentar,
  onBlur,
}: {
  linea: Linea;
  movil: boolean;
  editando: boolean;
  onMas: () => void;
  onMenos: () => void;
  onEditar: () => void;
  onComentar: (t: string) => void;
  onBlur: () => void;
}) {
  if (l.anulada) {
    return (
      <Animated.View
        entering={FadeIn.duration(160)}
        style={{
          padding: 12,
          gap: 4,
          borderRadius: 14,
          backgroundColor: tema.superficie2,
          borderLeftWidth: 3,
          borderLeftColor: tema.peligro,
          opacity: 0.6,
        }}
      >
        <Text
          numberOfLines={movil ? undefined : 1}
          style={{
            color: tema.textoSec,
            fontSize: 14,
            textDecorationLine: "line-through",
          }}
        >
          {l.cantidad}× {l.nombre}
        </Text>
        <Text style={{ color: tema.peligro, fontSize: 12 }}>
          Anulada{l.motivoAnulacion ? ` · ${l.motivoAnulacion}` : ""}
        </Text>
      </Animated.View>
    );
  }

  const bloqueada = !!l.enviada;

  return (
    <Animated.View
      entering={FadeIn.duration(160)}
      style={{
        padding: 12,
        gap: 8,
        borderRadius: 14,
        backgroundColor: tema.superficie2,
        borderLeftWidth: 3,
        borderLeftColor: colorHex(l.color),
        opacity: bloqueada ? 0.85 : 1,
      }}
    >
      <View style={{ flexDirection: "row", flexWrap: movil ? "wrap" : "nowrap", alignItems: "center", gap: 8 }}>
        <View style={{ flex: movil ? undefined : 1, width: movil ? "100%" : undefined, minWidth: 0, gap: 2 }}>
          <Text
            numberOfLines={movil ? undefined : 1}
            style={{ color: tema.texto, fontSize: 14, fontWeight: "500" }}
          >
            {l.nombre}
          </Text>
          <Text style={{ color: tema.textoSec, fontSize: 12 }}>
            ${movil ? Number(l.precioUnitario).toFixed(2) : l.precioUnitario} c/u
          </Text>
        </View>

        {bloqueada ? (
          <>
            <Text
              style={{
                color: tema.textoSec,
                fontSize: 14,
                minWidth: 20,
                textAlign: "center",
              }}
            >
              {l.cantidad}
            </Text>
            <View
              style={{ flexDirection: "row", alignItems: "center", gap: 4 }}
            >
              <Text style={{ color: tema.textoSec, fontSize: 12 }}>
                C-{l.comandaNumero ?? "?"}
              </Text>
              <IconLock size={13} color={tema.textoMuted} />
            </View>
          </>
        ) : (
          <>
            <BotonQty tipo="menos" onPress={onMenos} movil={movil} />
            <Text
              style={{
                color: tema.texto,
                fontSize: 15,
                minWidth: 20,
                textAlign: "center",
              }}
            >
              {l.cantidad}
            </Text>
            <BotonQty tipo="mas" onPress={onMas} movil={movil} />
            <Pressable
              onPress={onEditar}
              accessibilityLabel="Agregar comentario"
              style={{ minWidth: movil ? 44 : undefined, minHeight: movil ? 44 : undefined, alignItems: "center", justifyContent: "center", padding: 6 }}
            >
              <IconPencil size={16} color={tema.textoSec} />
            </Pressable>
          </>
        )}
      </View>

      {!bloqueada && editando ? (
        <TextInput
          autoFocus
          placeholder="Ej. sin cebolla"
          placeholderTextColor={tema.textoMuted}
          value={l.comentario}
          onChangeText={onComentar}
          onBlur={onBlur}
          style={{
            borderRadius: 10,
            padding: 10,
            fontSize: 14,
            color: tema.texto,
            backgroundColor: tema.fondo,
            borderWidth: 1,
            borderColor: tema.borde,
          }}
        />
      ) : l.comentario ? (
        <Text style={{ color: tema.textoSec, fontSize: 12 }}>
          {l.comentario}
        </Text>
      ) : null}
    </Animated.View>
  );
}

function BotonQty({
  tipo,
  onPress,
  movil,
}: {
  tipo: "mas" | "menos";
  onPress: () => void;
  movil: boolean;
}) {
  const tamano = movil ? 44 : 30;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={tipo === "mas" ? "Aumentar cantidad" : "Disminuir cantidad"}
      onPress={onPress}
      style={({ pressed }) => ({
        width: tamano,
        height: tamano,
        borderRadius: tamano / 2,
        alignItems: "center",
        justifyContent: "center",
        backgroundColor: tema.superficie,
        borderWidth: 1,
        borderColor: tema.borde,
        opacity: pressed ? 0.7 : 1,
      })}
    >
      {tipo === "mas" ? (
        <IconPlus size={14} color={tema.texto} />
      ) : (
        <IconMinus size={14} color={tema.texto} />
      )}
    </Pressable>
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
      <ActivityIndicator color={tema.textoSec} />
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
      <Text style={{ color: tema.texto, fontSize: 15, textAlign: "center" }}>
        {texto}
      </Text>
    </View>
  );
}
