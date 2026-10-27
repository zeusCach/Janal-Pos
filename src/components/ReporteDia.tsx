import { fetchReporteDia } from "@/features/empleados/api";
import { tema } from "@/theme/tema";
import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { ActivityIndicator, Pressable, Text, View } from "react-native";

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

function Stat({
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
        width: 170,
        padding: 16,
        gap: 6,
        borderRadius: 16,
        backgroundColor: tema.superficie,
      }}
    >
      <Text style={{ color: tema.textoSec, fontSize: 13 }}>{etiqueta}</Text>
      <Text
        style={{ color: color ?? tema.texto, fontSize: 20, fontWeight: "600" }}
      >
        {valor}
      </Text>
    </View>
  );
}

function Fila({ etiqueta, valor }: { etiqueta: string; valor: string }) {
  return (
    <View style={{ flexDirection: "row", justifyContent: "space-between" }}>
      <Text style={{ color: tema.textoSec, fontSize: 15 }}>{etiqueta}</Text>
      <Text style={{ color: tema.texto, fontSize: 15 }}>{valor}</Text>
    </View>
  );
}

export function ReporteDia({ negocioId, empleado }: Props) {
  const [diasAtras, setDiasAtras] = useState(0);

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
    <View style={{ width: 560, gap: 16 }}>
      <View style={{ flexDirection: "row", gap: 8 }}>
        {[
          { id: 0, texto: "Hoy" },
          { id: 1, texto: "Ayer" },
        ].map((o) => {
          const activo = diasAtras === o.id;
          return (
            <Pressable
              key={o.id}
              onPress={() => setDiasAtras(o.id)}
              style={{
                flex: 1,
                paddingVertical: 10,
                borderRadius: 10,
                alignItems: "center",
                borderWidth: 1,
                borderColor: activo ? tema.acento : tema.borde,
                backgroundColor: activo ? tema.acento : tema.superficie2,
              }}
            >
              <Text
                style={{ color: activo ? "#fff" : tema.texto, fontSize: 14 }}
              >
                {o.texto}
              </Text>
            </Pressable>
          );
        })}
      </View>

      {q.isLoading && <ActivityIndicator color={tema.texto} />}
      {q.error && (
        <Text style={{ color: tema.peligro, fontSize: 13 }}>
          {(q.error as Error).message}
        </Text>
      )}

      {r && (
        <>
          <Text
            style={{
              color: tema.textoSec,
              fontSize: 14,
              textTransform: "capitalize",
            }}
          >
            {titulo}
          </Text>

          <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 12 }}>
            <Stat etiqueta="Ventas" valor={String(r.ventas)} />
            <Stat etiqueta="Total vendido" valor={money(r.total)} />
            <Stat
              etiqueta="Propinas"
              valor={money(r.propinas)}
              color="#3FB27F"
            />
            <Stat
              etiqueta="Gastos"
              valor={money(r.gastos)}
              color={tema.peligro}
            />
            <Stat
              etiqueta="Retiros"
              valor={money(r.retiros)}
              color={tema.peligro}
            />
            <Stat
              etiqueta="Abiertos ahora"
              valor={diasAtras === 0 ? String(r.abiertos) : "—"}
            />
          </View>

          <View
            style={{
              gap: 10,
              padding: 18,
              borderRadius: 18,
              backgroundColor: tema.superficie,
            }}
          >
            <Text
              style={{ color: tema.texto, fontSize: 15, fontWeight: "500" }}
            >
              Ventas por método
            </Text>
            <Fila etiqueta="Efectivo" valor={money(r.efectivo)} />
            <Fila etiqueta="Tarjeta" valor={money(r.tarjeta)} />
            <Fila etiqueta="Transferencia" valor={money(r.transferencia)} />
          </View>

          <View style={{ gap: 10 }}>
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
                  flexDirection: "row",
                  alignItems: "center",
                  padding: 14,
                  gap: 12,
                  borderRadius: 14,
                  backgroundColor: tema.superficie2,
                }}
              >
                <View style={{ flex: 1, gap: 2 }}>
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
                <View style={{ alignItems: "flex-end", gap: 2 }}>
                  <Text style={{ color: tema.texto, fontSize: 14 }}>
                    {e.ventas} venta(s) · {money(e.total)}
                  </Text>
                  <Text style={{ color: "#3FB27F", fontSize: 12 }}>
                    Propinas {money(e.propinas)}
                  </Text>
                </View>
              </View>
            ))}
          </View>
        </>
      )}
    </View>
  );
}
