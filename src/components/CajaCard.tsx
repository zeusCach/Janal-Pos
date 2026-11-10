import type { CajaResumen } from "@/features/empleados/api";
import { Text, View } from "react-native";

const money = (n?: number) => `$${Number(n ?? 0).toFixed(2)}`;

export function CajaCard({ caja }: { caja?: CajaResumen }) {
  const abierta = !!caja?.abierta;
  const hora = caja?.abierta_at
    ? new Date(caja.abierta_at).toLocaleTimeString("es-MX", {
        hour: "numeric",
        minute: "2-digit",
      })
    : "";

  return (
    <View
      style={{
        width: 360,
        maxWidth: "100%",
        padding: 20,
        gap: 10,
        borderRadius: 20,
        backgroundColor: abierta ? "#1F9D55" : "#3A424C",
      }}
    >
      <View
        style={{
          flexDirection: "row",
          justifyContent: "space-between",
          alignItems: "center",
        }}
      >
        <Text style={{ color: "#fff", fontSize: 14, opacity: 0.9 }}>Caja</Text>
        <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
          <View
            style={{
              width: 8,
              height: 8,
              borderRadius: 4,
              backgroundColor: abierta ? "#A6F0C6" : "#B0B7C0",
            }}
          />
          <Text style={{ color: "#fff", fontSize: 13, opacity: 0.9 }}>
            {abierta ? "Abierta" : "Cerrada"}
          </Text>
        </View>
      </View>

      {abierta ? (
        <>
          <Text style={{ color: "#fff", fontSize: 34, fontWeight: "600" }}>
            {money(caja?.en_caja)}
          </Text>
          <Text style={{ color: "#fff", fontSize: 12, opacity: 0.75 }}>
            Abrió {caja?.abierta_por ?? "—"} a las {hora}
          </Text>
        </>
      ) : (
        <Text style={{ color: "#fff", fontSize: 15 }}>
          El dueño abre la caja con el fondo inicial.
        </Text>
      )}
    </View>
  );
}
