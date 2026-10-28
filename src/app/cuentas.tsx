import { fetchNegocioId } from "@/features/catalogo/api";
import { useEmpleado } from "@/features/empleados/sesion";
import {
  cancelarCuenta,
  fetchCuentas,
  type Cuenta,
} from "@/features/pedidos/api";
import { tema } from "@/theme/tema";
import { IconArrowLeft } from "@tabler/icons-react-native";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useRouter } from "expo-router";
import { useState } from "react";
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  Text,
  TextInput,
  View,
} from "react-native";
import Animated, { FadeIn } from "react-native-reanimated";

type Tab = "secciones" | "por_cobrar" | "cobradas" | "canceladas";

const MOTIVOS = ["Cliente se retiró", "Error de captura", "Pedido duplicado"];

const money = (n: number) => `$${Number(n).toFixed(2)}`;
const hora = (iso: string | null) =>
  iso
    ? new Date(iso).toLocaleTimeString("es-MX", {
        hour: "numeric",
        minute: "2-digit",
      })
    : "";
const METODO: Record<string, string> = {
  efectivo: "Efectivo",
  tarjeta: "Tarjeta",
  transferencia: "Transferencia",
};
const titulo = (c: Cuenta) =>
  c.tipo === "mesa" ? `Mesa ${c.mesaNumero}` : "Para llevar";

export default function Cuentas() {
  const router = useRouter();
  const qc = useQueryClient();
  const empleado = useEmpleado((s) => s.empleado);
  const [tab, setTab] = useState<Tab>("secciones");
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

  const todas = cuentas.data ?? [];
  const abiertas = todas.filter((c) => c.estado === "abierto");
  const porCobrar = abiertas.filter((c) => c.comandas > 0);
  const cobradas = todas.filter((c) => c.estado === "cobrado");
  const canceladas = todas.filter((c) => c.estado === "cancelado");

  const puedeCancelar = !!empleado && empleado.rol !== "cocinero";

  const tabs: { id: Tab; texto: string; n: number }[] = [
    { id: "secciones", texto: "Secciones", n: abiertas.length },
    { id: "por_cobrar", texto: "Por cobrar", n: porCobrar.length },
    { id: "cobradas", texto: "Cobradas", n: cobradas.length },
    { id: "canceladas", texto: "Canceladas", n: canceladas.length },
  ];

  function abrirCuenta(c: Cuenta) {
    if (c.tipo === "llevar") {
      router.navigate({ pathname: "/", params: { tipo: "llevar" } });
      return;
    }
    router.navigate({
      pathname: "/",
      params: {
        tipo: "mesa",
        mesaId: c.mesaId ?? "",
        mesaNumero: String(c.mesaNumero ?? ""),
      },
    });
  }

  async function cancelar(c: Cuenta, motivo: string) {
    if (!negocioId || !empleado) return;
    await cancelarCuenta(
      negocioId,
      c.id,
      { id: empleado.id, pin: empleado.pin },
      motivo,
    );
    qc.invalidateQueries({ queryKey: ["cuentas"] });
    qc.invalidateQueries({ queryKey: ["abiertos"] });
    qc.invalidateQueries({ queryKey: ["mesas"] });
  }

  const lista =
    tab === "secciones"
      ? abiertas
      : tab === "por_cobrar"
        ? porCobrar
        : tab === "cobradas"
          ? cobradas
          : canceladas;

  const mesasAbiertas = lista
    .filter((c) => c.tipo === "mesa")
    .sort((a, b) => (a.mesaNumero ?? 0) - (b.mesaNumero ?? 0));
  const llevar = lista.filter((c) => c.tipo === "llevar");

  return (
    <View style={{ flex: 1, backgroundColor: tema.fondo }}>
      {/* Barra superior */}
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
        <Pressable
          onPress={() => router.back()}
          style={({ pressed }) => ({
            flexDirection: "row",
            alignItems: "center",
            gap: 8,
            padding: 8,
            opacity: pressed ? 0.7 : 1,
          })}
        >
          <IconArrowLeft size={18} color={tema.textoSec} />
          <Text style={{ color: tema.textoSec, fontSize: 14 }}>Venta</Text>
        </Pressable>

        <Text style={{ color: tema.texto, fontSize: 16, fontWeight: "600" }}>
          Cuentas
        </Text>

        <View
          style={{
            flexDirection: "row",
            gap: 4,
            padding: 4,
            borderRadius: 12,
            backgroundColor: tema.superficie,
          }}
        >
          {tabs.map((t) => {
            const activo = tab === t.id;
            return (
              <Pressable
                key={t.id}
                onPress={() => setTab(t.id)}
                style={{
                  flexDirection: "row",
                  alignItems: "center",
                  gap: 6,
                  paddingVertical: 8,
                  paddingHorizontal: 12,
                  borderRadius: 10,
                  backgroundColor: activo ? tema.acento : "transparent",
                }}
              >
                <Text
                  style={{
                    color: activo ? "#fff" : tema.textoSec,
                    fontSize: 13,
                    fontWeight: "500",
                  }}
                >
                  {t.texto}
                </Text>
                {t.n > 0 && (
                  <View
                    style={{
                      minWidth: 20,
                      paddingHorizontal: 6,
                      paddingVertical: 1,
                      borderRadius: 10,
                      alignItems: "center",
                      backgroundColor: activo ? "#ffffff33" : tema.superficie2,
                    }}
                  >
                    <Text
                      style={{
                        color: activo ? "#fff" : tema.textoSec,
                        fontSize: 12,
                        fontWeight: "600",
                      }}
                    >
                      {t.n}
                    </Text>
                  </View>
                )}
              </Pressable>
            );
          })}
        </View>
      </View>

      <ScrollView contentContainerStyle={{ padding: 24, gap: 20 }}>
        {cuentas.isLoading && <ActivityIndicator color={tema.textoSec} />}
        {cuentas.error && (
          <Text style={{ color: tema.peligro, fontSize: 14 }}>
            {(cuentas.error as Error).message}
          </Text>
        )}

        {!cuentas.isLoading && lista.length === 0 && (
          <Text style={{ color: tema.textoMuted, fontSize: 15 }}>
            {tab === "por_cobrar"
              ? "No hay cuentas por cobrar"
              : "Sin cuentas en esta sección"}
          </Text>
        )}

        {tab === "secciones" && mesasAbiertas.length > 0 && (
          <Seccion titulo="Mesas">
            {mesasAbiertas.map((c) => (
              <Tarjeta
                key={c.id}
                c={c}
                onPress={() => abrirCuenta(c)}
                onCancelar={puedeCancelar ? (m) => cancelar(c, m) : undefined}
              />
            ))}
          </Seccion>
        )}

        {tab === "secciones" && llevar.length > 0 && (
          <Seccion titulo="Para llevar">
            {llevar.map((c) => (
              <Tarjeta
                key={c.id}
                c={c}
                onPress={() => abrirCuenta(c)}
                onCancelar={puedeCancelar ? (m) => cancelar(c, m) : undefined}
              />
            ))}
          </Seccion>
        )}

        {tab === "por_cobrar" && (
          <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 12 }}>
            {lista.map((c) => (
              <Tarjeta
                key={c.id}
                c={c}
                onPress={() => abrirCuenta(c)}
                onCancelar={puedeCancelar ? (m) => cancelar(c, m) : undefined}
              />
            ))}
          </View>
        )}

        {(tab === "cobradas" || tab === "canceladas") && (
          <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 12 }}>
            {lista.map((c) => (
              <Tarjeta key={c.id} c={c} />
            ))}
          </View>
        )}
      </ScrollView>
    </View>
  );
}

function Seccion({
  titulo,
  children,
}: {
  titulo: string;
  children: React.ReactNode;
}) {
  return (
    <View style={{ gap: 10 }}>
      <Text style={{ color: tema.textoSec, fontSize: 13, letterSpacing: 0.4 }}>
        {titulo}
      </Text>
      <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 12 }}>
        {children}
      </View>
    </View>
  );
}

function Tarjeta({
  c,
  onPress,
  onCancelar,
}: {
  c: Cuenta;
  onPress?: () => void;
  onCancelar?: (motivo: string) => Promise<void>;
}) {
  const [cancelando, setCancelando] = useState(false);
  const [motivo, setMotivo] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  const abierta = c.estado === "abierto";

  const colorEstado =
    c.estado === "cobrado"
      ? "#3FB27F"
      : c.estado === "cancelado"
        ? tema.peligro
        : c.comandas > 0
          ? "#E0A030"
          : tema.textoSec;

  const textoEstado =
    c.estado === "cobrado"
      ? `Cobrada${c.metodo ? ` · ${METODO[c.metodo] ?? c.metodo}` : ""}`
      : c.estado === "cancelado"
        ? "Cancelada"
        : c.comandas > 0
          ? `Por cobrar · ${c.comandas} comanda(s)`
          : "Sin comandar";

  function cerrarPanel() {
    setCancelando(false);
    setMotivo("");
    setErr(null);
  }

  async function confirmar() {
    if (!onCancelar) return;
    if (!motivo.trim()) return setErr("Escribe el motivo");
    setBusy(true);
    setErr(null);
    try {
      await onCancelar(motivo.trim());
      cerrarPanel();
    } catch (e) {
      setErr(e instanceof Error ? e.message : "No se pudo cancelar");
    } finally {
      setBusy(false);
    }
  }

  return (
    <Animated.View
      entering={FadeIn.duration(160)}
      style={{
        width: 260,
        borderRadius: 16,
        borderWidth: 1,
        borderColor: tema.borde,
        borderLeftWidth: 4,
        borderLeftColor: colorEstado,
        backgroundColor: tema.superficie,
        overflow: "hidden",
      }}
    >
      <Pressable
        onPress={onPress}
        disabled={!onPress}
        style={({ pressed }) => ({
          padding: 16,
          gap: 10,
          opacity: pressed && onPress ? 0.85 : 1,
        })}
      >
        <View
          style={{
            flexDirection: "row",
            justifyContent: "space-between",
            alignItems: "center",
          }}
        >
          <Text style={{ color: tema.texto, fontSize: 16, fontWeight: "600" }}>
            {titulo(c)}
          </Text>
          <Text style={{ color: tema.texto, fontSize: 16, fontWeight: "600" }}>
            {money(c.total)}
          </Text>
        </View>

        <Text style={{ color: colorEstado, fontSize: 13 }}>{textoEstado}</Text>

        {abierta && c.pendientes > 0 && (
          <Text style={{ color: tema.textoSec, fontSize: 12 }}>
            {c.pendientes} sin enviar a cocina
          </Text>
        )}

        {c.estado === "cancelado" && c.motivo && (
          <Text style={{ color: tema.textoSec, fontSize: 12 }}>
            Motivo: {c.motivo}
          </Text>
        )}

        <Text style={{ color: tema.textoSec, fontSize: 12 }}>
          {c.items.length} producto(s)
          {c.empleado ? ` · ${c.empleado}` : ""}
          {abierta
            ? ` · desde ${hora(c.creadaAt)}`
            : ` · ${hora(c.cobradaAt ?? c.creadaAt)}`}
        </Text>
      </Pressable>

      {abierta && onCancelar && (
        <View
          style={{
            borderTopWidth: 1,
            borderColor: tema.borde,
            padding: 12,
            gap: 10,
          }}
        >
          {!cancelando ? (
            <Pressable
              onPress={() => setCancelando(true)}
              style={({ pressed }) => ({
                alignItems: "center",
                paddingVertical: 8,
                opacity: pressed ? 0.7 : 1,
              })}
            >
              <Text style={{ color: tema.peligro, fontSize: 13 }}>
                Cancelar cuenta
              </Text>
            </Pressable>
          ) : (
            <View style={{ gap: 8 }}>
              <Text style={{ color: tema.textoSec, fontSize: 12 }}>
                Motivo de la cancelación
              </Text>

              <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 6 }}>
                {MOTIVOS.map((m) => {
                  const activo = motivo === m;
                  return (
                    <Pressable
                      key={m}
                      onPress={() => setMotivo(m)}
                      style={{
                        paddingVertical: 6,
                        paddingHorizontal: 10,
                        borderRadius: 8,
                        borderWidth: 1,
                        borderColor: activo ? tema.peligro : tema.borde,
                        backgroundColor: activo ? "#3A2A2C" : tema.superficie2,
                      }}
                    >
                      <Text style={{ color: tema.texto, fontSize: 12 }}>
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
                  borderRadius: 10,
                  padding: 10,
                  fontSize: 14,
                  color: tema.texto,
                  backgroundColor: tema.fondo,
                  borderWidth: 1,
                  borderColor: tema.borde,
                }}
              />

              {err && (
                <Text style={{ color: tema.peligro, fontSize: 12 }}>{err}</Text>
              )}

              <View style={{ flexDirection: "row", gap: 8 }}>
                <Pressable
                  onPress={cerrarPanel}
                  style={({ pressed }) => ({
                    flex: 1,
                    padding: 10,
                    borderRadius: 10,
                    alignItems: "center",
                    borderWidth: 1,
                    borderColor: tema.borde,
                    opacity: pressed ? 0.7 : 1,
                  })}
                >
                  <Text style={{ color: tema.textoSec, fontSize: 13 }}>
                    Volver
                  </Text>
                </Pressable>

                <Pressable
                  onPress={confirmar}
                  disabled={busy}
                  style={({ pressed }) => ({
                    flex: 1,
                    padding: 10,
                    borderRadius: 10,
                    alignItems: "center",
                    backgroundColor: tema.peligro,
                    opacity: busy ? 0.5 : pressed ? 0.9 : 1,
                  })}
                >
                  {busy ? (
                    <ActivityIndicator color="#fff" size="small" />
                  ) : (
                    <Text
                      style={{ color: "#fff", fontSize: 13, fontWeight: "500" }}
                    >
                      Confirmar
                    </Text>
                  )}
                </Pressable>
              </View>
            </View>
          )}
        </View>
      )}
    </Animated.View>
  );
}
