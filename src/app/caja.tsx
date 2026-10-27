import { CajaCard } from "@/components/CajaCard";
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
} from "@/features/empleados/api";
import { useEmpleado } from "@/features/empleados/sesion";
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

type Pestana = "caja" | "reporte";

const money = (n: number) =>
  `${n < 0 ? "-" : ""}$${Math.abs(Number(n)).toFixed(2)}`;
const signo = (n: number) => `${n > 0 ? "+" : ""}${money(n)}`;

const campo = {
  borderWidth: 1,
  borderColor: tema.borde,
  borderRadius: 10,
  padding: 12,
  fontSize: 16,
  color: tema.texto,
  backgroundColor: tema.fondo,
};

const chip = (activo: boolean) => ({
  flex: 1,
  paddingVertical: 10,
  borderRadius: 10,
  alignItems: "center" as const,
  borderWidth: 1,
  borderColor: activo ? tema.acento : tema.borde,
  backgroundColor: activo ? tema.acento : tema.superficie2,
});

function Seccion({ children }: { children: React.ReactNode }) {
  return (
    <View
      style={{
        gap: 12,
        padding: 18,
        borderRadius: 18,
        backgroundColor: tema.superficie,
      }}
    >
      {children}
    </View>
  );
}

function Pestanas({
  valor,
  onChange,
}: {
  valor: Pestana;
  onChange: (v: Pestana) => void;
}) {
  const opciones: { id: Pestana; texto: string }[] = [
    { id: "caja", texto: "Caja" },
    { id: "reporte", texto: "Reporte del día" },
  ];
  return (
    <View style={{ flexDirection: "row", gap: 8, width: 360 }}>
      {opciones.map((o) => (
        <Pressable
          key={o.id}
          onPress={() => onChange(o.id)}
          style={chip(valor === o.id)}
        >
          <Text
            style={{
              color: valor === o.id ? "#fff" : tema.texto,
              fontSize: 14,
            }}
          >
            {o.texto}
          </Text>
        </Pressable>
      ))}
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
        gap: 6,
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
        Cerró {c.cerrada_por ?? "—"} · Fondo {money(c.fondo)} · Esperado{" "}
        {money(c.esperado)} · Contado {money(c.conteo)}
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
  const [tipo, setTipo] = useState<"retiro" | "gasto">("gasto");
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
    queryFn: () => fetchMovimientosCaja(cajaId!),
    enabled: !!cajaId,
    refetchInterval: 5000,
  });

  const historial = useQuery({
    queryKey: ["historialCajas", negocioId],
    queryFn: () =>
      fetchHistorialCajas(negocioId!, { id: empleado!.id, pin: empleado!.pin }),
    enabled: !!negocioId && !!empleado && empleado.rol === "dueno",
  });

  if (!empleado || !negocioId) return null;

  const esDueno = empleado.rol === "dueno";
  const abierta = !!caja.data?.abierta;
  const tiposPermitidos: ("retiro" | "gasto")[] = esDueno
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
      setError("Sin conexión. Intenta de nuevo.");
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
      setError("Sin conexión. Intenta de nuevo.");
    } finally {
      setBusy(false);
    }
  }

  const cabecera = (
    <>
      <View style={{ width: 360 }}>
        <Pressable
          onPress={() => router.back()}
          style={{
            flexDirection: "row",
            gap: 6,
            alignItems: "center",
            padding: 6,
          }}
        >
          <IconArrowLeft size={18} color={tema.textoSec} />
          <Text style={{ color: tema.textoSec }}>Volver a venta</Text>
        </Pressable>
      </View>

      <Text
        style={{
          color: tema.texto,
          fontSize: 22,
          fontWeight: "600",
          width: 360,
        }}
      >
        Caja
      </Text>

      {esDueno && <Pestanas valor={pestana} onChange={setPestana} />}
    </>
  );

  if (esDueno && pestana === "reporte") {
    return (
      <ScrollView
        style={{ flex: 1, backgroundColor: tema.fondo }}
        contentContainerStyle={{ padding: 24, gap: 16, alignItems: "center" }}
      >
        {cabecera}
        <ReporteDia
          negocioId={negocioId}
          empleado={{ id: empleado.id, pin: empleado.pin }}
        />
      </ScrollView>
    );
  }

  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: tema.fondo }}
      contentContainerStyle={{ padding: 24, gap: 16, alignItems: "center" }}
    >
      {cabecera}

      <CajaCard caja={caja.data} />

      {aviso && (
        <Text style={{ color: "#3FB27F", fontSize: 14, width: 360 }}>
          {aviso}
        </Text>
      )}
      {error && (
        <Text style={{ color: tema.peligro, fontSize: 14, width: 360 }}>
          {error}
        </Text>
      )}

      {!abierta && esDueno && (
        <Seccion>
          <Text style={{ color: tema.texto, fontSize: 16, fontWeight: "500" }}>
            Abrir caja
          </Text>
          <TextInput
            keyboardType="decimal-pad"
            placeholder="Fondo inicial"
            placeholderTextColor={tema.textoMuted}
            value={fondoTxt}
            onChangeText={setFondoTxt}
            style={campo}
          />
          <Pressable
            onPress={abrir}
            disabled={busy}
            style={{
              padding: 14,
              borderRadius: 12,
              alignItems: "center",
              backgroundColor: tema.acento,
            }}
          >
            <Text style={{ color: "#fff", fontSize: 15, fontWeight: "500" }}>
              Abrir caja
            </Text>
          </Pressable>
        </Seccion>
      )}

      {!abierta && !esDueno && (
        <Text style={{ color: tema.textoMuted, fontSize: 15, width: 360 }}>
          La caja está cerrada. El dueño la abre al iniciar turno.
        </Text>
      )}

      {abierta && tiposPermitidos.length > 0 && (
        <Seccion>
          <Text style={{ color: tema.texto, fontSize: 16, fontWeight: "500" }}>
            Registrar movimiento
          </Text>
          <View style={{ flexDirection: "row", gap: 8 }}>
            {tiposPermitidos.map((t) => (
              <Pressable
                key={t}
                onPress={() => setTipo(t)}
                style={chip(tipo === t)}
              >
                <Text style={{ color: tipo === t ? "#fff" : tema.texto }}>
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
            placeholder="Concepto (ej. hielo, gas, proveedor)"
            placeholderTextColor={tema.textoMuted}
            value={concepto}
            onChangeText={setConcepto}
            style={campo}
          />
          <Pressable
            onPress={registrar}
            disabled={busy}
            style={{
              padding: 14,
              borderRadius: 12,
              alignItems: "center",
              backgroundColor: tema.acento,
            }}
          >
            <Text style={{ color: "#fff", fontSize: 15, fontWeight: "500" }}>
              Registrar
            </Text>
          </Pressable>
        </Seccion>
      )}

      {abierta && (
        <View style={{ width: 360, gap: 8 }}>
          <Text style={{ color: tema.textoSec, fontSize: 13 }}>
            Movimientos de la caja
          </Text>
          {movs.isLoading && <ActivityIndicator color={tema.texto} />}
          {movs.data?.length === 0 && (
            <Text style={{ color: tema.textoMuted, fontSize: 14 }}>
              Sin movimientos todavía
            </Text>
          )}
          {movs.data?.map((m) => (
            <View
              key={m.id}
              style={{
                flexDirection: "row",
                justifyContent: "space-between",
                alignItems: "center",
                padding: 12,
                borderRadius: 12,
                backgroundColor: tema.superficie2,
              }}
            >
              <View style={{ flex: 1, gap: 2 }}>
                <Text style={{ color: tema.texto, fontSize: 14 }}>
                  {m.concepto}
                </Text>
                <Text style={{ color: tema.textoSec, fontSize: 12 }}>
                  {m.tipo === "retiro" ? "Retiro" : "Gasto"} · {m.quien}
                </Text>
              </View>
              <Text style={{ color: tema.texto, fontSize: 15 }}>
                -{money(m.monto)}
              </Text>
            </View>
          ))}
        </View>
      )}

      {abierta && esDueno && (
        <Seccion>
          <Text style={{ color: tema.texto, fontSize: 16, fontWeight: "500" }}>
            Cerrar caja
          </Text>
          <Text style={{ color: tema.textoSec, fontSize: 13 }}>
            Cuenta el efectivo y escribe el monto. El sistema calcula la
            diferencia al confirmar.
          </Text>
          <TextInput
            keyboardType="decimal-pad"
            placeholder="Efectivo contado"
            placeholderTextColor={tema.textoMuted}
            value={conteoTxt}
            onChangeText={setConteoTxt}
            style={campo}
          />
          <Pressable
            onPress={cerrar}
            disabled={busy}
            style={{
              padding: 14,
              borderRadius: 12,
              alignItems: "center",
              backgroundColor: tema.peligro,
            }}
          >
            <Text style={{ color: "#fff", fontSize: 15, fontWeight: "500" }}>
              Cerrar caja
            </Text>
          </Pressable>
        </Seccion>
      )}

      {esDueno && (
        <View style={{ width: 360, gap: 8 }}>
          <Text style={{ color: tema.textoSec, fontSize: 13 }}>
            Cierres anteriores
          </Text>
          {historial.isLoading && <ActivityIndicator color={tema.texto} />}
          {historial.error && (
            <Text style={{ color: tema.peligro, fontSize: 13 }}>
              {(historial.error as Error).message}
            </Text>
          )}
          {historial.data?.length === 0 && (
            <Text style={{ color: tema.textoMuted, fontSize: 14 }}>
              Todavía no hay cierres
            </Text>
          )}
          {historial.data?.map((c) => (
            <FilaCierre key={c.id} c={c} />
          ))}
        </View>
      )}
    </ScrollView>
  );
}
