import { fetchReporteDia } from "@/features/empleados/api";
import { useEsEscritorio } from "@/hooks/useAnchoPantalla";
import { tema } from "@/theme/tema";
import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { ActivityIndicator, Pressable, Text, View } from "react-native";
import Animated, { FadeIn } from "react-native-reanimated";

type Props = {
  negocioId: string;
  empleado: { id: string; pin: string };
};

const money = (n: number) => `$${Number(n).toFixed(2)}`;
const horas = (m: number) =>
  `${Math.floor(m / 60)} h ${String(m % 60).padStart(2, "0")} min`;
const ROL: Record<string, string> = {
  dueno: "Dueño",
  servicio: "Servicio",
  cocinero: "Cocina",
};

function Dato({
  etiqueta,
  valor,
  color,
}: {
  etiqueta: string;
  valor: string;
  color?: string;
}) {
  return (
    <View
      style={{
        width: "48%",
        padding: 16,
        gap: 6,
        borderRadius: 16,
        backgroundColor: tema.superficie,
        borderWidth: 1,
        borderColor: tema.borde,
      }}
    >
      <Text style={{ color: tema.textoSec, fontSize: 13 }}>{etiqueta}</Text>
      <Text
        style={{ color: color ?? tema.texto, fontSize: 22, fontWeight: "600" }}
      >
        {valor}
      </Text>
    </View>
  );
}

function Barra({
  etiqueta,
  valor,
  total,
  color,
}: {
  etiqueta: string;
  valor: number;
  total: number;
  color: string;
}) {
  const pct = total > 0 ? Math.round((valor / total) * 100) : 0;
  return (
    <View style={{ gap: 6 }}>
      <View
        style={{
          flexDirection: "row",
          justifyContent: "space-between",
        }}
      >
        <Text style={{ color: tema.texto, fontSize: 14 }}>{etiqueta}</Text>
        <Text style={{ color: tema.textoSec, fontSize: 14 }}>
          {money(valor)} · {pct}%
        </Text>
      </View>
      <View
        style={{
          height: 6,
          borderRadius: 3,
          backgroundColor: tema.superficie2,
          overflow: "hidden",
        }}
      >
        <View
          style={{
            width: `${pct}%`,
            height: 6,
            borderRadius: 3,
            backgroundColor: color,
          }}
        />
      </View>
    </View>
  );
}

export function ReporteDia({ negocioId, empleado }: Props) {
  const amplio = useEsEscritorio();
  const [diasAtras, setDiasAtras] = useState<0 | 1>(0);

  const q = useQuery({
    queryKey: ["reporte", negocioId, diasAtras],
    queryFn: () => fetchReporteDia(negocioId, empleado, diasAtras),
    refetchInterval: diasAtras === 0 ? 15000 : false,
  });

  const r = q.data;
  const titulo = r
    ? new Date(`${r.fecha}T12:00:00`).toLocaleDateString("es-MX", {
        weekday: "long",
        day: "numeric",
        month: "long",
      })
    : "";

  return (
    <View style={{ gap: 20 }}>
      <View
        style={{
          flexDirection: "row",
          flexWrap: "wrap",
          gap: 12,
          alignItems: "center",
          justifyContent: "space-between",
        }}
      >
        <View style={{ gap: 2 }}>
          <Text
            style={{
              color: tema.texto,
              fontSize: 20,
              fontWeight: "600",
              textTransform: "capitalize",
            }}
          >
            {titulo || "Reporte"}
          </Text>
          <Text style={{ color: tema.textoSec, fontSize: 13 }}>
            Ventas cobradas en el día, hora de Cancún
          </Text>
        </View>

        <View
          style={{
            flexDirection: "row",
            gap: 4,
            padding: 4,
            borderRadius: 12,
            backgroundColor: tema.superficie,
            width: amplio ? 200 : "100%",
          }}
        >
          {[
            { id: 0 as const, texto: "Hoy" },
            { id: 1 as const, texto: "Ayer" },
          ].map((o) => {
            const activo = diasAtras === o.id;
            return (
              <Pressable
                key={o.id}
                onPress={() => setDiasAtras(o.id)}
                style={{
                  flex: 1,
                  alignItems: "center",
                  paddingVertical: 9,
                  borderRadius: 10,
                  backgroundColor: activo ? tema.acento : "transparent",
                }}
              >
                <Text
                  style={{
                    color: activo ? "#fff" : tema.textoSec,
                    fontSize: 14,
                    fontWeight: "500",
                  }}
                >
                  {o.texto}
                </Text>
              </Pressable>
            );
          })}
        </View>
      </View>

      {q.isLoading && <ActivityIndicator color={tema.textoSec} />}
      {q.error && (
        <Text style={{ color: tema.peligro, fontSize: 14 }}>
          {(q.error as Error).message}
        </Text>
      )}

      {r && (
        <Animated.View
          entering={FadeIn.duration(180)}
          style={{ flexDirection: amplio ? "row" : "column", gap: 20, alignItems: amplio ? "flex-start" : "stretch" }}
        >
          {/* Izquierda: cifras y métodos de pago */}
          <View style={{ flex: amplio ? 1 : undefined, gap: 16 }}>
            <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 12 }}>
              <Dato etiqueta="Ventas" valor={String(r.ventas)} />
              <Dato etiqueta="Total vendido" valor={money(r.total)} />
              <Dato
                etiqueta="Propinas"
                valor={money(r.propinas)}
                color="#3FB27F"
              />
              <Dato
                etiqueta="Gastos"
                valor={money(r.gastos)}
                color={tema.peligro}
              />
              <Dato
                etiqueta="Retiros"
                valor={money(r.retiros)}
                color={tema.peligro}
              />
              <Dato
                etiqueta="Abiertos ahora"
                valor={diasAtras === 0 ? String(r.abiertos) : "—"}
              />
            </View>

            <View
              style={{
                gap: 16,
                padding: 18,
                borderRadius: 18,
                backgroundColor: tema.superficie,
                borderWidth: 1,
                borderColor: tema.borde,
              }}
            >
              <Text
                style={{ color: tema.texto, fontSize: 16, fontWeight: "600" }}
              >
                Ventas por método
              </Text>
              <Barra
                etiqueta="Efectivo"
                valor={r.efectivo}
                total={r.total}
                color="#3FB27F"
              />
              <Barra
                etiqueta="Tarjeta"
                valor={r.tarjeta}
                total={r.total}
                color="#4A8FD9"
              />
              <Barra
                etiqueta="Transferencia"
                valor={r.transferencia}
                total={r.total}
                color="#BA7517"
              />
            </View>
          </View>

          {/* Derecha: desglose por empleado */}
          <View style={{ width: amplio ? 360 : "100%", gap: 12 }}>
            <Text style={{ color: tema.textoSec, fontSize: 13 }}>
              Por empleado
            </Text>

            {r.empleados.length === 0 && (
              <Text style={{ color: tema.textoMuted, fontSize: 14 }}>
                Sin movimientos este día
              </Text>
            )}

            {r.empleados.map((e) => (
              <View
                key={e.nombre}
                style={{
                  gap: 10,
                  padding: 14,
                  borderRadius: 14,
                  backgroundColor: tema.superficie,
                  borderWidth: 1,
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
                  <View style={{ gap: 2 }}>
                    <Text
                      style={{
                        color: tema.texto,
                        fontSize: 15,
                        fontWeight: "500",
                      }}
                    >
                      {e.nombre}
                    </Text>
                    <Text style={{ color: tema.textoSec, fontSize: 12 }}>
                      {ROL[e.rol] ?? e.rol} · {horas(e.minutos)}
                    </Text>
                  </View>
                  <Text
                    style={{
                      color: tema.texto,
                      fontSize: 15,
                      fontWeight: "600",
                    }}
                  >
                    {money(e.total)}
                  </Text>
                </View>
                <View
                  style={{
                    flexDirection: "row",
                    justifyContent: "space-between",
                  }}
                >
                  <Text style={{ color: tema.textoSec, fontSize: 13 }}>
                    {e.ventas} venta(s)
                  </Text>
                  <Text style={{ color: "#3FB27F", fontSize: 13 }}>
                    Propinas {money(e.propinas)}
                  </Text>
                </View>
              </View>
            ))}
          </View>
        </Animated.View>
      )}
    </View>
  );
}
