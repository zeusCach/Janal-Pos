import { tema } from "@/theme/tema";
import { IconBackspace } from "@/theme/iconos";
import { useState } from "react";
import { Pressable, Text, View, useWindowDimensions } from "react-native";

type Props = {
  onCompletar: (pin: string) => void;
  error: string | null;
};

const FILAS = [["1", "2", "3"], ["4", "5", "6"], ["7", "8", "9"], ["", "0", "del"]];
const SEPARACION = 12;

export function PinPad({ onCompletar, error }: Props) {
  const [pin, setPin] = useState("");
  const { width } = useWindowDimensions();
  // Acceso deja 20 puntos por lado en teléfono y el teclado nunca supera 288.
  const tamano = Math.max(44, Math.min(88, Math.floor((width - 40 - SEPARACION * 2) / 3)));
  const tecla = { width: tamano, height: tamano, flexShrink: 0 } as const;

  function presionar(t: string) {
    if (t === "del") return setPin((p) => p.slice(0, -1));
    if (!t || pin.length >= 4) return;
    const nuevo = pin + t;
    if (nuevo.length === 4) {
      setPin("");
      onCompletar(nuevo);
    } else {
      setPin(nuevo);
    }
  }

  return (
    <View style={{ width: tamano * 3 + SEPARACION * 2, maxWidth: "100%", gap: 18, alignItems: "center" }}>
      <View style={{ flexDirection: "row", gap: 16 }}>
        {[0, 1, 2, 3].map((i) => (
          <View
            key={i}
            style={{
              width: 16,
              height: 16,
              borderRadius: 8,
              backgroundColor: i < pin.length ? tema.acento : tema.superficie2,
            }}
          />
        ))}
      </View>

      {error && (
        <Text style={{ color: tema.peligro, fontSize: 14 }}>{error}</Text>
      )}

      <View style={{ gap: SEPARACION }}>
        {FILAS.map((fila) => (
          <View key={fila[1]} style={{ flexDirection: "row", gap: SEPARACION }}>
            {fila.map((t) => t === "" ? <View key={t} style={tecla} /> : (
              <Pressable key={t} accessibilityRole="button" accessibilityLabel={t === "del" ? "Borrar dígito" : t}
                onPress={() => presionar(t)} style={({ pressed }) => ({
                  ...tecla,
                  borderRadius: tamano / 2,
                  backgroundColor: pressed ? tema.acentoSuave : tema.superficie2,
                  alignItems: "center",
                  justifyContent: "center",
                })}>
                {t === "del" ? <IconBackspace size={24} color={tema.textoSec} /> : (
                  <Text style={{ color: tema.texto, fontSize: 28, fontWeight: "600", textAlign: "center" }}>{t}</Text>
                )}
              </Pressable>
            ))}
          </View>
        ))}
      </View>
    </View>
  );
}
