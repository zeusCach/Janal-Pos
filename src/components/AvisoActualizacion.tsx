import { IconX } from "@/theme/iconos";
import { tema } from "@/theme/tema";
import { Pressable, Text, View } from "react-native";

type Props = {
  nota: string | null;
  onActualizar?: () => void;
  onCerrar: () => void;
};

// Aviso centrado con velo de fondo: se puede actualizar ahora o cerrarlo
export function AvisoActualizacion({ nota, onActualizar, onCerrar }: Props) {
  return (
    <View
      style={{
        ...({ position: "absolute" } as const),
        top: 0,
        left: 0,
        right: 0,
        bottom: 0,
        zIndex: 999,
        alignItems: "center",
        justifyContent: "center",
        padding: 24,
        backgroundColor: "rgba(0,0,0,0.55)",
      }}
    >
      <View
        style={{
          width: "100%",
          maxWidth: 380,
          padding: 24,
          gap: 18,
          borderRadius: 24,
          borderWidth: 1,
          borderColor: tema.borde,
          backgroundColor: tema.superficie,
        }}
      >
        <View
          style={{ flexDirection: "row", alignItems: "flex-start", gap: 12 }}
        >
          <View style={{ flex: 1, gap: 6 }}>
            <Text
              style={{ color: tema.texto, fontSize: 19, fontWeight: "700" }}
            >
              {onActualizar ? "Hay una actualización" : "Novedades de Janal POS"}
            </Text>
            <Text
              style={{ color: tema.textoSec, fontSize: 14, lineHeight: 20 }}
            >
              {nota ?? "La nueva versión está lista para instalarse."}
            </Text>
          </View>

          <Pressable onPress={onCerrar} hitSlop={12} style={{ padding: 4 }}>
            <IconX size={20} color={tema.textoSec} />
          </Pressable>
        </View>

        <View style={{ flexDirection: "row", gap: 10 }}>
          <Pressable
            onPress={onCerrar}
            style={({ pressed }) => ({
              flex: 1,
              alignItems: "center",
              paddingVertical: 14,
              borderRadius: 14,
              borderWidth: 1,
              borderColor: tema.borde,
              opacity: pressed ? 0.7 : 1,
            })}
          >
            <Text
              style={{ color: tema.textoSec, fontSize: 15, fontWeight: "500" }}
            >
              {onActualizar ? "Después" : "Entendido"}
            </Text>
          </Pressable>

          {onActualizar && <Pressable
            onPress={onActualizar}
            style={({ pressed }) => ({
              flex: 1,
              alignItems: "center",
              paddingVertical: 14,
              borderRadius: 14,
              backgroundColor: tema.acento,
              opacity: pressed ? 0.9 : 1,
            })}
          >
            <Text style={{ color: "#fff", fontSize: 15, fontWeight: "600" }}>
              Actualizar
            </Text>
          </Pressable>}
        </View>
      </View>
    </View>
  );
}
