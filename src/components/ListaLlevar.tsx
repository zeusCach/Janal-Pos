import { tema } from "@/theme/tema";
import { Pressable, Text, View } from "react-native";

export type LlevarAbierto = {
  id: string;
  folio: number;
  nombre: string | null;
  total: number;
  creadaAt: string;
  pedidoClave: string;
};

type Props = {
  cuentas: LlevarAbierto[];
  ahora: number;
  onElegir: (c: LlevarAbierto) => void;
};

const money = (n: number) => `$${Number(n).toFixed(2)}`;

// Verde hasta 15 min, amarillo de 15 a 30, rojo a partir de 30
function colorTiempo(min: number) {
  if (min < 15) return "#3FB27F";
  if (min < 30) return "#E0A030";
  return tema.peligro;
}

export function ListaLlevar({ cuentas, ahora, onElegir }: Props) {
  if (cuentas.length === 0) {
    return (
      <Text style={{ color: tema.textoMuted, fontSize: 13 }}>
        No hay pedidos para llevar abiertos
      </Text>
    );
  }

  return (
    <View style={{ gap: 10 }}>
      <Text style={{ color: tema.textoSec, fontSize: 12, letterSpacing: 0.6 }}>
        PARA LLEVAR ABIERTOS ({cuentas.length})
      </Text>

      {cuentas.map((c) => {
        const min = Math.max(
          0,
          Math.floor((ahora - new Date(c.creadaAt).getTime()) / 60000),
        );
        const color = colorTiempo(min);

        return (
          <Pressable
            key={c.id}
            onPress={() => onElegir(c)}
            style={({ pressed }) => ({
              flexDirection: "row",
              alignItems: "center",
              gap: 12,
              padding: 14,
              borderRadius: 14,
              borderWidth: 1,
              borderColor: tema.borde,
              borderLeftWidth: 5,
              borderLeftColor: color,
              backgroundColor: tema.superficie,
              opacity: pressed ? 0.85 : 1,
            })}
          >
            <View style={{ flex: 1, gap: 2 }}>
              <Text
                style={{ color: tema.texto, fontSize: 15, fontWeight: "600" }}
              >
                #{c.folio} · {c.nombre ?? "Sin nombre"}
              </Text>
              <Text style={{ color, fontSize: 12 }}>{min} min esperando</Text>
            </View>
            <Text
              style={{ color: tema.texto, fontSize: 15, fontWeight: "600" }}
            >
              {money(c.total)}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}
