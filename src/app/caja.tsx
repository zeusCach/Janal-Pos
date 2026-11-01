import { CajaCard } from "@/components/CajaCard";
import { PersonalPanel } from "@/components/PersonalPanel";
import { ReporteDia } from "@/components/ReporteDia";
import { fetchNegocioId } from "@/features/catalogo/api";
import {
  abrirCaja,
  cerrarCaja,
  fetchCaja,
  fetchHistorialCajas,
  fetchMovimientosCaja,
  movimientoCaja,
  type CierreHistorial,
  type MovimientoCaja,
} from "@/features/empleados/api";
import { useEmpleado } from "@/features/empleados/sesion";
import { tema } from "@/theme/tema";
import { IconArrowLeft } from "@/theme/iconos";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useRouter } from "expo-router";
import { useState, type ReactNode } from "react";
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  Text,
  TextInput,
  View,
} from "react-native";
import Animated, { FadeIn } from "react-native-reanimated";

type Pestana = "caja" | "reporte" | "personal";
type Tipo = "retiro" | "gasto";

const money = (n: number) => `$${Math.abs(Number(n)).toFixed(2)}`;
const signo = (n: number) => `${n > 0 ? "+" : n < 0 ? "-" : ""}${money(n)}`;

const input = {
  padding: 14,
  borderRadius: 12,
  fontSize: 16,
  color: tema.texto,
  backgroundColor: tema.fondo,
  borderWidth: 1,
  borderColor: tema.borde,
};

function Pill({
  activo,
  texto,
  onPress,
  color = tema.acento,
}: {
  activo: boolean;
  texto: string;
  onPress: () => void;
  color?: string;
}) {
  return (
    <Pressable
      onPress={onPress}
      style={({ pressed }) => ({
        flex: 1,
        alignItems: "center",
        paddingVertical: 9,
        paddingHorizontal: 14,
        borderRadius: 10,
        backgroundColor: activo ? color : "transparent",
        opacity: pressed ? 0.8 : 1,
      })}
    >
      <Text
        style={{
          color: activo ? "#fff" : tema.textoSec,
          fontSize: 14,
          fontWeight: "500",
        }}
      >
        {texto}
      </Text>
    </Pressable>
  );
}

function Panel({
  titulo,
  hint,
  children,
}: {
  titulo: string;
  hint?: string;
  children: ReactNode;
}) {
  return (
    <Animated.View
      entering={FadeIn.duration(180)}
      style={{
        gap: 14,
        padding: 18,
        borderRadius: 18,
        backgroundColor: tema.superficie,
        borderWidth: 1,
        borderColor: tema.borde,
      }}
    >
      <View style={{ gap: 4 }}>
        <Text style={{ color: tema.texto, fontSize: 16, fontWeight: "600" }}>
          {titulo}
        </Text>
        {hint && (
          <Text style={{ color: tema.textoSec, fontSize: 13 }}>{hint}</Text>
        )}
      </View>
      {children}
    </Animated.View>
  );
}

function Boton({
  texto,
  color,
  onPress,
  disabled,
}: {
  texto: string;
  color: string;
  onPress: () => void;
  disabled?: boolean;
}) {
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      style={({ pressed }) => ({
        paddingVertical: 14,
        borderRadius: 12,
        alignItems: "center",
        backgroundColor: color,
        opacity: disabled ? 0.5 : pressed ? 0.9 : 1,
        transform: [{ scale: pressed ? 0.985 : 1 }],
      })}
    >
      <Text style={{ color: "#fff", fontSize: 15, fontWeight: "500" }}>
        {texto}
      </Text>
    </Pressable>
  );
}

function Movimiento({ m }: { m: MovimientoCaja }) {
  return (
    <View
      style={{
        flexDirection: "row",
        alignItems: "center",
        gap: 12,
        padding: 12,
        borderRadius: 12,
        backgroundColor: tema.superficie2,
      }}
    >
      <View style={{ flex: 1, gap: 2 }}>
        <Text style={{ color: tema.texto, fontSize: 14 }}>{m.concepto}</Text>
        <Text style={{ color: tema.textoSec, fontSize: 12 }}>
          {m.tipo === "retiro" ? "Retiro" : "Gasto"} Â· {m.quien}
        </Text>
      </View>
      <Text style={{ color: tema.texto, fontSize: 15, fontWeight: "500" }}>
        -{money(m.monto)}
      </Text>
    </View>
  );
}

function FilaCierre({ c }: { c: CierreHistorial }) {
  const fecha = new Date(c.cerrada_at).toLocaleString("es-MX", {
    day: "2-digit",
    month: "short",
    hour: "numeric",
    minute: "2-digit",
  });
  const color =
    c.diferencia === 0
      ? tema.texto
      : c.diferencia > 0
        ? "#3FB27F"
        : tema.peligro;

  return (
    <View
      style={{
        padding: 14,
        gap: 8,
        borderRadius: 12,
        backgroundColor: tema.superficie2,
      }}
    >
      <View
        style={{
          flexDirection: "row",
          justifyContent: "space-between",
          alignItems: "center",
        }}
      >
        <Text style={{ color: tema.texto, fontSize: 14 }}>{fecha}</Text>
        <Text style={{ color, fontSize: 15, fontWeight: "600" }}>
          {signo(c.diferencia)}
        </Text>
      </View>
      <Text style={{ color: tema.textoSec, fontSize: 12 }}>
        CerrÃ³ {c.cerrada_por ?? "â€”"} Â· Fondo {money(c.fondo)} Â· Esperado{" "}
        {money(c.esperado)} Â· Contado {money(c.conteo)}
      </Text>
    </View>
  );
}

export default function Caja() {
  const router = useRouter();
  const qc = useQueryClient();
  const empleado = useEmpleado((s) => s.empleado);

  const [pestana, setPestana] = useState<Pestana>("caja");
  const [fondoTxt, setFondoTxt] = useState("");
  const [tipo, setTipo] = useState<Tipo>("gasto");
  const [monto, setMonto] = useState("");
  const [concepto, setConcepto] = useState("");
  const [conteoTxt, setConteoTxt] = useState("");
  const [aviso, setAviso] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const negocio = useQuery({ queryKey: ["negocio"], queryFn: fetchNegocioId });
  const negocioId = negocio.data ?? null;

  const caja = useQuery({
    queryKey: ["caja", negocioId],
    queryFn: () => fetchCaja(negocioId!),
    enabled: !!negocioId,
    refetchInterval: 5000,
  });

  const cajaId = caja.data?.abierta ? caja.data.id! : null;

  const movs = useQuery({
    queryKey: ["cajaMov", cajaId],
    queryFn: () =>
      fetchMovimientosCaja(negocioId!, cajaId!, {
        id: empleado!.id,
        pin: empleado!.pin,
      }),
    enabled: !!cajaId && !!empleado,
    refetchInterval: 5000,
  });

  const historial = useQuery({
    queryKey: ["historialCajas", negocioId],
    queryFn: () =>
      fetchHistorialCajas(negocioId!, {
        id: empleado!.id,
        pin: empleado!.pin,
      }),
    enabled: !!negocioId && !!empleado && empleado.rol === "dueno",
  });

  if (!empleado || !negocioId) return null;

  const esDueno = empleado.rol === "dueno";
  const abierta = !!caja.data?.abierta;
  const tiposPermitidos: Tipo[] = esDueno
    ? ["retiro", "gasto"]
    : empleado.rol === "servicio"
      ? ["gasto"]
      : [];

  function limpiarMensajes() {
    setError(null);
    setAviso(null);
  }

  async function run(
    fn: () => Promise<{ ok: boolean; error?: string }>,
    okMsg: string,
    alOk?: () => void,
  ) {
    limpiarMensajes();
    setBusy(true);
    try {
      const r = await fn();
      if (!r.ok) {
        setError(r.error ?? "No se pudo completar");
        return;
      }
      alOk?.();
      setAviso(okMsg);
      qc.invalidateQueries({ queryKey: ["caja"] });
      qc.invalidateQueries({ queryKey: ["cajaMov"] });
    } catch {
      setError("Sin conexiÃ³n. Intenta de nuevo.");
    } finally {
      setBusy(false);
    }
  }

  function abrir() {
    if (!fondoTxt.trim()) return setError("Escribe el fondo inicial");
    run(
      () =>
        abrirCaja(negocioId!, empleado!.id, empleado!.pin, Number(fondoTxt)),
      "Caja abierta",
      () => setFondoTxt(""),
    );
  }

  function registrar() {
    if (!monto || Number(monto) <= 0)
      return setError("Escribe un monto mayor a cero");
    run(
      () =>
        movimientoCaja(
          negocioId!,
          empleado!.id,
          empleado!.pin,
          tipo,
          Number(monto),
          concepto,
        ),
      "Movimiento registrado",
      () => {
        setMonto("");
        setConcepto("");
      },
    );
  }

  async function cerrar() {
    if (!conteoTxt.trim())
      return setError("Cuenta el efectivo para cerrar la caja");
    limpiarMensajes();
    setBusy(true);
    try {
      const r = await cerrarCaja(
        negocioId!,
        empleado!.id,
        empleado!.pin,
        Number(conteoTxt),
      );
      if (!r.ok) {
        setError(r.error ?? "No se pudo cerrar la caja");
        return;
      }
      setConteoTxt("");
      setAviso(`Caja cerrada. Diferencia: ${signo(r.diferencia ?? 0)}`);
      qc.invalidateQueries({ queryKey: ["caja"] });
      qc.invalidateQueries({ queryKey: ["historialCajas"] });
    } catch {
      setError("Sin conexiÃ³n. Intenta de nuevo.");
    } finally {
      setBusy(false);
    }
  }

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
          Caja
        </Text>

        {esDueno ? (
          <View
            style={{
              flexDirection: "row",
              gap: 4,
              padding: 4,
              borderRadius: 12,
              backgroundColor: tema.superficie,
              width: 340,
            }}
          >
            <Pill
              activo={pestana === "caja"}
              texto="Caja"
              onPress={() => setPestana("caja")}
            />
            <Pill
              activo={pestana === "reporte"}
              texto="Reporte del dÃ­a"
              onPress={() => setPestana("reporte")}
            />
            <Pill
              activo={pestana === "personal"}
              texto="Negocio"
              onPress={() => setPestana("personal")}
            />
          </View>
        ) : (
          <View style={{ width: 260 }} />
        )}
      </View>

      {esDueno && pestana === "personal" ? (
        <ScrollView contentContainerStyle={{ padding: 24 }}>
          <PersonalPanel
            negocioId={negocioId}
            dueno={{ id: empleado.id, pin: empleado.pin }}
          />
        </ScrollView>
      ) : esDueno && pestana === "reporte" ? (
        <ScrollView contentContainerStyle={{ padding: 24 }}>
          <ReporteDia
            negocioId={negocioId}
            empleado={{ id: empleado.id, pin: empleado.pin }}
          />
        </ScrollView>
      ) : (
        <ScrollView contentContainerStyle={{ padding: 24 }}>
          <View
            style={{ flexDirection: "row", gap: 24, alignItems: "flex-start" }}
          >
            {/* Izquierda: saldo y acciones */}
            <View style={{ width: 380, gap: 16 }}>
              <CajaCard caja={caja.data} />

              {aviso && (
                <Text style={{ color: "#3FB27F", fontSize: 14 }}>{aviso}</Text>
              )}
              {error && (
                <Text style={{ color: tema.peligro, fontSize: 14 }}>
                  {error}
                </Text>
              )}

              {!abierta && esDueno && (
                <Panel
                  titulo="Abrir caja"
                  hint="Registra el fondo con el que inicia el dÃ­a."
                >
                  <TextInput
                    keyboardType="decimal-pad"
                    placeholder="Fondo inicial"
                    placeholderTextColor={tema.textoMuted}
                    value={fondoTxt}
                    onChangeText={setFondoTxt}
                    style={input}
                  />
                  <Boton
                    texto="Abrir caja"
                    color={tema.acento}
                    onPress={abrir}
                    disabled={busy}
                  />
                </Panel>
              )}

              {!abierta && !esDueno && (
                <Text style={{ color: tema.textoMuted, fontSize: 15 }}>
                  La caja estÃ¡ cerrada. El dueÃ±o la abre al iniciar turno.
                </Text>
              )}

              {abierta && tiposPermitidos.length > 0 && (
                <Panel titulo="Registrar movimiento">
                  <View
                    style={{
                      flexDirection: "row",
                      gap: 4,
                      padding: 4,
                      borderRadius: 12,
                      backgroundColor: tema.superficie2,
                    }}
                  >
                    {tiposPermitidos.map((t) => (
                      <Pill
                        key={t}
                        activo={tipo === t}
                        texto={t === "retiro" ? "Retiro" : "Gasto"}
                        onPress={() => setTipo(t)}
                      />
                    ))}
                  </View>
                  <TextInput
                    keyboardType="decimal-pad"
                    placeholder="Monto"
                    placeholderTextColor={tema.textoMuted}
                    value={monto}
                    onChangeText={setMonto}
                    style={input}
                  />
                  <TextInput
                    placeholder="Concepto (ej. hielo, gas, proveedor)"
                    placeholderTextColor={tema.textoMuted}
                    value={concepto}
                    onChangeText={setConcepto}
                    style={input}
                  />
                  <Boton
                    texto="Registrar"
                    color={tema.acento}
                    onPress={registrar}
                    disabled={busy}
                  />
                </Panel>
              )}

              {abierta && esDueno && (
                <Panel
                  titulo="Cerrar caja"
                  hint="Cuenta el efectivo y escribe el monto. La diferencia aparece al confirmar."
                >
                  <TextInput
                    keyboardType="decimal-pad"
                    placeholder="Efectivo contado"
                    placeholderTextColor={tema.textoMuted}
                    value={conteoTxt}
                    onChangeText={setConteoTxt}
                    style={input}
                  />
                  <Boton
                    texto="Cerrar caja"
                    color={tema.peligro}
                    onPress={cerrar}
                    disabled={busy}
                  />
                </Panel>
              )}
            </View>

            {/* Derecha: movimientos y cierres */}
            <View style={{ flex: 1, gap: 16 }}>
              {abierta && (
                <Panel titulo="Movimientos de esta caja">
                  {movs.isLoading && (
                    <ActivityIndicator color={tema.textoSec} />
                  )}
                  {movs.data?.length === 0 && (
                    <Text style={{ color: tema.textoMuted, fontSize: 14 }}>
                      Sin movimientos todavÃ­a
                    </Text>
                  )}
                  <View style={{ gap: 8 }}>
                    {movs.data?.map((m) => (
                      <Movimiento key={m.id} m={m} />
                    ))}
                  </View>
                </Panel>
              )}

              {esDueno && (
                <Panel titulo="Cierres anteriores">
                  {historial.isLoading && (
                    <ActivityIndicator color={tema.textoSec} />
                  )}
                  {historial.error && (
                    <Text style={{ color: tema.peligro, fontSize: 13 }}>
                      {(historial.error as Error).message}
                    </Text>
                  )}
                  {historial.data?.length === 0 && (
                    <Text style={{ color: tema.textoMuted, fontSize: 14 }}>
                      TodavÃ­a no hay cierres
                    </Text>
                  )}
                  <View style={{ gap: 8 }}>
                    {historial.data?.map((c) => (
                      <FilaCierre key={c.id} c={c} />
                    ))}
                  </View>
                </Panel>
              )}
            </View>
          </View>
        </ScrollView>
      )}
    </View>
  );
}
