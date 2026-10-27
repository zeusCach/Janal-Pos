import { tema } from "@/theme/tema";
import { IconBackspace } from "@tabler/icons-react-native";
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
    <View style={{ gap: 20, alignItems: "center" }}>
      <View style={{ flexDirection: "row", gap: 14 }}>
        {[0, 1, 2, 3].map((i) => (
          <View
            key={i}
            style={{
              width: 14,
              height: 14,
              borderRadius: 7,
              backgroundColor: i < pin.length ? tema.acento : tema.borde,
            }}
          />
        ))}
      </View>

      {error && (
        <Text style={{ color: tema.peligro, fontSize: 14 }}>{error}</Text>
      )}

      <View
        style={{ flexDirection: "row", flexWrap: "wrap", width: 264, gap: 10 }}
      >
        {TECLAS.map((t, i) => {
          if (!t) return <View key={i} style={{ width: 80, height: 64 }} />;
          return (
            <Pressable
              key={i}
              onPress={() => presionar(t)}
              style={{
                width: 80,
                height: 64,
                borderRadius: 10,
                borderWidth: 1,
                borderColor: tema.borde,
                backgroundColor: tema.superficie,
                alignItems: "center",
                justifyContent: "center",
              }}
            >
              {t === "del" ? (
                <IconBackspace size={22} color={tema.texto} />
              ) : (
                <Text
                  style={{ color: tema.texto, fontSize: 24, fontWeight: "500" }}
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
