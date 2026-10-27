import { fetchNegocioId } from "@/features/catalogo/api";
import {
    fetchResumenTurno,
    fetchTurnoActivo,
    movimientoCaja,
    registrarTurno,
} from "@/features/empleados/api";
import { useEmpleado } from "@/features/empleados/sesion";
import { tema } from "@/theme/tema";
import {
    IconArrowLeft,
    IconLogin,
    IconLogout,
} from "@tabler/icons-react-native";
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

const money = (n: number) => `$${n.toFixed(2)}`;

const btn = (activo = false, color: string = tema.acento) => ({
  flexDirection: "row" as const,
  alignItems: "center" as const,
  justifyContent: "center" as const,
  gap: 6,
  paddingVertical: 10,
  paddingHorizontal: 14,
  borderRadius: 8,
  borderWidth: 1,
  borderColor: activo ? color : tema.borde,
  backgroundColor: activo ? color : tema.superficie,
});

const campo = {
  borderWidth: 1,
  borderColor: tema.borde,
  borderRadius: 8,
  padding: 12,
  fontSize: 16,
  color: tema.texto,
  backgroundColor: tema.fondo,
};

export default function Caja() {
  const router = useRouter();
  const qc = useQueryClient();
  const empleado = useEmpleado((s) => s.empleado);

  const [fondoTxt, setFondoTxt] = useState("");
  const [tipo, setTipo] = useState<"retiro" | "gasto">("gasto");
  const [monto, setMonto] = useState("");
  const [concepto, setConcepto] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const negocio = useQuery({ queryKey: ["negocio"], queryFn: fetchNegocioId });
  const negocioId = negocio.data ?? null;

  const turno = useQuery({
    queryKey: ["turno", empleado?.id],
    queryFn: () => fetchTurnoActivo(empleado!.id),
    enabled: !!empleado,
  });

  const resumen = useQuery({
    queryKey: ["resumen", turno.data?.id],
    queryFn: () => fetchResumenTurno(negocioId!, turno.data!),
    enabled: !!negocioId && !!turno.data,
    refetchInterval: 10000,
  });

  if (!empleado) return null;

  const tiposPermitidos: ("retiro" | "gasto")[] =
    empleado.rol === "dueno"
      ? ["retiro", "gasto"]
      : empleado.rol === "servicio"
        ? ["gasto"]
        : [];

  async function ejecutar(
    fn: () => Promise<{ ok: boolean; error?: string }>,
    alExito?: () => void,
  ) {
    setBusy(true);
    setError(null);
    try {
      const r = await fn();
      if (!r.ok) return setError(r.error ?? "No se pudo completar");
      alExito?.();
      qc.invalidateQueries({ queryKey: ["turno"] });
      qc.invalidateQueries({ queryKey: ["resumen"] });
    } catch {
      setError("Sin conexión. Intenta de nuevo.");
    } finally {
      setBusy(false);
    }
  }

  const abrirTurno = () =>
    ejecutar(
      () =>
        registrarTurno(
          negocioId!,
          empleado.id,
          empleado.pin,
          "entrar",
          Number(fondoTxt) || 0,
        ),
      () => setFondoTxt(""),
    );

  const cerrarTurno = () =>
    ejecutar(() =>
      registrarTurno(negocioId!, empleado.id, empleado.pin, "salir"),
    );

  const registrar = () =>
    ejecutar(
      () =>
        movimientoCaja(
          negocioId!,
          empleado.id,
          empleado.pin,
          tipo,
          Number(monto),
          concepto,
        ),
      () => {
        setMonto("");
        setConcepto("");
      },
    );

  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: tema.fondo }}
      contentContainerStyle={{ padding: 24, gap: 16 }}
    >
      <Pressable
        onPress={() => router.back()}
        style={{ flexDirection: "row", gap: 6, alignItems: "center" }}
      >
        <IconArrowLeft size={18} color={tema.textoSec} />
        <Text style={{ color: tema.textoSec }}>Volver a venta</Text>
      </Pressable>

      <Text style={{ color: tema.texto, fontSize: 22, fontWeight: "500" }}>
        Caja · {empleado.nombre}
      </Text>

      {turno.isLoading && <ActivityIndicator color={tema.texto} />}

      {/* TURNO */}
      {!turno.isLoading && !turno.data && (
        <View
          style={{
            gap: 10,
            padding: 16,
            borderRadius: 12,
            borderWidth: 1,
            borderColor: tema.borde,
            backgroundColor: tema.superficie,
          }}
        >
          <Text style={{ color: tema.texto, fontSize: 16 }}>
            No tienes turno abierto
          </Text>
          {empleado.rol !== "cocinero" && (
            <TextInput
              keyboardType="decimal-pad"
              placeholder="Fondo inicial en caja (opcional)"
              placeholderTextColor={tema.textoMuted}
              value={fondoTxt}
              onChangeText={setFondoTxt}
              style={campo}
            />
          )}
          <Pressable
            onPress={abrirTurno}
            disabled={busy}
            style={[btn(true, "#3B8F7A"), { padding: 14 }]}
          >
            {busy ? (
              <ActivityIndicator color="#fff" />
            ) : (
              <>
                <IconLogin size={18} color="#fff" />
                <Text style={{ color: "#fff", fontSize: 16 }}>
                  Entrar a turno
                </Text>
              </>
            )}
          </Pressable>
        </View>
      )}

      {turno.data && (
        <>
          <View
            style={{
              gap: 8,
              padding: 16,
              borderRadius: 12,
              borderWidth: 1,
              borderColor: tema.borde,
              backgroundColor: tema.superficie,
            }}
          >
            <Text style={{ color: tema.textoSec, fontSize: 13 }}>
              Turno abierto desde{" "}
              {new Date(turno.data.entrada_at).toLocaleTimeString("es-MX", {
                hour: "2-digit",
                minute: "2-digit",
              })}
            </Text>

            {resumen.data && (
              <>
                <Fila
                  etiqueta="Fondo inicial"
                  valor={money(resumen.data.fondo)}
                />
                <Fila
                  etiqueta="Ventas en efectivo"
                  valor={money(resumen.data.efectivo)}
                />
                <Fila
                  etiqueta="Retiros"
                  valor={`-${money(resumen.data.retiros)}`}
                />
                <Fila
                  etiqueta="Gastos"
                  valor={`-${money(resumen.data.gastos)}`}
                />
                <View
                  style={{
                    borderTopWidth: 1,
                    borderColor: tema.borde,
                    paddingTop: 8,
                  }}
                >
                  <Fila
                    etiqueta="En caja"
                    valor={money(resumen.data.enCaja)}
                    grande
                  />
                </View>
              </>
            )}
          </View>

          {tiposPermitidos.length > 0 && (
            <View
              style={{
                gap: 10,
                padding: 16,
                borderRadius: 12,
                borderWidth: 1,
                borderColor: tema.borde,
                backgroundColor: tema.superficie,
              }}
            >
              <Text
                style={{ color: tema.texto, fontSize: 16, fontWeight: "500" }}
              >
                Registrar movimiento
              </Text>
              <View style={{ flexDirection: "row", gap: 8 }}>
                {tiposPermitidos.map((t) => (
                  <Pressable
                    key={t}
                    onPress={() => setTipo(t)}
                    style={[btn(tipo === t), { flex: 1 }]}
                  >
                    <Text style={{ color: tema.texto }}>
                      {t === "retiro" ? "Retiro" : "Gasto"}
                    </Text>
                  </Pressable>
                ))}
              </View>
              <TextInput
                keyboardType="decimal-pad"
                placeholder="Monto"
                placeholderTextColor={tema.textoMuted}
                value={monto}
                onChangeText={setMonto}
                style={campo}
              />
              <TextInput
                placeholder="Concepto (ej. hielo, gas, pago a proveedor)"
                placeholderTextColor={tema.textoMuted}
                value={concepto}
                onChangeText={setConcepto}
                style={campo}
              />
              <Pressable
                onPress={registrar}
                disabled={busy}
                style={[btn(true), { padding: 14 }]}
              >
                {busy ? (
                  <ActivityIndicator color="#fff" />
                ) : (
                  <Text style={{ color: "#fff", fontSize: 15 }}>Registrar</Text>
                )}
              </Pressable>
            </View>
          )}

          {resumen.data && resumen.data.movimientos.length > 0 && (
            <View style={{ gap: 8 }}>
              <Text style={{ color: tema.textoSec, fontSize: 13 }}>
                Movimientos de este turno
              </Text>
              {resumen.data.movimientos.map((m) => (
                <View
                  key={m.id}
                  style={{
                    flexDirection: "row",
                    justifyContent: "space-between",
                    padding: 10,
                    borderRadius: 8,
                    backgroundColor: tema.superficie2,
                  }}
                >
                  <Text style={{ color: tema.texto }}>
                    {m.tipo === "retiro" ? "Retiro" : "Gasto"} · {m.concepto}
                  </Text>
                  <Text style={{ color: tema.texto }}>{money(m.monto)}</Text>
                </View>
              ))}
            </View>
          )}

          <Pressable
            onPress={cerrarTurno}
            disabled={busy}
            style={[btn(false), { padding: 14 }]}
          >
            <IconLogout size={18} color={tema.texto} />
            <Text style={{ color: tema.texto, fontSize: 15 }}>
              Salir del turno
            </Text>
          </Pressable>
        </>
      )}

      {error && (
        <Text style={{ color: tema.peligro, fontSize: 14 }}>{error}</Text>
      )}
    </ScrollView>
  );
}

function Fila({
  etiqueta,
  valor,
  grande,
}: {
  etiqueta: string;
  valor: string;
  grande?: boolean;
}) {
  return (
    <View style={{ flexDirection: "row", justifyContent: "space-between" }}>
      <Text
        style={{
          color: grande ? tema.texto : tema.textoSec,
          fontSize: grande ? 17 : 14,
          fontWeight: grande ? "500" : "400",
        }}
      >
        {etiqueta}
      </Text>
      <Text
        style={{
          color: tema.texto,
          fontSize: grande ? 17 : 14,
          fontWeight: grande ? "500" : "400",
        }}
      >
        {valor}
      </Text>
    </View>
  );
}
