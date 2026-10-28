import type { Rol } from "@/features/empleados/sesion";
import { tema } from "@/theme/tema";
import { Pressable, Text, View } from "react-native";
import Animated, { FadeIn } from "react-native-reanimated";

const ROL_TEXTO: Record<Rol, string> = {
  dueno: "Dueño",
  servicio: "Servicio",
  cocinero: "Cocina",
};

const ROL_COLOR: Record<Rol, string> = {
  dueno: "#4A8FD9",
  servicio: "#E0A030",
  cocinero: "#D85A30",
};

function iniciales(nombre: string) {
  return nombre
    .split(" ")
    .filter(Boolean)
    .map((p) => p[0])
    .slice(0, 2)
    .join("")
    .toUpperCase();
}

type Props = {
  nombre: string;
  rol: Rol;
  enTurno: boolean;
  seleccionado?: boolean;
  cerrar?: boolean;
  onPress?: () => void;
};

export function TarjetaEmpleado({
  nombre,
  rol,
  enTurno,
  seleccionado,
  cerrar,
  onPress,
}: Props) {
  const color = ROL_COLOR[rol];

  const borde = cerrar
    ? tema.peligro
    : seleccionado
      ? tema.acento
      : enTurno
        ? "#1F9D55"
        : tema.borde;

  const fondo = cerrar
    ? "#3A2A2C"
    : seleccionado
      ? tema.superficie2
      : tema.superficie;

  const estado = cerrar ? "Cerrar turno" : enTurno ? "En turno" : "Sin turno";
  const colorEstado = cerrar
    ? tema.peligro
    : enTurno
      ? "#3FB27F"
      : tema.textoMuted;

  return (
    <Pressable
      onPress={onPress}
      disabled={!onPress}
      style={({ pressed }) => ({
        transform: [{ scale: pressed ? 0.98 : 1 }],
      })}
    >
      <Animated.View
        entering={FadeIn.duration(180)}
        style={{
          flexDirection: "row",
          alignItems: "center",
          gap: 14,
          padding: 14,
          borderRadius: 16,
          borderWidth: cerrar ? 2 : 1,
          borderColor: borde,
          backgroundColor: fondo,
        }}
      >
        <View
          style={{
            width: 44,
            height: 44,
            borderRadius: 22,
            alignItems: "center",
            justifyContent: "center",
            backgroundColor: `${color}33`,
          }}
        >
          <Text style={{ color, fontSize: 15, fontWeight: "600" }}>
            {iniciales(nombre)}
          </Text>
        </View>

        <View style={{ flex: 1, gap: 2 }}>
          <Text
            numberOfLines={1}
            style={{ color: tema.texto, fontSize: 17, fontWeight: "500" }}
          >
            {nombre}
          </Text>
          <Text style={{ color: tema.textoSec, fontSize: 13 }}>
            {ROL_TEXTO[rol]}
          </Text>
        </View>

        <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
          <View
            style={{
              width: 7,
              height: 7,
              borderRadius: 4,
              backgroundColor: colorEstado,
            }}
          />
          <Text style={{ color: colorEstado, fontSize: 12 }}>{estado}</Text>
        </View>
      </Animated.View>
    </Pressable>
  );
}
