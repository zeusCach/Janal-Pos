import { tema } from "@/theme/tema";
import { IconBackspace } from "@/theme/iconos";
import { useState } from "react";
import { Pressable, Text, View } from "react-native";

type Props = {
  onCompletar: (pin: string) => void;
  error: string | null;
};

const TECLAS = ["1", "2", "3", "4", "5", "6", "7", "8", "9", "", "0", "del"];

export function PinPad({ onCompletar, error }: Props) {
  const [pin, setPin] = useState("");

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
    <View style={{ width: "100%", maxWidth: 292, gap: 24, alignItems: "center" }}>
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

      <View
        style={{ flexDirection: "row", flexWrap: "wrap", width: "100%", justifyContent: "space-between", rowGap: 14 }}
      >
        {TECLAS.map((t, i) => {
          if (!t) return <View key={i} style={{ width: "30%", aspectRatio: 1 }} />;
          return (
            <Pressable
              key={i}
              onPress={() => presionar(t)}
              style={{
                width: "30%",
                aspectRatio: 1,
                borderRadius: 44,
                backgroundColor: tema.superficie2,
                alignItems: "center",
                justifyContent: "center",
              }}
            >
              {t === "del" ? (
                <IconBackspace size={24} color={tema.textoSec} />
              ) : (
                <Text
                  style={{ color: tema.texto, fontSize: 26, fontWeight: "500" }}
                >
                  {t}
                </Text>
              )}
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}
