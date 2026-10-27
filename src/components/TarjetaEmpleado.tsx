import type { Rol } from "@/features/empleados/sesion";
import { IconUserCircle } from "@tabler/icons-react-native";
import { Text, View } from "react-native";

const ROL_TEXTO: Record<Rol, string> = {
  dueno: "Dueño",
  servicio: "Servicio",
  cocinero: "Cocina",
};

type Props = {
  nombre: string;
  rol: Rol;
  enTurno: boolean;
};

export function TarjetaEmpleado({ nombre, rol, enTurno }: Props) {
  const texto = "#FFFFFF";

  return (
    <View
      style={{
        width: 360,
        padding: 24,
        gap: 18,
        borderRadius: 24,
        backgroundColor: enTurno ? "#1F9D55" : "#3A424C",
      }}
    >
      <View style={{ flexDirection: "row", alignItems: "center", gap: 16 }}>
        <View
          style={{
            width: 64,
            height: 64,
            borderRadius: 32,
            alignItems: "center",
            justifyContent: "center",
            backgroundColor: "rgba(255,255,255,0.18)",
          }}
        >
          <IconUserCircle size={42} color={texto} strokeWidth={1.5} />
        </View>

        <View style={{ flex: 1, gap: 4 }}>
          <Text
            numberOfLines={1}
            style={{ color: texto, fontSize: 22, fontWeight: "600" }}
          >
            {nombre}
          </Text>
          <Text style={{ color: texto, opacity: 0.8, fontSize: 14 }}>
            {ROL_TEXTO[rol]}
          </Text>
        </View>
      </View>

      <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
        <View
          style={{
            width: 8,
            height: 8,
            borderRadius: 4,
            backgroundColor: enTurno ? "#A6F0C6" : "#B0B7C0",
          }}
        />
        <Text style={{ color: texto, opacity: 0.9, fontSize: 13 }}>
          {enTurno ? "En turno" : "Sin turno"}
        </Text>
      </View>
    </View>
  );
}
