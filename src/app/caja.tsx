import { ConteoArqueo, HistorialArqueos } from "@/components/ArqueoCaja";
import { PersonalPanel } from "@/components/PersonalPanel";
import { ReporteDia } from "@/components/ReporteDia";
import { fetchNegocioId } from "@/features/catalogo/api";
import { totalManual } from "@/features/caja/arqueos";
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
import { useEsEscritorio } from "@/hooks/useAnchoPantalla";
import { tema } from "@/theme/tema";
import { IconArrowLeft } from "@/theme/iconos";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useRouter } from "expo-router";
import { useState, type ReactNode } from "react";
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";

type Pestana = "caja" | "reporte" | "personal";
type Tipo = "retiro" | "gasto";
type Seccion = "movimientos" | "arqueo" | "cierre" | "historial";

const formato = new Intl.NumberFormat("es-MX", { style: "currency", currency: "MXN" });
const money = (n: number) => formato.format(Math.abs(n));
const signo = (n: number) => `${n > 0 ? "+" : n < 0 ? "-" : ""}${money(n)}`;
const importe = (n: number | null | undefined) => n != null && Number.isFinite(Number(n))
  ? formato.format(Number(n)) : "—";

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
  color = tema.acentoSuave,
}: {
  activo: boolean;
  texto: string;
  onPress: () => void;
  color?: string;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ selected: activo }}
      onPress={onPress}
      style={({ pressed }) => ({
        alignItems: "center",
        justifyContent: "center",
        minHeight: 44,
        paddingHorizontal: 12,
        borderRadius: 8,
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
    <View
      style={{
        gap: 14,
        padding: 18,
        borderRadius: 12,
        backgroundColor: tema.superficie,
        borderWidth: 1,
        borderColor: tema.borde,
      }}
    >
      <View style={{ gap: 4 }}>
        <Text accessibilityRole="header" style={{ color: tema.texto, fontSize: 18, fontWeight: "700" }}>
          {titulo}
        </Text>
        {hint && (
          <Text style={{ color: tema.textoSec, fontSize: 13 }}>{hint}</Text>
        )}
      </View>
      {children}
    </View>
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
      accessibilityRole="button"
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
  const hora = new Date(m.created_at).toLocaleTimeString("es-MX", { hour: "2-digit", minute: "2-digit" });
  return (
    <View
      style={{
        flexDirection: "row",
        alignItems: "center",
        gap: 12,
        paddingVertical: 10,
        borderTopWidth: 1,
        borderColor: tema.borde,
      }}
    >
      <View style={{ flex: 1, gap: 2 }}>
        <Text style={{ color: tema.texto, fontSize: 14 }}>{m.concepto || (m.tipo === "retiro" ? "Retiro" : "Gasto")}</Text>
        <Text style={{ color: tema.textoSec, fontSize: 12 }}>
          {m.tipo === "retiro" ? "Retiro" : "Gasto"} · {m.quien} · {hora}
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
        paddingVertical: 12,
        gap: 8,
        borderTopWidth: 1,
        borderColor: tema.borde,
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
      <Text style={s.secundario}>Cerró {c.cerrada_por ?? "—"}</Text>
      <View style={s.metricas}>
        <Metrica etiqueta="Fondo" valor={importe(c.fondo)} />
        <Metrica etiqueta="Esperado" valor={importe(c.esperado)} />
        <Metrica etiqueta="Contado" valor={importe(c.conteo)} />
      </View>
    </View>
  );
}

export default function Caja() {
  const router = useRouter();
  const qc = useQueryClient();
  const empleado = useEmpleado((s) => s.empleado);
  const escritorio = useEsEscritorio();

  const [pestana, setPestana] = useState<Pestana>("caja");
  const [seccion, setSeccion] = useState<Seccion>("movimientos");
  const [fondoTxt, setFondoTxt] = useState("");
  const [tipo, setTipo] = useState<Tipo>("gasto");
  const [monto, setMonto] = useState("");
  const [concepto, setConcepto] = useState("");
  const [conteoTxt, setConteoTxt] = useState("");
  const [aviso, setAviso] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [cajaEnArqueo, setCajaEnArqueo] = useState<string | null>(null);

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

  if (!empleado) return null;
  if (!negocioId) return (
    <View style={[s.pantalla, s.contenido]}>
      {negocio.isPending ? <ActivityIndicator accessibilityLabel="Cargando negocio" color={tema.acento} /> : (
        <Panel titulo="No se pudo abrir la caja" hint="Verifica que tu cuenta tenga un negocio disponible.">
          <Boton texto="Reintentar" color={tema.acentoSuave} onPress={() => void negocio.refetch()} />
          <Boton texto="Volver a Venta" color={tema.superficie2} onPress={() => router.back()} />
        </Panel>
      )}
    </View>
  );

  const esDueno = empleado.rol === "dueno";
  const abierta = !!caja.data?.abierta;
  const cred = { id: empleado.id, pin: empleado.pin };
  const saldoEsperado = caja.data?.en_caja == null ? null : Number(caja.data.en_caja);
  const tiposPermitidos: Tipo[] = esDueno
    ? ["retiro", "gasto"]
    : empleado.rol === "servicio"
      ? ["gasto"]
      : [];
  const vista = esDueno && (abierta || seccion === "historial") ? seccion : "movimientos";
  const tipoActivo = tiposPermitidos.includes(tipo) ? tipo : "gasto";
  const contadoCierre = totalManual(conteoTxt);
  const esperadoCierre = saldoEsperado !== null && Number.isFinite(saldoEsperado)
    ? Math.round(saldoEsperado * 100) : null;
  const diferenciaCierre = contadoCierre !== null && esperadoCierre !== null
    ? (contadoCierre - esperadoCierre) / 100 : null;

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
    const negocioActivo = negocioId;
    if (!negocioActivo || abierta || !esDueno || busy) return;
    const fondo = totalManual(fondoTxt);
    if (fondo === null) return setError("Escribe un fondo inicial válido");
    run(
      () =>
        abrirCaja(negocioActivo, cred.id, cred.pin, fondo / 100),
      "Caja abierta",
      () => setFondoTxt(""),
    );
  }

  function registrar() {
    if (!abierta || !tiposPermitidos.length || busy) return;
    const centavos = totalManual(monto);
    if (centavos === null || centavos <= 0)
      return setError("Escribe un monto mayor a cero");
    run(
      () =>
        movimientoCaja(
          negocioId!,
          empleado!.id,
          empleado!.pin,
          tipoActivo,
          centavos / 100,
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
    if (busy || !abierta || !esDueno) return;
    if (contadoCierre === null)
      return setError("Escribe un total contado válido para cerrar la caja");
    limpiarMensajes();
    setBusy(true);
    try {
      const r = await cerrarCaja(
        negocioId!,
        empleado!.id,
        empleado!.pin,
        contadoCierre / 100,
      );
      if (!r.ok) {
        setError(r.error ?? "No se pudo cerrar la caja");
        return;
      }
      setConteoTxt("");
      setSeccion("historial");
      setAviso(`Caja cerrada. Diferencia: ${signo(r.diferencia ?? 0)}`);
      qc.invalidateQueries({ queryKey: ["caja"] });
      qc.invalidateQueries({ queryKey: ["historialCajas"] });
    } catch {
      setError("Sin conexión. Intenta de nuevo.");
    } finally {
      setBusy(false);
    }
  }

  const secciones: { id: Seccion; etiqueta: string }[] = [
    { id: "movimientos", etiqueta: abierta ? "Movimientos" : "Apertura" },
  ];
  if (esDueno && abierta) {
    secciones.push({ id: "arqueo", etiqueta: "Arqueo" }, { id: "cierre", etiqueta: "Cierre" });
  }
  if (esDueno) secciones.push({ id: "historial", etiqueta: "Historial" });

  return (
    <View style={s.pantalla}>
      <View style={s.barra}>
        <Pressable accessibilityRole="button" accessibilityLabel="Volver a Venta"
          onPress={() => router.back()} style={s.volver}>
          <IconArrowLeft size={18} color={tema.textoSec} />
          <Text style={s.secundario}>Venta</Text>
        </Pressable>
        <Text accessibilityRole="header" style={s.titulo}>Caja</Text>
        {esDueno && (
          <View style={[s.tabs, !escritorio && s.anchoCompleto]}>
            <Pill activo={pestana === "caja"} texto="Caja" onPress={() => setPestana("caja")} />
            <Pill activo={pestana === "reporte"} texto="Reporte del día" onPress={() => setPestana("reporte")} />
            <Pill activo={pestana === "personal"} texto="Negocio" onPress={() => setPestana("personal")} />
          </View>
        )}
      </View>

      <ScrollView keyboardShouldPersistTaps="handled"
        contentContainerStyle={[s.contenido, escritorio && s.contenidoAncho]}>
        {esDueno && pestana === "personal" ? (
          <PersonalPanel negocioId={negocioId} dueno={cred} />
        ) : esDueno && pestana === "reporte" ? (
          <ReporteDia negocioId={negocioId} empleado={cred} />
        ) : (
          <>
            {caja.isPending ? (
              <ActivityIndicator accessibilityLabel="Cargando caja" color={tema.acento} />
            ) : caja.isError && !caja.data ? (
              <Panel titulo="No se pudo consultar la caja">
                <Boton texto="Reintentar" color={tema.acentoSuave} onPress={() => void caja.refetch()} />
              </Panel>
            ) : (
              <>
                <View style={s.resumen}>
                  <View style={s.resumenCabecera}>
                    <View style={s.grupo}>
                      <Text style={s.secundario}>Efectivo en caja</Text>
                      <Text style={s.saldo}>{abierta ? importe(saldoEsperado) : "—"}</Text>
                    </View>
                    <View style={[s.estado, abierta && s.estadoAbierto]}>
                      <Text style={[s.estadoTexto, abierta && s.estadoTextoAbierto]}>{abierta ? "Caja abierta" : "Caja cerrada"}</Text>
                    </View>
                  </View>
                  {abierta && (
                    <>
                      {caja.data?.abierta_at && (
                        <Text style={s.secundario}>
                          Apertura {new Date(caja.data.abierta_at).toLocaleString("es-MX", { dateStyle: "short", timeStyle: "short" })}
                          {caja.data.abierta_por ? ` · ${caja.data.abierta_por}` : ""}
                        </Text>
                      )}
                      <View style={s.metricas}>
                        <Metrica etiqueta="Fondo inicial" valor={importe(caja.data?.fondo)} />
                        <Metrica etiqueta="Ventas en efectivo" valor={importe(caja.data?.ventas_efectivo)} />
                        <Metrica etiqueta="Gastos" valor={importe(caja.data?.gastos)} />
                        <Metrica etiqueta="Retiros" valor={importe(caja.data?.retiros)} />
                      </View>
                    </>
                  )}
                </View>

                <View style={s.tabs}>
                  {secciones.map(({ id, etiqueta }) => (
                    <Pill key={id} activo={vista === id} texto={etiqueta} color={tema.acentoSuave}
                      onPress={() => {
                        setSeccion(id);
                        if (id === "arqueo") setCajaEnArqueo(cajaId);
                      }} />
                  ))}
                </View>

                {aviso && <Text accessibilityLiveRegion="polite" style={s.aviso}>{aviso}</Text>}
                {error && <Text accessibilityRole="alert" style={s.error}>{error}</Text>}

                {vista === "movimientos" && (
                  !abierta ? (
                    <Panel titulo="Apertura de caja" hint="Registra el efectivo con el que comienza la operación.">
                      {esDueno ? (
                        <>
                          <Campo etiqueta="Fondo inicial" valor={fondoTxt} onChange={setFondoTxt} decimal editable={!busy} />
                          <Boton texto="Abrir caja" color={tema.acentoSuave} onPress={abrir} disabled={busy} />
                        </>
                      ) : <Text style={s.secundario}>El dueño puede abrir la caja para iniciar el turno.</Text>}
                    </Panel>
                  ) : (
                    <View style={[s.columnas, escritorio && s.columnasAnchas]}>
                      {tiposPermitidos.length > 0 && (
                        <View style={[escritorio && s.columnaFormulario]}>
                          <Panel titulo="Registrar salida" hint="Registra un gasto o retiro de esta caja.">
                            {tiposPermitidos.length > 1 && (
                              <View style={s.tabs}>
                                {tiposPermitidos.map((t) => (
                                  <Pill key={t} activo={tipoActivo === t} texto={t === "retiro" ? "Retiro" : "Gasto"}
                                    color={tema.acentoSuave} onPress={() => setTipo(t)} />
                                ))}
                              </View>
                            )}
                            <Campo etiqueta="Monto" valor={monto} onChange={setMonto} decimal editable={!busy} />
                            <Campo etiqueta="Concepto" valor={concepto} onChange={setConcepto} editable={!busy}
                              placeholder="Ej. hielo, gas o proveedor" />
                            <Boton texto={tipoActivo === "retiro" ? "Registrar retiro" : "Registrar gasto"}
                              color={tema.acentoSuave} onPress={registrar} disabled={busy} />
                          </Panel>
                        </View>
                      )}
                      <View style={escritorio ? s.columna : undefined}>
                        <Panel titulo="Movimientos de esta caja">
                          {movs.isLoading && <ActivityIndicator color={tema.acento} />}
                          {movs.isError && <Boton texto="Reintentar movimientos" color={tema.acentoSuave} onPress={() => void movs.refetch()} />}
                          {movs.data?.length === 0 && <Text style={s.secundario}>Sin movimientos todavía.</Text>}
                          {movs.data?.map((m) => <Movimiento key={m.id} m={m} />)}
                        </Panel>
                      </View>
                    </View>
                  )
                )}

                {esDueno && cajaId && cajaEnArqueo === cajaId && esperadoCierre !== null && (
                  <View style={vista !== "arqueo" ? s.oculto : undefined}>
                    <Panel titulo="Arqueo de efectivo" hint="Compara el conteo con el saldo esperado. La caja sigue abierta.">
                      <ConteoArqueo key={cajaId} cajaId={cajaId} negocioId={negocioId} cred={cred}
                        esperado={esperadoCierre} deshabilitado={busy} />
                    </Panel>
                  </View>
                )}
                {vista === "arqueo" && (esperadoCierre === null || !cajaId) && (
                  <Panel titulo="Arqueo de efectivo"><Text style={s.secundario}>El saldo esperado no está disponible todavía.</Text></Panel>
                )}

                {vista === "cierre" && abierta && (
                  <Panel titulo="Cierre de caja" hint="Revisa el efectivo esperado y confirma el total que contaste.">
                    <View style={s.metricas}>
                      <Metrica etiqueta="Esperado" valor={importe(saldoEsperado)} />
                      <Metrica etiqueta="Contado" valor={contadoCierre === null ? "—" : importe(contadoCierre / 100)} />
                      <Metrica etiqueta="Diferencia estimada" valor={diferenciaCierre === null ? "—" : signo(diferenciaCierre)} />
                    </View>
                    <Campo etiqueta="Efectivo contado" valor={conteoTxt} onChange={setConteoTxt} decimal editable={!busy} />
                    <Boton texto={busy ? "Cerrando…" : "Confirmar cierre de caja"} color="#9B4040"
                      onPress={() => void cerrar()} disabled={busy || contadoCierre === null} />
                  </Panel>
                )}

                {vista === "historial" && esDueno && (
                  <View style={[s.columnas, escritorio && s.columnasAnchas]}>
                    <View style={escritorio ? s.columna : undefined}>
                      <Panel titulo="Arqueos recientes" hint="Abre un registro para ver el conteo y la diferencia.">
                        <HistorialArqueos negocioId={negocioId} cred={cred} />
                      </Panel>
                    </View>
                    <View style={escritorio ? s.columna : undefined}>
                      <Panel titulo="Cierres anteriores">
                        {historial.isLoading && <ActivityIndicator color={tema.acento} />}
                        {historial.isError && <Boton texto="Reintentar cierres" color={tema.acentoSuave} onPress={() => void historial.refetch()} />}
                        {historial.data?.length === 0 && <Text style={s.secundario}>Todavía no hay cierres.</Text>}
                        {historial.data?.map((c) => <FilaCierre key={c.id} c={c} />)}
                      </Panel>
                    </View>
                  </View>
                )}
              </>
            )}
          </>
        )}
      </ScrollView>
    </View>
  );
}

function Metrica({ etiqueta, valor }: { etiqueta: string; valor: string }) {
  return (
    <View style={s.metrica}>
      <Text style={s.secundario}>{etiqueta}</Text>
      <Text style={s.valor}>{valor}</Text>
    </View>
  );
}

function Campo({ etiqueta, valor, onChange, decimal, placeholder, editable }: {
  etiqueta: string; valor: string; onChange: (valor: string) => void;
  decimal?: boolean; placeholder?: string; editable: boolean;
}) {
  return (
    <View style={s.grupo}>
      <Text style={s.etiqueta}>{etiqueta}</Text>
      <TextInput accessibilityLabel={etiqueta} keyboardType={decimal ? "decimal-pad" : "default"}
        placeholder={placeholder ?? (decimal ? "0.00" : undefined)} placeholderTextColor={tema.textoSec}
        value={valor} onChangeText={onChange} editable={editable} style={input} />
    </View>
  );
}

const s = StyleSheet.create({
  pantalla: { flex: 1, backgroundColor: tema.fondo },
  barra: { flexDirection: "row", flexWrap: "wrap", alignItems: "center", gap: 12, paddingHorizontal: 16, paddingVertical: 8, borderBottomWidth: 1, borderColor: tema.borde },
  volver: { flexDirection: "row", alignItems: "center", gap: 8, minHeight: 44 },
  titulo: { flex: 1, color: tema.texto, fontSize: 20, fontWeight: "700" },
  anchoCompleto: { width: "100%" },
  contenido: { width: "100%", maxWidth: 1160, alignSelf: "center", padding: 16, gap: 16 },
  contenidoAncho: { padding: 24, gap: 20 },
  resumen: { gap: 12, borderWidth: 1, borderColor: tema.borde, borderRadius: 12, backgroundColor: tema.superficie, padding: 16 },
  resumenCabecera: { flexDirection: "row", flexWrap: "wrap", justifyContent: "space-between", alignItems: "flex-start", gap: 10 },
  estado: { borderRadius: 8, paddingHorizontal: 10, paddingVertical: 6, backgroundColor: tema.superficie2 },
  estadoAbierto: { backgroundColor: "#21463C" },
  estadoTexto: { color: tema.textoSec, fontSize: 13, fontWeight: "600" },
  estadoTextoAbierto: { color: "#A2E5CA" },
  saldo: { color: tema.texto, fontSize: 32, fontWeight: "700", fontVariant: ["tabular-nums"] },
  metricas: { flexDirection: "row", flexWrap: "wrap", gap: 10 },
  metrica: { minWidth: 116, flexGrow: 1, flexBasis: 116, gap: 5, padding: 10, borderRadius: 8, backgroundColor: tema.fondo },
  valor: { color: tema.texto, fontSize: 17, fontWeight: "600", fontVariant: ["tabular-nums"] },
  etiqueta: { color: tema.texto, fontSize: 14, fontWeight: "600" },
  secundario: { color: tema.textoSec, fontSize: 14 },
  grupo: { gap: 6 },
  tabs: { alignSelf: "flex-start", flexDirection: "row", flexWrap: "wrap", gap: 4, padding: 4, borderRadius: 10, backgroundColor: tema.superficie },
  columnas: { gap: 14 },
  columnasAnchas: { flexDirection: "row", alignItems: "flex-start" },
  columnaFormulario: { width: 340 },
  columna: { flex: 1, minWidth: 0 },
  oculto: { display: "none" },
  aviso: { color: "#A2E5CA", fontSize: 14 },
  error: { color: tema.peligro, fontSize: 14 },
});
