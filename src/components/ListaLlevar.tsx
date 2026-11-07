import { tema } from "@/theme/tema";
import { Pressable, ScrollView, Text, View } from "react-native";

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

      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={{ gap: 10, paddingRight: 16 }}
      >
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
                width: 150,
                padding: 12,
                gap: 6,
                borderRadius: 14,
                borderWidth: 1,
                borderColor: tema.borde,
                borderTopWidth: 4,
                borderTopColor: color,
                backgroundColor: tema.superficie,
                opacity: pressed ? 0.85 : 1,
              })}
            >
              <Text
                numberOfLines={1}
                style={{ color: tema.texto, fontSize: 14, fontWeight: "600" }}
              >
                #{c.folio}
              </Text>
              <Text
                numberOfLines={1}
                style={{ color: tema.textoSec, fontSize: 13 }}
              >
                {c.nombre ?? "Sin nombre"}
              </Text>
              <Text
                style={{ color: tema.texto, fontSize: 15, fontWeight: "700" }}
              >
                {money(c.total)}
              </Text>
              <Text style={{ color, fontSize: 11 }}>{min} min</Text>
            </Pressable>
          );
        })}
      </ScrollView>
    </View>
  );
}
