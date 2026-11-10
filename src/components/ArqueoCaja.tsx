import { fetchArqueos, guardarArqueo, type Arqueo } from "@/features/caja/api";
import { contarDenominaciones, denominaciones, formatoEfectivo, totalManual } from "@/features/caja/arqueos";
import { tema } from "@/theme/tema";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useRef, useState } from "react";
import { Pressable, StyleSheet, Text, TextInput, View } from "react-native";

type Props = { negocioId: string; cred: { id: string; pin: string } };

function etiquetaDiferencia(centavos: number) {
  if (!centavos) return "Cuadra";
  return `${centavos < 0 ? "Faltante" : "Sobrante"} ${formatoEfectivo(Math.abs(centavos))}`;
}

function Totales({ esperado, contado }: { esperado: number; contado: number | null }) {
  return (
    <View style={s.totales}>
      <Text style={s.secundario}>Esperado {formatoEfectivo(esperado)}</Text>
      <Text style={s.secundario}>Contado {contado === null ? "—" : formatoEfectivo(contado)}</Text>
      {contado !== null && <Text style={[s.etiqueta, contado !== esperado && s.diferencia]}>{etiquetaDiferencia(contado - esperado)}</Text>}
    </View>
  );
}

export function ConteoArqueo({ negocioId, cajaId, cred, esperado, deshabilitado }: Props & {
  cajaId: string; esperado: number; deshabilitado: boolean;
}) {
  const qc = useQueryClient();
  const [modo, setModo] = useState<"denominaciones" | "manual">("denominaciones");
  const [cantidades, setCantidades] = useState<Record<string, string>>({});
  const [manual, setManual] = useState("");
  const [motivo, setMotivo] = useState("");
  const [ocupado, setOcupado] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [guardado, setGuardado] = useState<Arqueo | null>(null);
  const solicitud = useRef<{ contenido: string; id: string } | null>(null);
  const enCurso = useRef(false);

  const conteo = modo === "denominaciones" ? contarDenominaciones(cantidades) : null;
  const contado = modo === "manual" ? totalManual(manual) : conteo?.total ?? null;
  const hayDiferencia = contado !== null && contado !== esperado;
  const puedeGuardar = !ocupado && !deshabilitado && contado !== null && (!hayDiferencia || !!motivo.trim());

  async function guardar() {
    if (enCurso.current || !puedeGuardar) return;
    const datos = {
      esperado, manual: modo === "manual" ? contado : null,
      piezas: conteo?.piezas ?? null, motivo: motivo.trim(),
    };
    const contenido = JSON.stringify(datos);
    if (solicitud.current?.contenido !== contenido) {
      solicitud.current = { contenido, id: `${Date.now()}-${Math.random().toString(36).slice(2)}` };
    }
    enCurso.current = true;
    setOcupado(true);
    setError(null);
    try {
      const arqueo = await guardarArqueo(negocioId, cajaId, cred, { ...datos, solicitud: solicitud.current.id });
      setGuardado(arqueo);
      setCantidades({});
      setManual("");
      setMotivo("");
      solicitud.current = null;
      void qc.invalidateQueries({ queryKey: ["arqueosCaja", negocioId] });
    } catch (e) {
      setError(e instanceof Error ? e.message : "No se pudo guardar el arqueo. Vuelve a intentar.");
      void qc.invalidateQueries({ queryKey: ["caja", negocioId] });
    } finally {
      enCurso.current = false;
      setOcupado(false);
    }
  }

  return (
    <View style={s.grupo}>
      <View style={s.modos}>
        {(["denominaciones", "manual"] as const).map((opcion) => (
          <Pressable key={opcion} accessibilityRole="button" accessibilityState={{ selected: modo === opcion }}
            disabled={ocupado} onPress={() => setModo(opcion)} style={[s.modo, modo === opcion && s.activo]}>
            <Text style={s.etiqueta}>{opcion === "manual" ? "Total manual" : "Por denominación"}</Text>
          </Pressable>
        ))}
      </View>
      {modo === "manual" ? (
        <TextInput accessibilityLabel="Total contado en pesos" placeholder="Total contado en pesos" placeholderTextColor={tema.textoSec}
          keyboardType="decimal-pad" style={s.campo} editable={!ocupado} value={manual} onChangeText={setManual} />
      ) : (["b", "m"] as const).map((tipo) => (
        <View key={tipo} style={s.grupo}>
          <Text style={s.etiqueta}>{tipo === "b" ? "Billetes" : "Monedas"}</Text>
          <View style={s.denominaciones}>
            {denominaciones.filter(({ id }) => id.startsWith(tipo)).map(({ id, centavos }) => (
              <View key={id} style={s.denominacion}>
                <Text style={s.secundario}>{formatoEfectivo(centavos)}</Text>
                <TextInput accessibilityLabel={`${tipo === "b" ? "Billetes" : "Monedas"} de ${formatoEfectivo(centavos)}`}
                  placeholder="0" placeholderTextColor={tema.textoSec} keyboardType="number-pad"
                  maxLength={4} style={s.campo} editable={!ocupado} value={cantidades[id] ?? ""}
                  onChangeText={(valor) => setCantidades((previo) => ({ ...previo, [id]: valor }))} />
              </View>
            ))}
          </View>
        </View>
      ))}
      <Totales esperado={esperado} contado={contado} />
      {hayDiferencia && (
        <TextInput accessibilityLabel="Motivo de la diferencia" placeholder="Motivo del faltante o sobrante"
          placeholderTextColor={tema.textoSec} style={s.campo} maxLength={300}
          editable={!ocupado} value={motivo} onChangeText={setMotivo} />
      )}
      {error && <Text accessibilityRole="alert" style={s.diferencia}>{error}</Text>}
      {!error && guardado && <Text accessibilityLiveRegion="polite" style={s.etiqueta}>Arqueo guardado · {etiquetaDiferencia(guardado.diferencia_centavos)}</Text>}
      <Pressable accessibilityRole="button" onPress={() => void guardar()} disabled={!puedeGuardar}
        style={({ pressed }) => [s.guardar, { opacity: !puedeGuardar ? 0.45 : pressed ? 0.8 : 1 }]}>
        <Text style={s.etiqueta}>{ocupado ? "Guardando…" : "Guardar arqueo"}</Text>
      </Pressable>
    </View>
  );
}

export function HistorialArqueos({ negocioId, cred }: Props) {
  const [detalle, setDetalle] = useState<string | null>(null);
  const arqueos = useQuery({
    queryKey: ["arqueosCaja", negocioId, cred.id], queryFn: () => fetchArqueos(negocioId, cred),
  });

  if (arqueos.isPending) return <Text style={s.secundario}>Cargando arqueos…</Text>;
  if (arqueos.isError) return (
    <Pressable accessibilityRole="button" style={s.modo} onPress={() => void arqueos.refetch()}>
      <Text style={s.diferencia}>No se pudo cargar el historial. Reintentar.</Text>
    </Pressable>
  );
  if (!arqueos.data.length) return <Text style={s.secundario}>Todavía no hay arqueos guardados.</Text>;
  return arqueos.data.map((arqueo) => {
    const expandido = detalle === arqueo.id;
    return (
      <View key={arqueo.id} style={s.registro}>
        <Pressable accessibilityRole="button" accessibilityState={{ expanded: expandido }}
          style={s.registroCabecera} onPress={() => setDetalle(expandido ? null : arqueo.id)}>
          <View style={s.grupo}>
            <Text style={s.etiqueta}>{arqueo.empleado_nombre}</Text>
            <Text style={s.secundario}>{new Date(arqueo.creado_at).toLocaleString("es-MX", { dateStyle: "short", timeStyle: "short" })}</Text>
          </View>
          <Text style={[s.etiqueta, !!arqueo.diferencia_centavos && s.diferencia]}>{etiquetaDiferencia(arqueo.diferencia_centavos)}</Text>
        </Pressable>
        {expandido && (
          <View style={s.grupo}>
            <Totales esperado={arqueo.esperado_centavos} contado={arqueo.contado_centavos} />
            <Text style={s.secundario}>{arqueo.denominaciones ? "Conteo por denominación" : "Total manual"}</Text>
            {arqueo.denominaciones && denominaciones.filter(({ id }) => !!arqueo.denominaciones?.[id]).map(({ id, centavos }) => (
              <Text key={id} style={s.etiqueta}>{arqueo.denominaciones?.[id]} × {id.startsWith("b") ? "billete" : "moneda"} de {formatoEfectivo(centavos)}</Text>
            ))}
            {arqueo.motivo && <Text style={s.etiqueta}>{arqueo.motivo}</Text>}
          </View>
        )}
      </View>
    );
  });
}

const s = StyleSheet.create({
  grupo: { gap: 8 },
  modos: { flexDirection: "row", flexWrap: "wrap", gap: 6 },
  modo: { minHeight: 44, justifyContent: "center", paddingHorizontal: 8, borderRadius: 8, backgroundColor: tema.superficie2 },
  activo: { backgroundColor: tema.acentoSuave },
  denominaciones: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  denominacion: { width: 72, gap: 4 },
  campo: { minHeight: 44, paddingHorizontal: 8, borderRadius: 8, color: tema.texto, backgroundColor: tema.fondo, borderWidth: 1, borderColor: tema.borde },
  totales: { gap: 6, padding: 10, borderRadius: 8, backgroundColor: tema.fondo },
  etiqueta: { color: tema.texto, fontSize: 14, fontWeight: "600" },
  secundario: { color: tema.textoSec, fontSize: 13 },
  diferencia: { color: tema.peligro, fontSize: 14 },
  guardar: { minHeight: 44, alignItems: "center", justifyContent: "center", borderRadius: 10, backgroundColor: tema.acentoSuave },
  registro: { borderTopWidth: 1, borderColor: tema.borde, paddingVertical: 8, gap: 8 },
  registroCabecera: { minHeight: 44, flexDirection: "row", flexWrap: "wrap", justifyContent: "space-between", alignItems: "center", gap: 8 },
});
