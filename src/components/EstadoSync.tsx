import { tema } from "@/theme/tema";
import { useEffect, useState } from "react";
import { Text, View } from "react-native";

type Props = {
  ultimaActualizacion: number | undefined;
  etiqueta?: string;
};

// Muestra hace cuántos segundos llegó el último dato a esta pantalla
export function EstadoSync({
  ultimaActualizacion,
  etiqueta = "Actualizado",
}: Props) {
  const [ahora, setAhora] = useState(Date.now());

  useEffect(() => {
    const id = setInterval(() => setAhora(Date.now()), 1000);
    return () => clearInterval(id);
  }, []);

  if (!ultimaActualizacion) return null;

  const seg = Math.max(0, Math.floor((ahora - ultimaActualizacion) / 1000));
  const color = seg < 10 ? "#3FB27F" : seg < 30 ? "#E0A030" : tema.peligro;

  return (
    <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
      <View
        style={{ width: 6, height: 6, borderRadius: 3, backgroundColor: color }}
      />
      <Text style={{ color: tema.textoMuted, fontSize: 11 }}>
        {etiqueta} hace {seg}s
      </Text>
    </View>
  );
}
