import { ListaLlevar } from "@/components/ListaLlevar";
import { FormularioDomicilio } from "@/components/FormularioDomicilio";
import { LogoNegocio } from "@/components/LogoNegocio";
import {
  fetchCatalogo,
  fetchLogoNegocio,
  fetchMesas,
  fetchNegocioId,
} from "@/features/catalogo/api";
import { buscarProductos } from "@/features/catalogo/buscar";
import type { Carne, Mesa, Producto } from "@/features/catalogo/tipos";
import { useEmpleado } from "@/features/empleados/sesion";
import {
  enviarComanda,
  fetchLlevarAbiertos,
  fetchPedidosAbiertos,
  guardarPedido,
  pasarACaja,
} from "@/features/pedidos/api";
import { totalPedido } from "@/features/pedidos/calculos";
import { useCarrito, type Linea } from "@/features/pedidos/carrito";
import { useRealtimeNegocio } from "@/features/realtime/useRealtimeNegocio";
import { supabase } from "@/lib/supabase";
import { colorHex, iconoDe } from "@/theme/colores";
import {
  IconArrowLeft,
  IconCash,
  IconChevronRight,
  IconLogout,
  IconMinus,
  IconPencil,
  IconPlus,
  IconShoppingBag,
  IconToolsKitchen2,
  IconX,
} from "@/theme/iconos";
import { tema } from "@/theme/tema";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useFocusEffect, useRouter } from "expo-router";
import { useCallback, useEffect, useRef, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  BackHandler,
  Pressable,
  ScrollView,
  Text,
  TextInput,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

const ESTADO_COLOR: Record<string, string> = {
  libre: "#3FB27F",
  ocupada: "#E0A030",
  por_cobrar: "#E5736F",
};

type Atencion = Record<string, { porId: string | null; nombre: string }>;

// Quién tiene abierta cada mesa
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

const stepBtn = {
  width: 44,
  height: 44,
  borderRadius: 14,
  alignItems: "center" as const,
  justifyContent: "center" as const,
  backgroundColor: tema.superficie2,
  borderWidth: 1,
  borderColor: tema.borde,
};

export default function Comandero() {
  const router = useRouter();
  const qc = useQueryClient();
  const insets = useSafeAreaInsets();
  const empleado = useEmpleado((s) => s.empleado);
  const salir = useEmpleado((s) => s.salir);
  const carrito = useCarrito();

  const [vista, setVista] = useState<"mesas" | "comanda">("mesas");
  const [pestana, setPestana] = useState<"menu" | "pedido">("menu");
  const [mesaSel, setMesaSel] = useState<Mesa | null>(null);
  const [esLlevar, setEsLlevar] = useState(false);
  const [formDomicilio, setFormDomicilio] = useState(false);
  const [catId, setCatId] = useState<string | null>(null);
  const [busqueda, setBusqueda] = useState("");
  const [pendiente, setPendiente] = useState<Producto | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [aviso, setAviso] = useState<string | null>(null);

  const [pidiendoNombre, setPidiendoNombre] = useState(false);
  const [nombreNuevo, setNombreNuevo] = useState("");
  const [nombreClienteActivo, setNombreClienteActivo] = useState<string | null>(
    null,
  );

  const ultimoGuardado = useRef<Record<string, string>>({});
  const timers = useRef<Record<string, ReturnType<typeof setTimeout>>>({});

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

  const logo = useQuery({
    queryKey: ["negocio-logo", negocioId],
    queryFn: () => fetchLogoNegocio(negocioId!),
    enabled: !!negocioId,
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

  const llevarAbiertos = useQuery({
    queryKey: ["llevar-abiertos", negocioId],
    queryFn: () => fetchLlevarAbiertos(negocioId!),
    enabled: !!negocioId,
    refetchInterval: 15000,
  });

  useRealtimeNegocio(negocioId);

  const pedido = carrito.activa ? carrito.pedidos[carrito.activa] : null;
  const lineasActivas = (pedido?.lineas ?? []).filter((l) => !l.anulada);
  const sinEnviar = lineasActivas.filter((l) => !l.enviada).length;
  const cuantos = lineasActivas.reduce((s, l) => s + l.cantidad, 0);
  const total = totalPedido(pedido?.lineas ?? []);

  const duenaDeMesa = mesaSel ? atencion.data?.[mesaSel.id] : undefined;
  const bloqueada =
    !!duenaDeMesa &&
    duenaDeMesa.porId !== empleado?.id &&
    empleado?.rol !== "dueno";

  function volverAMesas() {
    setVista("mesas");
    setPestana("menu");
    setPendiente(null);
    setError(null);
    setAviso(null);
    setMesaSel(null);
    setEsLlevar(false);
  }

  function confirmarSalir() {
    Alert.alert("Cerrar sesión", "¿Salir de este celular?", [
      { text: "Cancelar", style: "cancel" },
      {
        text: "Salir",
        style: "destructive",
        onPress: () => {
          salir();
          router.replace("/acceso");
        },
      },
    ]);
  }

  // Botón atrás de Android: dentro de una cuenta regresa a mesas, en mesas pide confirmar
  useFocusEffect(useCallback(() => {
    const sub = BackHandler.addEventListener("hardwareBackPress", () => {
      if (formDomicilio) {
        setFormDomicilio(false);
        return true;
      }
      if (vista === "comanda") {
        volverAMesas();
        return true;
      }
      confirmarSalir();
      return true;
    });
    return () => sub.remove();
  }, [formDomicilio, vista]));

  // Si otro dispositivo cambió la cuenta que estás viendo, la actualizamos
  useEffect(() => {
    if (!abiertos.data || !carrito.activa) return;
    const remota = abiertos.data.find((p) => p.clave === carrito.activa);
    if (!remota || remota.tipo === "domicilio") return;
    const local = carrito.pedidos[remota.clave];
    const pendienteLocal =
      !!local && firma(local.lineas) !== ultimoGuardado.current[remota.clave];
    if (pendienteLocal) return;
    ultimoGuardado.current[remota.clave] = firma(remota.lineas);
    carrito.hidratar([remota]);
  }, [abiertos.dataUpdatedAt]);

  // Guarda cambios con un pequeño retraso, con el PIN de quien comanda
  useEffect(() => {
    if (!negocioId || !empleado || !pedido || pedido.tipo === "domicilio" || bloqueada) return;
    const clave = pedido.clave;
    const tipoPedido = pedido.tipo;
    const pedidoSnapshot = pedido;
    const f = firma(pedido.lineas);
    if (ultimoGuardado.current[clave] === f) return;

    clearTimeout(timers.current[clave]);
    timers.current[clave] = setTimeout(async () => {
      try {
        const id = await guardarPedido(
          negocioId,
          pedidoSnapshot,
          { id: empleado.id, pin: empleado.pin },
          tipoPedido === "llevar" && !pedidoSnapshot.pedidoId
            ? { nombreCliente: nombreClienteActivo }
            : undefined,
        );
        let claveFinal = clave;
        if (id && tipoPedido === "llevar" && clave !== `llevar-${id}`) {
          claveFinal = `llevar-${id}`;
          carrito.renombrar(clave, claveFinal);
        }
        ultimoGuardado.current[claveFinal] = f;
        if (id && id !== pedidoSnapshot.pedidoId) {
          carrito.setPedidoId(claveFinal, id);
        }
        qc.invalidateQueries({ queryKey: ["mesas", negocioId] });
        qc.invalidateQueries({ queryKey: ["abiertos", negocioId] });
        qc.invalidateQueries({ queryKey: ["atencion", negocioId] });
      } catch (e) {
        setError(e instanceof Error ? e.message : "No se pudo guardar");
      }
    }, 400);
  }, [carrito.pedidos, negocioId, empleado, bloqueada]);

  function crearLlevar() {
    const clave = `llevar-nueva-${Date.now()}`;
    setPidiendoNombre(false);
    carrito.abrir({ tipo: "llevar", clave });
    setNombreClienteActivo(nombreNuevo.trim() || null);
    abrirCuenta(clave, { tipo: "llevar", clave });
  }

  function abrirCuenta(
    clave: string,
    abrir: Parameters<typeof carrito.abrir>[0],
  ) {
    setEsLlevar(abrir.tipo === "llevar");
    if (abrir.tipo === "llevar") setMesaSel(null);
    setError(null);
    setAviso(null);
    setPendiente(null);
    setPestana("menu");
    const existente = abiertos.data?.find((p) => p.clave === clave);
    if (existente && !carrito.pedidos[clave]?.lineas.length) {
      ultimoGuardado.current[clave] = firma(existente.lineas);
      carrito.hidratar([existente]);
    }
    carrito.abrir(abrir);
    setVista("comanda");
  }

  function elegirMesa(m: Mesa) {
    setMesaSel(m);
    setEsLlevar(false);
    abrirCuenta(`mesa-${m.id}`, {
      tipo: "mesa",
      mesaId: m.id,
      mesaNumero: m.numero,
    });
  }

  function elegirLlevar() {
    setMesaSel(null);
    setEsLlevar(true);
    setNombreNuevo("");
    setPidiendoNombre(true);
  }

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
    if (bloqueada) return;
    if (p.pide_carne) return setPendiente(p);
    agregar(p, null);
  }

  // Quitar la última unidad siempre pide confirmación
  function menos(l: Linea) {
    if (l.cantidad > 1) return carrito.cambiarCantidad(l.key, -1);
    Alert.alert("¿Quitar del pedido?", l.nombre, [
      { text: "Cancelar", style: "cancel" },
      {
        text: "Quitar",
        style: "destructive",
        onPress: () => carrito.cambiarCantidad(l.key, -1),
      },
    ]);
  }

  async function enviar() {
    if (!pedido || !negocioId || !empleado || sinEnviar === 0) return;
    setBusy(true);
    setError(null);
    setAviso(null);
    try {
      const cred = { id: empleado.id, pin: empleado.pin };
      const id = await guardarPedido(
        negocioId,
        pedido,
        cred,
        pedido.tipo === "llevar" && !pedido.pedidoId
          ? { nombreCliente: nombreClienteActivo }
          : undefined,
      );
      const pedidoId = id ?? pedido.pedidoId;
      if (!pedidoId) throw new Error("No se pudo crear la cuenta");

      const r = await enviarComanda(negocioId, pedidoId, cred);

      setAviso(`Comanda #${r.comanda} enviada a cocina`);
      await qc.invalidateQueries({ queryKey: ["abiertos", negocioId] });
      qc.invalidateQueries({ queryKey: ["mesas", negocioId] });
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
      qc.invalidateQueries({ queryKey: ["mesas", negocioId] });
      qc.invalidateQueries({ queryKey: ["abiertos", negocioId] });
      qc.invalidateQueries({ queryKey: ["atencion", negocioId] });
      volverAMesas();
      Alert.alert("Listo", "La cuenta pasó a caja");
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
        <Text style={{ color: tema.texto, textAlign: "center", fontSize: 15 }}>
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
  const enPedido = (productoId: string) =>
    lineasActivas
      .filter((l) => l.productoId === productoId)
      .reduce((s, l) => s + l.cantidad, 0);

  // ---------- Vista de mesas ----------
  if (vista === "mesas") {
    return (
      <View
        style={{ flex: 1, backgroundColor: tema.fondo, paddingTop: insets.top }}
      >
        <View
          style={{
            flexDirection: "row",
            alignItems: "center",
            justifyContent: "space-between",
            paddingHorizontal: 16,
            paddingVertical: 12,
          }}
        >
          <View
            style={{
              flexDirection: "row",
              alignItems: "center",
              gap: 12,
              flex: 1,
            }}
          >
            <LogoNegocio
              url={logo.data}
              nombre={nombreNegocio.data ?? ""}
              tamano={44}
            />
            <View style={{ flex: 1 }}>
              <Text
                numberOfLines={1}
                style={{ color: tema.textoSec, fontSize: 12 }}
              >
                {nombreNegocio.data ?? ""}
              </Text>
              <Text
                numberOfLines={1}
                style={{ color: tema.texto, fontSize: 18, fontWeight: "700" }}
              >
                {empleado?.nombre}
              </Text>
            </View>
          </View>

          <Pressable
            onPress={confirmarSalir}
            hitSlop={10}
            style={({ pressed }) => ({
              flexDirection: "row",
              alignItems: "center",
              gap: 6,
              paddingVertical: 10,
              paddingHorizontal: 14,
              borderRadius: 12,
              backgroundColor: tema.superficie,
              opacity: pressed ? 0.7 : 1,
            })}
          >
            <IconLogout size={16} color={tema.textoSec} />
            <Text style={{ color: tema.textoSec, fontSize: 14 }}>Salir</Text>
          </Pressable>
        </View>

        <ScrollView
          keyboardShouldPersistTaps="handled"
          contentContainerStyle={{
            padding: 16,
            gap: 22,
            paddingBottom: insets.bottom + 24,
          }}
        >
          {empleado?.rol !== "cocinero" && (formDomicilio ? (
            <FormularioDomicilio
              onConfirmar={(domicilio) => {
                carrito.abrir({ tipo: "domicilio", domicilio });
                setFormDomicilio(false);
                router.push({ pathname: "/", params: { tipo: "domicilio" } });
              }}
              onCancelar={() => setFormDomicilio(false)}
            />
          ) : (
            <Pressable
              accessibilityRole="button"
              onPress={() => setFormDomicilio(true)}
              style={{
                flexDirection: "row",
                alignItems: "center",
                gap: 10,
                minHeight: 48,
                paddingHorizontal: 14,
                borderRadius: 12,
                backgroundColor: tema.superficie,
              }}
            >
              <IconShoppingBag size={20} color={tema.acento} />
              <Text style={{ color: tema.texto, fontWeight: "600" }}>Domicilio</Text>
            </Pressable>
          ))}
          <Pressable
            onPress={elegirLlevar}
            style={({ pressed }) => ({
              flexDirection: "row",
              alignItems: "center",
              gap: 14,
              padding: 18,
              borderRadius: 18,
              borderWidth: 1,
              borderColor: "#3B8F7A",
              backgroundColor: "#3B8F7A22",
              opacity: pressed ? 0.85 : 1,
            })}
          >
            <IconShoppingBag size={24} color="#3B8F7A" />
            <View style={{ flex: 1 }}>
              <Text
                style={{ color: tema.texto, fontSize: 17, fontWeight: "600" }}
              >
                Para llevar
              </Text>
              <Text style={{ color: tema.textoSec, fontSize: 13 }}>
                Pedido sin mesa
              </Text>
            </View>
            <IconChevronRight size={20} color={tema.textoSec} />
          </Pressable>

          {pidiendoNombre && (
            <View
              style={{
                gap: 14,
                padding: 18,
                borderRadius: 18,
                borderWidth: 1,
                borderColor: "#3B8F7A",
                backgroundColor: tema.superficie,
              }}
            >
              <Text
                style={{ color: tema.texto, fontSize: 16, fontWeight: "600" }}
              >
                ¿A nombre de quién?
              </Text>
              <Text style={{ color: tema.textoSec, fontSize: 13 }}>
                Opcional. Sirve para identificar el pedido en la lista.
              </Text>

              <TextInput
                autoFocus
                value={nombreNuevo}
                onChangeText={setNombreNuevo}
                placeholder="Nombre del cliente"
                placeholderTextColor={tema.textoMuted}
                onSubmitEditing={crearLlevar}
                returnKeyType="done"
                style={{
                  height: 48,
                  paddingHorizontal: 14,
                  borderRadius: 12,
                  fontSize: 16,
                  color: tema.texto,
                  backgroundColor: tema.fondo,
                  borderWidth: 1,
                  borderColor: tema.borde,
                }}
              />

              <View style={{ flexDirection: "row", gap: 10 }}>
                <Pressable
                  onPress={() => setPidiendoNombre(false)}
                  style={({ pressed }) => ({
                    flex: 1,
                    alignItems: "center",
                    paddingVertical: 14,
                    borderRadius: 14,
                    borderWidth: 1,
                    borderColor: tema.borde,
                    opacity: pressed ? 0.7 : 1,
                  })}
                >
                  <Text style={{ color: tema.textoSec, fontSize: 15 }}>
                    Cancelar
                  </Text>
                </Pressable>

                <Pressable
                  onPress={crearLlevar}
                  style={({ pressed }) => ({
                    flex: 1,
                    alignItems: "center",
                    paddingVertical: 14,
                    borderRadius: 14,
                    backgroundColor: "#3B8F7A",
                    opacity: pressed ? 0.9 : 1,
                  })}
                >
                  <Text
                    style={{ color: "#fff", fontSize: 15, fontWeight: "600" }}
                  >
                    Crear cuenta
                  </Text>
                </Pressable>
              </View>
            </View>
          )}

          <ListaLlevar
            cuentas={llevarAbiertos.data ?? []}
            ahora={Date.now()}
            onElegir={(c) =>
              abrirCuenta(c.pedidoClave, {
                tipo: "llevar",
                clave: c.pedidoClave,
              })
            }
          />

          <View style={{ gap: 12 }}>
            <Text
              style={{ color: tema.textoSec, fontSize: 12, letterSpacing: 0.6 }}
            >
              MESAS
            </Text>
            <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 10 }}>
              {(mesas.data ?? []).map((m) => {
                const at = atencion.data?.[m.id];
                const color = ESTADO_COLOR[m.estado] ?? tema.textoMuted;
                return (
                  <Pressable
                    key={m.id}
                    onPress={() => elegirMesa(m)}
                    style={({ pressed }) => ({
                      width: "31.5%",
                      minHeight: 100,
                      padding: 14,
                      borderRadius: 18,
                      borderWidth: 1,
                      borderColor: at ? color : tema.borde,
                      backgroundColor: tema.superficie,
                      justifyContent: "space-between",
                      opacity: pressed ? 0.85 : 1,
                    })}
                  >
                    <View
                      style={{
                        flexDirection: "row",
                        justifyContent: "space-between",
                        alignItems: "center",
                      }}
                    >
                      <Text
                        style={{
                          color: tema.texto,
                          fontSize: 24,
                          fontWeight: "700",
                        }}
                      >
                        {m.numero}
                      </Text>
                      <View
                        style={{
                          width: 10,
                          height: 10,
                          borderRadius: 5,
                          backgroundColor: color,
                        }}
                      />
                    </View>
                    <Text
                      numberOfLines={1}
                      style={{
                        color: at ? tema.textoSec : tema.textoMuted,
                        fontSize: 12,
                      }}
                    >
                      {at
                        ? at.nombre
                        : m.estado === "libre"
                          ? "Libre"
                          : "Ocupada"}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
          </View>
        </ScrollView>
      </View>
    );
  }

  // ---------- Vista de cuenta ----------
  const titulo = esLlevar
    ? "Para llevar"
    : `Mesa ${mesaSel?.numero ?? pedido?.mesaNumero ?? ""}`;

  return (
    <View
      style={{ flex: 1, backgroundColor: tema.fondo, paddingTop: insets.top }}
    >
      {/* Barra: regresar a mesas */}
      <View
        style={{
          flexDirection: "row",
          alignItems: "center",
          gap: 12,
          paddingHorizontal: 12,
          paddingVertical: 10,
          borderBottomWidth: 1,
          borderColor: tema.borde,
        }}
      >
        <Pressable
          onPress={volverAMesas}
          hitSlop={10}
          style={({ pressed }) => ({
            width: 46,
            height: 46,
            borderRadius: 23,
            alignItems: "center",
            justifyContent: "center",
            backgroundColor: tema.superficie,
            opacity: pressed ? 0.7 : 1,
          })}
        >
          <IconArrowLeft size={22} color={tema.texto} />
        </Pressable>

        <View style={{ flex: 1 }}>
          <Text style={{ color: tema.texto, fontSize: 19, fontWeight: "700" }}>
            {titulo}
          </Text>
          <Text style={{ color: tema.textoSec, fontSize: 12 }}>
            {bloqueada
              ? `Atiende ${duenaDeMesa?.nombre}`
              : `Atiende ${duenaDeMesa?.nombre ?? empleado?.nombre ?? ""}`}
          </Text>
        </View>
      </View>

      {/* Pestañas: menú para agregar, pedido para revisar y enviar */}
      <View
        style={{
          flexDirection: "row",
          margin: 12,
          padding: 4,
          gap: 4,
          borderRadius: 14,
          backgroundColor: tema.superficie,
        }}
      >
        {(["menu", "pedido"] as const).map((p) => {
          const activo = pestana === p;
          return (
            <Pressable
              key={p}
              onPress={() => {
                setPestana(p);
                setAviso(null);
              }}
              style={{
                flex: 1,
                minHeight: 46,
                alignItems: "center",
                justifyContent: "center",
                borderRadius: 11,
                backgroundColor: activo ? tema.acento : "transparent",
              }}
            >
              <Text
                style={{
                  color: activo ? "#fff" : tema.textoSec,
                  fontSize: 15,
                  fontWeight: "600",
                }}
              >
                {p === "menu"
                  ? "Menú"
                  : `Pedido${cuantos ? ` · ${cuantos}` : ""}`}
              </Text>
            </Pressable>
          );
        })}
      </View>

      {bloqueada && (
        <View
          style={{
            marginHorizontal: 12,
            marginBottom: 8,
            padding: 12,
            borderRadius: 12,
            backgroundColor: "#3A2A2C",
          }}
        >
          <Text style={{ color: tema.peligro, fontSize: 13 }}>
            Esta mesa la atiende {duenaDeMesa?.nombre}. Solo puede modificarla
            quien la abrió.
          </Text>
        </View>
      )}

      {pestana === "menu" ? (
        <View style={{ flex: 1 }}>
          <ScrollView style={{ flex: 1 }} keyboardShouldPersistTaps="handled"
            contentContainerStyle={{ padding: 12, gap: 12 }}>
            {/* Categorías */}
            <View
              style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}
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
                      maxWidth: "100%",
                      minHeight: 44,
                      paddingHorizontal: 14,
                      borderRadius: 12,
                      borderWidth: 1,
                      borderColor: activa ? color : tema.borde,
                      backgroundColor: activa ? color : tema.superficie,
                    }}
                  >
                    <Icono size={16} color={activa ? "#fff" : color} />
                    <Text
                      style={{
                        color: activa ? "#fff" : tema.texto,
                        fontSize: 14,
                        flexShrink: 1,
                      }}
                    >
                      {c.nombre}
                    </Text>
                  </Pressable>
                );
              })}
            </View>

            <TextInput
              value={busqueda}
              onChangeText={setBusqueda}
              placeholder="Buscar producto"
              placeholderTextColor={tema.textoMuted}
              editable={!bloqueada}
              style={{
                height: 46,
                paddingHorizontal: 14,
                borderRadius: 12,
                fontSize: 15,
                color: tema.texto,
                backgroundColor: tema.superficie,
                borderWidth: 1,
                borderColor: tema.borde,
              }}
            />

            {/* Productos */}
            <View
              style={{
                flexDirection: "row",
                flexWrap: "wrap",
                gap: 10,
              }}
            >
              {productosVisibles.map((p) => {
                const cat = categorias.find((c) => c.id === p.categoria_id);
                const color = colorHex(cat?.color ?? "c-gray");
                const n = enPedido(p.id);
                return (
                  <Pressable
                    key={p.id}
                    onPress={() => tocar(p)}
                    disabled={bloqueada}
                    style={({ pressed }) => ({
                      width: "48%",
                      minHeight: 84,
                      padding: 12,
                      gap: 6,
                      borderRadius: 16,
                      borderWidth: 1,
                      borderColor: tema.borde,
                      borderLeftWidth: 5,
                      borderLeftColor: color,
                      backgroundColor: tema.superficie,
                      opacity: bloqueada ? 0.4 : pressed ? 0.85 : 1,
                    })}
                  >
                    <View
                      style={{
                        flexDirection: "row",
                        justifyContent: "space-between",
                        gap: 6,
                      }}
                    >
                      <Text
                        style={{
                          flex: 1,
                          minWidth: 0,
                          color: tema.texto,
                          fontSize: 15,
                          fontWeight: "600",
                        }}
                      >
                        {p.nombre}
                      </Text>
                      {n > 0 && (
                        <View
                          style={{
                            minWidth: 26,
                            height: 26,
                            paddingHorizontal: 6,
                            borderRadius: 13,
                            alignItems: "center",
                            justifyContent: "center",
                            backgroundColor: color,
                          }}
                        >
                          <Text
                            style={{
                              color: "#fff",
                              fontSize: 12,
                              fontWeight: "700",
                            }}
                          >
                            {n}
                          </Text>
                        </View>
                      )}
                    </View>
                    <Text style={{ color: tema.textoSec, fontSize: 14 }}>
                      ${Number(p.precio).toFixed(2)}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
          </ScrollView>

          {/* Acceso al pedido debajo del menú */}
          {lineasActivas.length > 0 && !pendiente && (
            <Pressable
              onPress={() => setPestana("pedido")}
              style={({ pressed }) => ({
                marginHorizontal: 12,
                marginVertical: 12,
                marginBottom: insets.bottom + 12,
                flexDirection: "row",
                flexWrap: "wrap",
                alignItems: "center",
                justifyContent: "space-between",
                gap: 8,
                paddingVertical: 16,
                paddingHorizontal: 18,
                borderRadius: 18,
                backgroundColor: tema.acento,
                opacity: pressed ? 0.9 : 1,
              })}
            >
              <View style={{ gap: 2 }}>
                <Text style={{ color: "#fff", fontSize: 13 }}>{cuantos} producto{cuantos === 1 ? "" : "s"}</Text>
                <Text style={{ color: "#fff", fontSize: 16, fontWeight: "700" }}>${total.toFixed(2)}</Text>
              </View>
              <View
                style={{ flexDirection: "row", alignItems: "center", gap: 4 }}
              >
                <Text
                  style={{ color: "#fff", fontSize: 16, fontWeight: "600" }}
                >
                  Ver pedido
                </Text>
                <IconChevronRight size={20} color="#fff" />
              </View>
            </Pressable>
          )}

          {/* Selector de carne */}
          {pendiente && (
            <View
              style={{
                position: "absolute",
                left: 0,
                right: 0,
                bottom: 0,
                maxHeight: "60%",
                paddingTop: 18,
                paddingHorizontal: 18,
                paddingBottom: insets.bottom + 18,
                gap: 14,
                borderTopLeftRadius: 22,
                borderTopRightRadius: 22,
                borderTopWidth: 1,
                borderColor: tema.borde,
                backgroundColor: tema.superficie,
              }}
            >
              <View
                style={{
                  flexDirection: "row",
                  alignItems: "center",
                  justifyContent: "space-between",
                }}
              >
                <Text
                  style={{
                    color: tema.texto,
                    fontSize: 17,
                    fontWeight: "600",
                    flex: 1,
                  }}
                >
                  ¿Qué carne para {pendiente.nombre}?
                </Text>
                <Pressable
                  onPress={() => setPendiente(null)}
                  hitSlop={10}
                  style={{ padding: 6 }}
                >
                  <IconX size={20} color={tema.textoSec} />
                </Pressable>
              </View>

              <ScrollView keyboardShouldPersistTaps="handled" style={{ flexGrow: 0, flexShrink: 1 }} contentContainerStyle={{ gap: 8 }}>
                {carnes.map((c) => (
                  <Pressable
                    key={c.id}
                    onPress={() => agregar(pendiente, c)}
                    style={({ pressed }) => ({
                      flexDirection: "row",
                      justifyContent: "space-between",
                      alignItems: "center",
                      gap: 10,
                      minHeight: 56,
                      paddingHorizontal: 16,
                      paddingVertical: 10,
                      borderRadius: 14,
                      backgroundColor: tema.superficie2,
                      opacity: pressed ? 0.8 : 1,
                    })}
                  >
                    <Text style={{ flex: 1, minWidth: 0, color: tema.texto, fontSize: 16 }}>
                      {c.nombre}
                    </Text>
                    {Number(c.precio_extra) > 0 && (
                      <Text style={{ flexShrink: 0, color: tema.textoSec, fontSize: 14 }}>
                        +${Number(c.precio_extra).toFixed(2)}
                      </Text>
                    )}
                  </Pressable>
                ))}
              </ScrollView>
            </View>
          )}
        </View>
      ) : (
        <View style={{ flex: 1 }}>
          {/* Líneas del pedido */}
          <ScrollView
            style={{ flex: 1 }}
            contentContainerStyle={{ padding: 12, gap: 10 }}
          >
            {(pedido?.lineas.length ?? 0) === 0 && (
              <Text
                style={{
                  color: tema.textoMuted,
                  fontSize: 15,
                  textAlign: "center",
                  marginTop: 40,
                }}
              >
                Aún no hay productos. Agrégalos desde el menú.
              </Text>
            )}
            {pedido?.lineas.map((l) => (
              <LineaCard
                key={l.key}
                linea={l}
                editable={!bloqueada}
                onMas={() => carrito.cambiarCantidad(l.key, 1)}
                onMenos={() => menos(l)}
                onComentar={(t) => carrito.comentar(l.key, t)}
              />
            ))}
          </ScrollView>

          {/* Pie fijo: total y acciones */}
          <View
            style={{
              gap: 10,
              paddingHorizontal: 16,
              paddingTop: 12,
              paddingBottom: insets.bottom + 12,
              borderTopWidth: 1,
              borderColor: tema.borde,
              backgroundColor: tema.superficie,
            }}
          >
            {(error || aviso) && (
              <Text
                style={{
                  color: error ? tema.peligro : "#3FB27F",
                  fontSize: 13,
                }}
              >
                {error ?? aviso}
              </Text>
            )}

            <View
              style={{
                flexDirection: "row",
                flexWrap: "wrap",
                justifyContent: "space-between",
                alignItems: "center",
                gap: 8,
              }}
            >
              <Text style={{ color: tema.textoSec, fontSize: 15 }}>
                Total · {cuantos} producto{cuantos === 1 ? "" : "s"}
              </Text>
              <Text
                style={{ color: tema.texto, fontSize: 26, fontWeight: "700" }}
              >
                ${total.toFixed(2)}
              </Text>
            </View>

            {sinEnviar > 0 && !bloqueada && (
              <Text style={{ color: "#E0A030", fontSize: 12 }}>
                Faltan {sinEnviar} producto(s) por enviar a cocina
              </Text>
            )}

            <BotonGrande
              texto={
                sinEnviar ? `Enviar a cocina (${sinEnviar})` : "Enviar a cocina"
              }
              color="#D85A30"
              icono={<IconToolsKitchen2 size={20} color="#fff" />}
              onPress={enviar}
              disabled={!sinEnviar || busy || bloqueada}
              cargando={busy && sinEnviar > 0}
            />

            <BotonGrande
              texto="Pasar a caja"
              color={tema.acento}
              icono={<IconCash size={20} color="#fff" />}
              onPress={pasar}
              disabled={
                !pedido?.pedidoId ||
                sinEnviar > 0 ||
                lineasActivas.length === 0 ||
                busy ||
                bloqueada
              }
            />
          </View>
        </View>
      )}
    </View>
  );
}

function LineaCard({
  linea: l,
  editable,
  onMas,
  onMenos,
  onComentar,
}: {
  linea: Linea;
  editable: boolean;
  onMas: () => void;
  onMenos: () => void;
  onComentar: (t: string) => void;
}) {
  const [nota, setNota] = useState(false);
  const soloLectura = !editable || l.enviada || l.anulada;

  return (
    <View
      style={{
        gap: 10,
        padding: 14,
        borderRadius: 16,
        backgroundColor: tema.superficie,
        borderLeftWidth: 5,
        borderLeftColor: l.anulada ? tema.peligro : colorHex(l.color),
        opacity: l.anulada ? 0.5 : 1,
      }}
    >
      <View style={{ flexDirection: "row", flexWrap: "wrap", alignItems: "center", gap: 10 }}>
        <View style={{ width: "100%", minWidth: 0, gap: 3 }}>
          <Text
            style={{
              color: tema.texto,
              fontSize: 16,
              fontWeight: "600",
              textDecorationLine: l.anulada ? "line-through" : "none",
            }}
          >
            {l.nombre}
          </Text>
          <Text style={{ color: tema.textoSec, fontSize: 13 }}>
            ${Number(l.precioUnitario).toFixed(2)} c/u
          </Text>
          {l.anulada && (
            <Text style={{ color: tema.peligro, fontSize: 12 }}>Anulada</Text>
          )}
        </View>

        {soloLectura ? (
          <View style={{ flexDirection: "row", flexWrap: "wrap", alignItems: "center", gap: 8 }}>
            <Text
              style={{ color: tema.texto, fontSize: 18, fontWeight: "700" }}
            >
              ×{l.cantidad}
            </Text>
            {l.enviada && (
              <Text style={{ color: tema.textoSec, fontSize: 11 }}>
                En cocina · C-{l.comandaNumero ?? "?"}
              </Text>
            )}
          </View>
        ) : (
          <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
            <Pressable onPress={onMenos} hitSlop={6} style={stepBtn}>
              <IconMinus size={18} color={tema.texto} />
            </Pressable>
            <Text
              style={{
                color: tema.texto,
                fontSize: 18,
                fontWeight: "700",
                minWidth: 26,
                textAlign: "center",
              }}
            >
              {l.cantidad}
            </Text>
            <Pressable onPress={onMas} hitSlop={6} style={stepBtn}>
              <IconPlus size={18} color={tema.texto} />
            </Pressable>
          </View>
        )}
      </View>

      {!soloLectura && (
        <>
          <Pressable
            onPress={() => setNota((v) => !v)}
            style={{
              flexDirection: "row",
              alignItems: "center",
              gap: 6,
              alignSelf: "flex-start",
            }}
          >
            <IconPencil size={14} color={tema.textoSec} />
            <Text style={{ color: tema.textoSec, fontSize: 13 }}>
              {l.comentario ? "Editar nota" : "Agregar nota"}
            </Text>
          </Pressable>

          {nota && (
            <TextInput
              autoFocus
              placeholder="Ej. sin cebolla"
              placeholderTextColor={tema.textoMuted}
              value={l.comentario}
              onChangeText={onComentar}
              onBlur={() => setNota(false)}
              style={{
                height: 44,
                paddingHorizontal: 12,
                borderRadius: 10,
                fontSize: 15,
                color: tema.texto,
                backgroundColor: tema.fondo,
                borderWidth: 1,
                borderColor: tema.borde,
              }}
            />
          )}
        </>
      )}

      {soloLectura && l.comentario ? (
        <Text style={{ color: "#E0A030", fontSize: 13 }}>{l.comentario}</Text>
      ) : null}
    </View>
  );
}

function BotonGrande({
  texto,
  color,
  icono,
  onPress,
  disabled,
  cargando,
}: {
  texto: string;
  color: string;
  icono: React.ReactNode;
  onPress: () => void;
  disabled?: boolean;
  cargando?: boolean;
}) {
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      style={({ pressed }) => ({
        minHeight: 58,
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "center",
        gap: 10,
        borderRadius: 16,
        backgroundColor: color,
        opacity: disabled ? 0.4 : pressed ? 0.9 : 1,
      })}
    >
      {cargando ? <ActivityIndicator color="#fff" /> : icono}
      <Text style={{ color: "#fff", fontSize: 17, fontWeight: "600" }}>
        {texto}
      </Text>
    </Pressable>
  );
}
