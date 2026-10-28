import { tema } from "@/theme/tema";
import type { ReactNode } from "react";
import { Pressable, ScrollView, Text, View } from "react-native";

type Atajo = { tecla: string; texto: string };

// Botón con su atajo a la vista: el mouse sigue funcionando
export function BotonAtajo({
  texto,
  atajo,
  onPress,
  color,
  disabled,
}: {
  texto: string;
  atajo: string;
  onPress: () => void;
  color?: string;
  disabled?: boolean;
}) {
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      style={({ pressed }) => ({
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "space-between",
        paddingVertical: 12,
        paddingHorizontal: 14,
        borderRadius: 10,
        backgroundColor: color ?? tema.superficie2,
        opacity: disabled ? 0.4 : pressed ? 0.85 : 1,
      })}
    >
      <Text style={{ color: "#fff", fontSize: 14, fontWeight: "500" }}>
        {texto}
      </Text>
      <View
        style={{
          paddingHorizontal: 6,
          paddingVertical: 2,
          borderRadius: 6,
          backgroundColor: "#00000040",
        }}
      >
        <Text style={{ color: "#fff", fontSize: 11, fontWeight: "600" }}>
          {atajo}
        </Text>
      </View>
    </Pressable>
  );
}

// Tres columnas: productos (ancho), mesas (medio), pedido (fijo)
export function VentaEscritorio({
  izquierda,
  centro,
  derecha,
}: {
  izquierda: ReactNode;
  centro: ReactNode;
  derecha: ReactNode;
}) {
  return (
    <View style={{ flex: 1, flexDirection: "row", gap: 12, padding: 12 }}>
      <View style={{ flex: 1, gap: 10, minWidth: 0 }}>{izquierda}</View>
      <View style={{ width: 200, gap: 8 }}>{centro}</View>
      <View style={{ width: 340 }}>{derecha}</View>
    </View>
  );
}

// Cuadrícula compacta de productos: 4 o 5 por fila según el ancho
export function CuadriculaProductos({ children }: { children: ReactNode }) {
  return (
    <ScrollView
      style={{ flex: 1 }}
      contentContainerStyle={{
        flexDirection: "row",
        flexWrap: "wrap",
        gap: 8,
        alignContent: "flex-start",
      }}
    >
      {children}
    </ScrollView>
  );
}
