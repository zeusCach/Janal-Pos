import { useEmpleado } from "@/features/empleados/sesion";
import { useEsMovil } from "@/hooks/useAnchoPantalla";
import {
  IconBrandWhatsapp,
  IconClock,
  IconLogout,
  IconReceipt2,
  IconShoppingBag,
  IconToolsKitchen2,
} from "@/theme/iconos";
import { tema } from "@/theme/tema";
import { useRouter } from "expo-router";
import { Pressable, ScrollView, Text, View } from "react-native";

type Destino = "venta" | "cocina" | "cuentas" | "caja" | "whatsapp";

const ITEMS: {
  id: Destino;
  texto: string;
  ruta: string;
  icono: typeof IconClock;
  soloNoCocina?: boolean;
}[] = [
  { id: "venta", texto: "Venta", ruta: "/", icono: IconShoppingBag },
  { id: "cocina", texto: "Cocina", ruta: "/cocina", icono: IconToolsKitchen2 },
  { id: "cuentas", texto: "Cuentas", ruta: "/cuentas", icono: IconReceipt2 },
  { id: "whatsapp", texto: "WhatsApp", ruta: "/whatsapp", icono: IconBrandWhatsapp, soloNoCocina: true },
  {
    id: "caja",
    texto: "Caja",
    ruta: "/caja",
    icono: IconClock,
    soloNoCocina: true,
  },
];

export function RielNavegacion({
  activa,
  horizontal = false,
}: {
  activa: Destino;
  horizontal?: boolean;
}) {
  const router = useRouter();
  const salir = useEmpleado((s) => s.salir);
  const rol = useEmpleado((s) => s.empleado?.rol);
  const esMovil = useEsMovil();
  const items = ITEMS.filter(
    (i) => !(i.soloNoCocina && rol === "cocinero") && !(esMovil && i.id === "whatsapp"),
  );

  const boton = (i: (typeof ITEMS)[number]) => {
    const Icono = i.icono;
    const on = activa === i.id;
    return (
      <Pressable
        key={i.id}
        accessibilityRole="button"
        accessibilityState={{ selected: on }}
        onPress={() => router.navigate(i.ruta as never)}
        style={{
          minWidth: horizontal ? 70 : 64,
          flexShrink: 0,
          paddingVertical: 8,
          paddingHorizontal: 6,
          alignItems: "center",
          gap: 4,
          borderRadius: 12,
          backgroundColor: on ? tema.superficie2 : "transparent",
        }}
      >
        <Icono size={20} color={on ? tema.acento : tema.textoSec} />
        <Text style={{ color: on ? tema.texto : tema.textoSec, fontSize: 11 }}>
          {i.texto}
        </Text>
      </Pressable>
    );
  };

  const salirBtn = (
    <Pressable
      accessibilityRole="button"
      onPress={() => {
        salir();
        router.replace("/acceso");
      }}
      style={{
        minWidth: 64,
        flexShrink: 0,
        paddingVertical: 8,
        paddingHorizontal: 6,
        alignItems: "center",
        gap: 4,
        borderRadius: 12,
      }}
    >
      <IconLogout size={20} color={tema.peligro} />
      <Text style={{ color: tema.peligro, fontSize: 11 }}>Salir</Text>
    </Pressable>
  );

  if (horizontal) {
    return (
      <View
        style={{
          flexDirection: "row",
          alignItems: "center",
          justifyContent: "space-between",
          paddingHorizontal: 12,
          paddingVertical: 6,
          borderBottomWidth: 1,
          borderColor: tema.borde,
          backgroundColor: tema.superficie,
        }}
      >
        <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ flex: 1, minWidth: 0 }}
          contentContainerStyle={{ gap: 4, alignItems: "center" }}>
          {items.map(boton)}
        </ScrollView>
        {salirBtn}
      </View>
    );
  }

  return (
    <View
      style={{
        width: 84,
        paddingVertical: 16,
        alignItems: "center",
        gap: 8,
        borderRightWidth: 1,
        borderColor: tema.borde,
        backgroundColor: tema.superficie,
      }}
    >
      {items.map(boton)}
      <View style={{ flex: 1 }} />
      {salirBtn}
    </View>
  );
}
