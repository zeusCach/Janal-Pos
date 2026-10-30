import { tema } from "@/theme/tema";
import { Image, Text, View } from "react-native";

type Props = {
  url: string | null | undefined;
  nombre: string;
  tamano?: number;
};

// Logo del negocio; si no hay, muestra las iniciales
export function LogoNegocio({ url, nombre, tamano = 96 }: Props) {
  if (url) {
    return (
      <Image
        source={{ uri: url }}
        accessibilityLabel={`Logo de ${nombre}`}
        style={{ width: tamano, height: tamano, borderRadius: tamano * 0.22 }}
        resizeMode="contain"
      />
    );
  }

  const iniciales = nombre
    .split(" ")
    .filter(Boolean)
    .map((p) => p[0])
    .slice(0, 2)
    .join("")
    .toUpperCase();

  return (
    <View
      style={{
        width: tamano,
        height: tamano,
        borderRadius: tamano * 0.22,
        alignItems: "center",
        justifyContent: "center",
        backgroundColor: tema.superficie2,
        borderWidth: 1,
        borderColor: tema.borde,
      }}
    >
      <Text
        style={{
          color: tema.textoSec,
          fontSize: tamano * 0.3,
          fontWeight: "700",
        }}
      >
        {iniciales || "·"}
      </Text>
    </View>
  );
}
