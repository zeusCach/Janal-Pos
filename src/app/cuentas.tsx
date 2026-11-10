import { EstadoSync } from "@/components/EstadoSync";
import { ModalCobro } from "@/components/ModalCobro";
import { ModalTicket } from "@/components/ModalTicket";
import { fetchNegocioId } from "@/features/catalogo/api";
import { useEmpleado } from "@/features/empleados/sesion";
import {
  anularLinea,
  cancelarCuenta,
  cobrarPedido,
  fetchCuentas,
  fetchTicket,
  type Cuenta,
  type CuentaItem,
  type Ticket,
} from "@/features/pedidos/api";
import type { Pedido } from "@/features/pedidos/carrito";
import { useEsEscritorio } from "@/hooks/useAnchoPantalla";
import { tema } from "@/theme/tema";
import { IconArrowLeft, IconCash } from "@/theme/iconos";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useRouter } from "expo-router";
import { useMemo, useState } from "react";
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  Text,
  TextInput,
  View,
} from "react-native";
import Animated, { FadeIn } from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";

type Tab = "secciones" | "por_cobrar" | "cobradas" | "canceladas";

const MOTIVOS = ["Cliente se retiró", "Error de captura", "Pedido duplicado"];
const MOTIVOS_LINEA = [
  "Cliente lo quitó",
  "Error de captura",
  "No había ingrediente",
];
const METODO: Record<string, string> = {
  efectivo: "Efectivo",
  tarjeta: "Tarjeta",
  transferencia: "Transferencia",
};

const money = (n: number) => `$${Number(n).toFixed(2)}`;
const hora = (iso: string | null) =>
  iso
    ? new Date(iso).toLocaleTimeString("es-MX", {
        hour: "numeric",
        minute: "2-digit",
      })
    : "";
const titulo = (c: Cuenta) =>
  c.tipo === "mesa" ? `Mesa ${c.mesaNumero}` : "Para llevar";

// Convierte la cuenta en el Pedido que espera cobrarPedido (sin líneas anuladas)
function aPedido(c: Cuenta): Pedido {
  return {
    clave: c.tipo === "mesa" ? `mesa-${c.mesaId}` : "llevar",
    pedidoId: c.id,
    tipo: c.tipo,
    mesaId: c.mesaId,
    mesaNumero: c.mesaNumero,
    lineas: c.items
      .filter((i) => !i.anulada)
      .map((i, idx) => ({
        key: `${c.id}-${idx}`,
        productoId: i.productoId,
        nombre: i.nombre,
        color: "c-gray",
        icono: null,
        precioUnitario: i.precio,
        cantidad: i.cantidad,
        carneId: i.carneId,
        comentario: i.comentario ?? "",
        enviada: i.enviada,
        comandaNumero: i.comanda,
      })),
  };
}

export default function Cuentas() {
  const compacto = !useEsEscritorio();
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const qc = useQueryClient();
  const empleado = useEmpleado((s) => s.empleado);

  const [tab, setTab] = useState<Tab>("secciones");
  const [seleccionadaId, setSeleccionadaId] = useState<string | null>(null);
  const [motivo, setMotivo] = useState("");
  const [cancelando, setCancelando] = useState(false);
  const [cobroAbierto, setCobroAbierto] = useState(false);
  const [cobrando, setCobrando] = useState(false);
  const [ticket, setTicket] = useState<Ticket | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [desde] = useState(() => {
    const d = new Date();
    d.setHours(0, 0, 0, 0);
    return d.toISOString();
  });

  const negocio = useQuery({ queryKey: ["negocio"], queryFn: fetchNegocioId });
  const negocioId = negocio.data ?? null;

  const cuentas = useQuery({
    queryKey: ["cuentas", negocioId, desde],
    queryFn: () => fetchCuentas(negocioId!, desde),
    enabled: !!negocioId,
    refetchInterval: 5000,
  });

  const ultimaCuentas = cuentas.dataUpdatedAt;

  const todas = cuentas.data ?? [];
  const abiertas = todas.filter((c) => c.estado === "abierto");
  const porCobrar = abiertas.filter((c) => c.comandas > 0);
  const cobradas = todas.filter((c) => c.estado === "cobrado");
  const canceladas = todas.filter((c) => c.estado === "cancelado");

  const tabs: { id: Tab; texto: string; n: number }[] = [
    { id: "secciones", texto: "Secciones", n: abiertas.length },
    { id: "por_cobrar", texto: "Por cobrar", n: porCobrar.length },
    { id: "cobradas", texto: "Cobradas", n: cobradas.length },
    { id: "canceladas", texto: "Canceladas", n: canceladas.length },
  ];

  const lista =
    tab === "secciones"
      ? abiertas
      : tab === "por_cobrar"
        ? porCobrar
        : tab === "cobradas"
          ? cobradas
          : canceladas;

  const mesas = lista
    .filter((c) => c.tipo === "mesa")
    .sort((a, b) => (a.mesaNumero ?? 0) - (b.mesaNumero ?? 0));
  const llevar = lista.filter((c) => c.tipo === "llevar");

  const seleccionada = useMemo(
    () => todas.find((c) => c.id === seleccionadaId) ?? null,
    [todas, seleccionadaId],
  );

  const puedeCancelar = !!empleado && empleado.rol !== "cocinero";
  const puedeCobrar = !!empleado && empleado.rol !== "cocinero";
  const puedeAnular =
    !!empleado && (empleado.rol === "dueno" || empleado.rol === "servicio");

  function seleccionar(c: Cuenta) {
    setSeleccionadaId(c.id);
    setCancelando(false);
    setMotivo("");
    setErr(null);
  }

  function abrirEnVenta(c: Cuenta) {
    router.push({ pathname: "/", params: { pedidoCuenta: c.id } });
  }

  async function verTicket(c: Cuenta) {
    try {
      setTicket(await fetchTicket(c.id));
    } catch (e) {
      setErr(e instanceof Error ? e.message : "No se pudo cargar el ticket");
    }
  }

  async function cobrar(
    metodo: "efectivo" | "tarjeta" | "transferencia",
    recibido: number | null,
    propina: number,
  ) {
    if (!seleccionada || !negocioId || !empleado) return;
    setCobrando(true);
    setErr(null);
    try {
      const res = await cobrarPedido(
        negocioId,
        aPedido(seleccionada),
        metodo,
        recibido,
        { id: empleado.id, pin: empleado.pin },
        propina,
      );
      setCobroAbierto(false);
      setSeleccionadaId(null);
      qc.invalidateQueries({ queryKey: ["cuentas"] });
      qc.invalidateQueries({ queryKey: ["abiertos"] });
      qc.invalidateQueries({ queryKey: ["mesas"] });
      try {
        setTicket(await fetchTicket(res.pedido_id));
      } catch {
        setErr("Cobro guardado, pero no se pudo cargar el ticket.");
      }
    } catch (e) {
      setErr(e instanceof Error ? e.message : "No se pudo cobrar");
    } finally {
      setCobrando(false);
    }
  }

  async function confirmarCancelar() {
    if (!seleccionada || !negocioId || !empleado) return;
    if (!motivo.trim()) return setErr("Escribe el motivo");
    try {
      await cancelarCuenta(
        negocioId,
        seleccionada.id,
        { id: empleado.id, pin: empleado.pin },
        motivo.trim(),
      );
      setSeleccionadaId(null);
      setCancelando(false);
      setMotivo("");
      qc.invalidateQueries({ queryKey: ["cuentas"] });
      qc.invalidateQueries({ queryKey: ["abiertos"] });
      qc.invalidateQueries({ queryKey: ["mesas"] });
    } catch (e) {
      setErr(e instanceof Error ? e.message : "No se pudo cancelar");
    }
  }

  async function anularItem(itemId: string, motivoLinea: string) {
    if (!negocioId || !empleado) return;
    await anularLinea(
      negocioId,
      itemId,
      { id: empleado.id, pin: empleado.pin },
      motivoLinea,
    );
    qc.invalidateQueries({ queryKey: ["cuentas"] });
    qc.invalidateQueries({ queryKey: ["abiertos"] });
    qc.invalidateQueries({ queryKey: ["comandas"] });
  }

  return (
    <View style={{ flex: 1, backgroundColor: tema.fondo, paddingTop: compacto ? insets.top : 0, paddingBottom: compacto ? insets.bottom : 0 }}>
      {/* Barra superior */}
      <View
        style={{
          flexDirection: "row",
          alignItems: "center",
          justifyContent: "space-between",
          flexWrap: "wrap",
          gap: 8,
          paddingHorizontal: compacto ? 12 : 20,
          minHeight: 56,
          paddingVertical: 8,
          borderBottomWidth: 1,
          borderColor: tema.borde,
        }}
      >
        <Pressable
          accessibilityRole="button"
          onPress={() => compacto && seleccionada ? setSeleccionadaId(null) : router.back()}
          style={({ pressed }) => ({
            flexDirection: "row",
            alignItems: "center",
            gap: 6,
            opacity: pressed ? 0.6 : 1,
          })}
        >
          <IconArrowLeft size={18} color={tema.textoSec} />
          <Text style={{ color: tema.textoSec, fontSize: 14 }}>{compacto && seleccionada ? "Lista" : "Venta"}</Text>
        </Pressable>
        <Text style={{ color: tema.texto, fontSize: 15, fontWeight: "600" }}>
          Cuentas
        </Text>
        <View style={{ alignItems: "flex-end" }}>
          <EstadoSync ultimaActualizacion={ultimaCuentas} />
        </View>
      </View>

      <View style={{ flex: 1, flexDirection: "row" }}>
        {/* IZQUIERDA: secciones y lista */}
        <View
          style={compacto ? { flex: 1, display: seleccionada ? "none" : "flex" } : { width: 380, borderRightWidth: 1, borderColor: tema.borde }}
        >
          <View
            style={{
              flexDirection: "row",
              flexWrap: "wrap",
              gap: 4,
              padding: 12,
              borderBottomWidth: 1,
              borderColor: tema.borde,
            }}
          >
            {tabs.map((t) => {
              const activo = tab === t.id;
              return (
                <Pressable
                  key={t.id}
                  onPress={() => {
                    setTab(t.id);
                    setSeleccionadaId(null);
                  }}
                  style={{
                    flexDirection: "row",
                    alignItems: "center",
                    gap: 6,
                    minHeight: 44,
                    paddingHorizontal: 12,
                    borderRadius: 8,
                    backgroundColor: activo ? tema.superficie2 : "transparent",
                  }}
                >
                  <Text
                    style={{
                      color: activo ? tema.texto : tema.textoSec,
                      fontSize: 13,
                      fontWeight: activo ? "600" : "400",
                    }}
                  >
                    {t.texto}
                  </Text>
                  {t.n > 0 && (
                    <Text
                      style={{
                        color: activo ? tema.acento : tema.textoMuted,
                        fontSize: 12,
                        fontWeight: "600",
                      }}
                    >
                      {t.n}
                    </Text>
                  )}
                </Pressable>
              );
            })}
          </View>

          <ScrollView contentContainerStyle={{ paddingVertical: 8 }}>
            {cuentas.isLoading && (
              <View style={{ padding: 24 }}>
                <ActivityIndicator color={tema.textoSec} />
              </View>
            )}
            {cuentas.error && (
              <Text style={{ color: tema.peligro, fontSize: 13, padding: 16 }}>
                {(cuentas.error as Error).message}
              </Text>
            )}
            {!cuentas.isLoading && lista.length === 0 && (
              <Text
                style={{ color: tema.textoMuted, fontSize: 14, padding: 16 }}
              >
                {tab === "por_cobrar"
                  ? "No hay cuentas por cobrar"
                  : "Sin cuentas en esta sección"}
              </Text>
            )}

            {tab === "secciones" && mesas.length > 0 && (
              <Grupo titulo="Mesas" cantidad={mesas.length}>
                {mesas.map((c) => (
                  <Fila
                    key={c.id}
                    c={c}
                    activa={seleccionadaId === c.id}
                    onPress={() => seleccionar(c)}
                  />
                ))}
              </Grupo>
            )}

            {tab === "secciones" && llevar.length > 0 && (
              <Grupo titulo="Para llevar" cantidad={llevar.length}>
                {llevar.map((c) => (
                  <Fila
                    key={c.id}
                    c={c}
                    activa={seleccionadaId === c.id}
                    onPress={() => seleccionar(c)}
                  />
                ))}
              </Grupo>
            )}

            {tab !== "secciones" &&
              lista.map((c) => (
                <Fila
                  key={c.id}
                  c={c}
                  activa={seleccionadaId === c.id}
                  onPress={() => seleccionar(c)}
                />
              ))}
          </ScrollView>
        </View>

        {/* DERECHA: detalle de la cuenta */}
        <View style={{ flex: 1, minWidth: 0, display: compacto && !seleccionada ? "none" : "flex" }}>
          {!seleccionada ? (
            <View
              style={{
                flex: 1,
                alignItems: "center",
                justifyContent: "center",
                gap: 6,
              }}
            >
              <Text style={{ color: tema.textoSec, fontSize: 15 }}>
                Selecciona una cuenta
              </Text>
              <Text style={{ color: tema.textoMuted, fontSize: 13 }}>
                Verás sus productos, comandas y el cobro aquí
              </Text>
            </View>
          ) : (
            <Detalle
              key={seleccionada.id}
              c={seleccionada}
              puedeCobrar={puedeCobrar}
              puedeCancelar={puedeCancelar}
              puedeAnular={puedeAnular}
              cobrando={cobrando}
              cancelando={cancelando}
              onCobrar={() => setCobroAbierto(true)}
              onAbrir={() => abrirEnVenta(seleccionada)}
              onIniciarCancelar={() => setCancelando(true)}
              onVolverCancelar={() => {
                setCancelando(false);
                setMotivo("");
                setErr(null);
              }}
              motivo={motivo}
              setMotivo={setMotivo}
              onConfirmarCancelar={confirmarCancelar}
              onAnular={anularItem}
              onTicket={() => verTicket(seleccionada)}
              err={err}
            />
          )}
        </View>
      </View>

      {seleccionada && (
        <ModalCobro
          visible={cobroAbierto}
          total={seleccionada.total}
          cobrando={cobrando}
          error={err}
          onCobrar={cobrar}
          onClose={() => {
            setCobroAbierto(false);
            setErr(null);
          }}
        />
      )}
      <ModalTicket ticket={ticket} onClose={() => setTicket(null)} />
    </View>
  );
}

function Grupo({
  titulo,
  cantidad,
  children,
}: {
  titulo: string;
  cantidad: number;
  children: React.ReactNode;
}) {
  return (
    <View>
      <View
        style={{
          flexDirection: "row",
          alignItems: "center",
          gap: 8,
          paddingHorizontal: 16,
          paddingVertical: 8,
        }}
      >
        <Text
          style={{ color: tema.textoSec, fontSize: 11, letterSpacing: 0.5 }}
        >
          {titulo.toUpperCase()}
        </Text>
        <Text style={{ color: tema.textoMuted, fontSize: 11 }}>{cantidad}</Text>
      </View>
      {children}
    </View>
  );
}

function Fila({
  c,
  activa,
  onPress,
}: {
  c: Cuenta;
  activa: boolean;
  onPress: () => void;
}) {
  const color =
    c.estado === "cobrado"
      ? "#3FB27F"
      : c.estado === "cancelado"
        ? tema.peligro
        : c.comandas > 0
          ? "#E0A030"
          : tema.textoMuted;

  const resumen =
    c.estado === "cobrado"
      ? `Cobrada${c.metodo ? ` · ${METODO[c.metodo] ?? c.metodo}` : ""}`
      : c.estado === "cancelado"
        ? "Cancelada"
        : c.comandas > 0
          ? `${c.comandas} comanda(s)${c.pendientes > 0 ? ` · ${c.pendientes} sin enviar` : ""}`
          : "Sin comandar";

  return (
    <Animated.View entering={FadeIn.duration(120)}>
      <Pressable
        onPress={onPress}
        style={({ pressed }) => ({
          flexDirection: "row",
          alignItems: "center",
          gap: 12,
          paddingHorizontal: 16,
          paddingVertical: 12,
          backgroundColor: activa
            ? tema.superficie2
            : pressed
              ? tema.superficie
              : "transparent",
        })}
      >
        <View
          style={{
            width: 3,
            alignSelf: "stretch",
            borderRadius: 2,
            backgroundColor: color,
          }}
        />
        <View style={{ flex: 1, gap: 2 }}>
          <Text style={{ color: tema.texto, fontSize: 15, fontWeight: "600" }}>
            {titulo(c)}
          </Text>
          <Text style={{ color, fontSize: 12 }}>
            {resumen}
          </Text>
        </View>
        <Text style={{ color: tema.texto, fontSize: 15, fontWeight: "600" }}>
          {money(c.total)}
        </Text>
      </Pressable>
    </Animated.View>
  );
}

function Detalle({
  c,
  puedeCobrar,
  puedeCancelar,
  puedeAnular,
  cobrando,
  cancelando,
  onCobrar,
  onAbrir,
  onIniciarCancelar,
  onVolverCancelar,
  motivo,
  setMotivo,
  onConfirmarCancelar,
  onAnular,
  onTicket,
  err,
}: {
  c: Cuenta;
  puedeCobrar: boolean;
  puedeCancelar: boolean;
  puedeAnular: boolean;
  cobrando: boolean;
  cancelando: boolean;
  onCobrar: () => void;
  onAbrir: () => void;
  onIniciarCancelar: () => void;
  onVolverCancelar: () => void;
  motivo: string;
  setMotivo: (m: string) => void;
  onConfirmarCancelar: () => void;
  onAnular: (itemId: string, motivo: string) => Promise<void>;
  onTicket: () => void;
  err: string | null;
}) {
  const abierta = c.estado === "abierto";

  const [anulandoId, setAnulandoId] = useState<string | null>(null);
  const [motivoLinea, setMotivoLinea] = useState("");
  const [busyAnul, setBusyAnul] = useState(false);
  const [errAnul, setErrAnul] = useState<string | null>(null);

  const sinEnviar = c.items.filter((i) => !i.enviada);
  const porComanda = new Map<number, CuentaItem[]>();
  for (const i of c.items) {
    if (!i.enviada) continue;
    const n = i.comanda ?? 0;
    porComanda.set(n, [...(porComanda.get(n) ?? []), i]);
  }

  async function confirmarAnular(itemId: string) {
    if (!motivoLinea.trim()) return setErrAnul("Escribe el motivo");
    setBusyAnul(true);
    setErrAnul(null);
    try {
      await onAnular(itemId, motivoLinea.trim());
      setAnulandoId(null);
      setMotivoLinea("");
    } catch (e) {
      setErrAnul(e instanceof Error ? e.message : "No se pudo anular");
    } finally {
      setBusyAnul(false);
    }
  }

  return (
    <Animated.View entering={FadeIn.duration(160)} style={{ flex: 1 }}>
      <ScrollView contentContainerStyle={{ padding: 24, gap: 20 }}>
        <View style={{ gap: 6 }}>
          <View
            style={{
              flexDirection: "row",
              flexWrap: "wrap",
              gap: 8,
              justifyContent: "space-between",
              alignItems: "flex-end",
            }}
          >
            <Text
              style={{ color: tema.texto, fontSize: 22, fontWeight: "600" }}
            >
              {titulo(c)}
            </Text>
            <Text
              style={{ color: tema.texto, fontSize: 28, fontWeight: "600" }}
            >
              {money(c.total)}
            </Text>
          </View>
          <Text style={{ color: tema.textoSec, fontSize: 13 }}>
            {c.empleado ? `${c.empleado} · ` : ""}
            {abierta
              ? `Abierta desde ${hora(c.creadaAt)}`
              : c.estado === "cobrado"
                ? `Cobrada a las ${hora(c.cobradaAt)}`
                : `Cancelada · ${hora(c.creadaAt)}`}
          </Text>
          {c.estado === "cancelado" && c.motivo && (
            <Text style={{ color: tema.peligro, fontSize: 13 }}>
              Motivo: {c.motivo}
            </Text>
          )}
          {c.estado === "cobrado" && c.metodo && (
            <Text style={{ color: "#3FB27F", fontSize: 13 }}>
              Pago en {METODO[c.metodo] ?? c.metodo}
            </Text>
          )}
        </View>

        {[...porComanda.entries()].map(([num, items]) => (
          <Bloque key={num} titulo={`Comanda #${num}`} color="#D85A30">
            {items.map((i) => (
              <ItemLinea
                key={i.id}
                i={i}
                anulable={abierta && puedeAnular && !i.anulada}
                abierto={anulandoId === i.id}
                onToggle={() => {
                  setErrAnul(null);
                  setMotivoLinea("");
                  setAnulandoId(anulandoId === i.id ? null : i.id);
                }}
                motivo={motivoLinea}
                setMotivo={setMotivoLinea}
                onConfirmar={() => confirmarAnular(i.id)}
                busy={busyAnul}
                err={errAnul}
              />
            ))}
          </Bloque>
        ))}

        {sinEnviar.length > 0 && (
          <Bloque titulo="Sin enviar a cocina" color="#E0A030">
            {sinEnviar.map((i) => (
              <ItemLinea
                key={i.id}
                i={i}
                anulable={false}
                abierto={false}
                onToggle={() => {}}
                motivo=""
                setMotivo={() => {}}
                onConfirmar={() => {}}
                busy={false}
                err={null}
              />
            ))}
          </Bloque>
        )}

        {c.items.length === 0 && (
          <Text style={{ color: tema.textoMuted, fontSize: 14 }}>
            Esta cuenta no tiene productos
          </Text>
        )}

        {c.estado !== "cancelado" && (
          <Pressable
            onPress={onTicket}
            style={({ pressed }) => ({
              flexDirection: "row",
              alignItems: "center",
              justifyContent: "center",
              gap: 8,
              paddingVertical: 12,
              borderRadius: 12,
              borderWidth: 1,
              borderColor: tema.borde,
              opacity: pressed ? 0.7 : 1,
            })}
          >
            <Text style={{ color: tema.texto, fontSize: 14 }}>
              Ver y compartir ticket
            </Text>
          </Pressable>
        )}

        {abierta && (
          <View style={{ gap: 12 }}>
            {puedeCobrar && (
              <Pressable
                onPress={onCobrar}
                disabled={c.total <= 0 || cobrando}
                style={({ pressed }) => ({
                  flexDirection: "row",
                  alignItems: "center",
                  justifyContent: "center",
                  gap: 8,
                  paddingVertical: 15,
                  borderRadius: 14,
                  backgroundColor: tema.acento,
                  opacity: c.total <= 0 ? 0.4 : pressed ? 0.9 : 1,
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
                      Cobrar {money(c.total)}
                    </Text>
                  </>
                )}
              </Pressable>
            )}

            <Pressable
              onPress={onAbrir}
              style={({ pressed }) => ({
                alignItems: "center",
                paddingVertical: 8,
                opacity: pressed ? 0.6 : 1,
              })}
            >
              <Text style={{ color: tema.textoSec, fontSize: 14 }}>
                Abrir en venta
              </Text>
            </Pressable>

            {puedeCancelar && !cancelando && (
              <Pressable
                onPress={onIniciarCancelar}
                style={({ pressed }) => ({
                  alignItems: "center",
                  paddingVertical: 8,
                  opacity: pressed ? 0.6 : 1,
                })}
              >
                <Text style={{ color: tema.peligro, fontSize: 14 }}>
                  Cancelar cuenta
                </Text>
              </Pressable>
            )}

            {puedeCancelar && cancelando && (
              <View
                style={{
                  gap: 10,
                  padding: 16,
                  borderRadius: 14,
                  backgroundColor: tema.superficie,
                }}
              >
                <Text style={{ color: tema.textoSec, fontSize: 13 }}>
                  Motivo de la cancelación
                </Text>
                <View
                  style={{ flexDirection: "row", flexWrap: "wrap", gap: 6 }}
                >
                  {MOTIVOS.map((m) => {
                    const activo = motivo === m;
                    return (
                      <Pressable
                        key={m}
                        onPress={() => setMotivo(m)}
                        style={{
                          paddingVertical: 7,
                          paddingHorizontal: 12,
                          borderRadius: 8,
                          backgroundColor: activo
                            ? "#3A2A2C"
                            : tema.superficie2,
                          borderWidth: 1,
                          borderColor: activo ? tema.peligro : "transparent",
                        }}
                      >
                        <Text style={{ color: tema.texto, fontSize: 13 }}>
                          {m}
                        </Text>
                      </Pressable>
                    );
                  })}
                </View>
                <TextInput
                  placeholder="Otro motivo"
                  placeholderTextColor={tema.textoMuted}
                  value={motivo}
                  onChangeText={setMotivo}
                  style={{
                    borderRadius: 8,
                    paddingVertical: 10,
                    paddingHorizontal: 12,
                    fontSize: 14,
                    color: tema.texto,
                    backgroundColor: tema.fondo,
                  }}
                />
                {err && (
                  <Text style={{ color: tema.peligro, fontSize: 13 }}>
                    {err}
                  </Text>
                )}
                <View style={{ flexDirection: "row", gap: 8 }}>
                  <Pressable
                    onPress={onVolverCancelar}
                    style={({ pressed }) => ({
                      flex: 1,
                      alignItems: "center",
                      paddingVertical: 11,
                      borderRadius: 10,
                      borderWidth: 1,
                      borderColor: tema.borde,
                      opacity: pressed ? 0.7 : 1,
                    })}
                  >
                    <Text style={{ color: tema.textoSec, fontSize: 14 }}>
                      Volver
                    </Text>
                  </Pressable>
                  <Pressable
                    onPress={onConfirmarCancelar}
                    disabled={!motivo.trim()}
                    style={({ pressed }) => ({
                      flex: 1,
                      alignItems: "center",
                      paddingVertical: 11,
                      borderRadius: 10,
                      backgroundColor: tema.peligro,
                      opacity: !motivo.trim() ? 0.4 : pressed ? 0.9 : 1,
                    })}
                  >
                    <Text
                      style={{ color: "#fff", fontSize: 14, fontWeight: "500" }}
                    >
                      Confirmar cancelación
                    </Text>
                  </Pressable>
                </View>
              </View>
            )}
          </View>
        )}
      </ScrollView>
    </Animated.View>
  );
}

function Bloque({
  titulo,
  color,
  children,
}: {
  titulo: string;
  color: string;
  children: React.ReactNode;
}) {
  return (
    <View style={{ gap: 10 }}>
      <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
        <View
          style={{
            width: 8,
            height: 8,
            borderRadius: 4,
            backgroundColor: color,
          }}
        />
        <Text style={{ color: tema.textoSec, fontSize: 13, fontWeight: "500" }}>
          {titulo}
        </Text>
      </View>
      <View
        style={{
          borderRadius: 14,
          backgroundColor: tema.superficie,
          overflow: "hidden",
        }}
      >
        {children}
      </View>
    </View>
  );
}

function ItemLinea({
  i,
  anulable,
  abierto,
  onToggle,
  motivo,
  setMotivo,
  onConfirmar,
  busy,
  err,
}: {
  i: CuentaItem;
  anulable: boolean;
  abierto: boolean;
  onToggle: () => void;
  motivo: string;
  setMotivo: (m: string) => void;
  onConfirmar: () => void;
  busy: boolean;
  err: string | null;
}) {
  const tachado = i.anulada ? "line-through" : "none";

  return (
    <View style={{ borderTopWidth: 1, borderColor: tema.borde }}>
      <View
        style={{
          flexDirection: "row",
          alignItems: "center",
          paddingHorizontal: 16,
          paddingVertical: 12,
          gap: 12,
        }}
      >
        <Text style={{ color: tema.textoSec, fontSize: 14, minWidth: 28 }}>
          {i.cantidad}×
        </Text>
        <View style={{ flex: 1, gap: 2 }}>
          <Text
            style={{
              color: i.anulada ? tema.textoMuted : tema.texto,
              fontSize: 15,
              textDecorationLine: tachado,
            }}
          >
            {i.nombre}
          </Text>
          {i.anulada && (
            <Text style={{ color: tema.peligro, fontSize: 12 }}>
              Anulada{i.motivoAnulacion ? ` · ${i.motivoAnulacion}` : ""}
            </Text>
          )}
        </View>
        <Text
          style={{
            color: i.anulada ? tema.textoMuted : tema.texto,
            fontSize: 15,
            textDecorationLine: tachado,
          }}
        >
          {money(i.precio * i.cantidad)}
        </Text>
        {anulable && (
          <Pressable
            onPress={onToggle}
            style={({ pressed }) => ({
              paddingVertical: 4,
              paddingHorizontal: 6,
              opacity: pressed ? 0.6 : 1,
            })}
          >
            <Text style={{ color: tema.peligro, fontSize: 12 }}>
              {abierto ? "Cerrar" : "Anular"}
            </Text>
          </Pressable>
        )}
      </View>

      {abierto && (
        <View style={{ paddingHorizontal: 16, paddingBottom: 14, gap: 8 }}>
          <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 6 }}>
            {MOTIVOS_LINEA.map((m) => {
              const activo = motivo === m;
              return (
                <Pressable
                  key={m}
                  onPress={() => setMotivo(m)}
                  style={{
                    paddingVertical: 6,
                    paddingHorizontal: 10,
                    borderRadius: 8,
                    backgroundColor: activo ? "#3A2A2C" : tema.superficie2,
                    borderWidth: 1,
                    borderColor: activo ? tema.peligro : "transparent",
                  }}
                >
                  <Text style={{ color: tema.texto, fontSize: 12 }}>{m}</Text>
                </Pressable>
              );
            })}
          </View>
          <View style={{ flexDirection: "row", gap: 8, alignItems: "center" }}>
            <TextInput
              placeholder="Otro motivo"
              placeholderTextColor={tema.textoMuted}
              value={motivo}
              onChangeText={setMotivo}
              style={{
                flex: 1,
                borderRadius: 8,
                paddingVertical: 8,
                paddingHorizontal: 10,
                fontSize: 13,
                color: tema.texto,
                backgroundColor: tema.fondo,
              }}
            />
            <Pressable
              onPress={onConfirmar}
              disabled={busy || !motivo.trim()}
              style={({ pressed }) => ({
                paddingVertical: 8,
                paddingHorizontal: 14,
                borderRadius: 8,
                backgroundColor: tema.peligro,
                opacity: busy || !motivo.trim() ? 0.4 : pressed ? 0.9 : 1,
              })}
            >
              {busy ? (
                <ActivityIndicator color="#fff" size="small" />
              ) : (
                <Text
                  style={{ color: "#fff", fontSize: 13, fontWeight: "500" }}
                >
                  Anular
                </Text>
              )}
            </Pressable>
          </View>
          {err && (
            <Text style={{ color: tema.peligro, fontSize: 12 }}>{err}</Text>
          )}
        </View>
      )}
    </View>
  );
}
