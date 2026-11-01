import { tema } from "@/theme/tema";
import { IconX } from "@/theme/iconos";
import { Pressable, Text, View } from "react-native";

type Props = {
  onActualizar: () => void;
  onCerrar: () => void;
};

// Aviso flotante: se puede actualizar ahora o cerrarlo y seguir trabajando
export function AvisoActualizacion({ onActualizar, onCerrar }: Props) {
  return (
    <View
      style={{
        position: "absolute",
        left: 12,
        right: 12,
        top: 12,
        zIndex: 999,
        flexDirection: "row",
        alignItems: "center",
        gap: 12,
        padding: 14,
        borderRadius: 16,
        borderWidth: 1,
        borderColor: tema.acento,
        backgroundColor: tema.superficie2,
      }}
    >
      <View style={{ flex: 1, gap: 2 }}>
        <Text style={{ color: tema.texto, fontSize: 15, fontWeight: "600" }}>
          Hay una actualizaciÃ³n
        </Text>
        <Text style={{ color: tema.textoSec, fontSize: 13 }}>
          Ahora puedes reenviar mejor el ticket.
        </Text>
      </View>

      <Pressable
        onPress={onActualizar}
        style={({ pressed }) => ({
          paddingVertical: 10,
          paddingHorizontal: 14,
          borderRadius: 10,
          backgroundColor: tema.acento,
          opacity: pressed ? 0.9 : 1,
        })}
      >
        <Text style={{ color: "#fff", fontSize: 14, fontWeight: "600" }}>
          Actualizar
        </Text>
      </Pressable>

      <Pressable onPress={onCerrar} hitSlop={10} style={{ padding: 4 }}>
        <IconX size={18} color={tema.textoSec} />
      </Pressable>
    </View>
  );
}
