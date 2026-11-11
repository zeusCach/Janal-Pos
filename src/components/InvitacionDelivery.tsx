import { useState } from "react";
import { Pressable, StyleSheet, Text, TextInput, View } from "react-native";

import { supabase } from "@/lib/supabase";
import { tema } from "@/theme/tema";

type Props = {
  negocioId: string;
  dueno: { id: string; pin: string };
};

export function InvitacionDelivery({ negocioId, dueno }: Props) {
  const [correo, setCorreo] = useState("");
  const [codigo, setCodigo] = useState("");
  const [error, setError] = useState("");
  const [ocupado, setOcupado] = useState(false);
  const deshabilitado = ocupado || !correo.includes("@");

  async function generar() {
    setCodigo("");
    setError("");
    setOcupado(true);
    try {
      const { data, error: fallo } = await supabase.rpc("delivery_emitir_pin", {
        p_negocio: negocioId,
        p_empleado: dueno.id,
        p_pin_dueno: dueno.pin,
        p_correo: correo.trim(),
      });
      if (fallo) {
        throw new Error(fallo.code === "PGRST202"
          ? "El PIN de Delivery aún no está habilitado. Aplica la migración 028 en el Supabase del POS."
          : fallo.message);
      }
      if (typeof data !== "string") throw new Error("No se recibió el código.");
      setCodigo(data);
    } catch (causa) {
      setError(causa instanceof Error ? causa.message : "No se pudo generar el PIN.");
    } finally {
      setOcupado(false);
    }
  }

  return (
    <View style={s.panel}>
      <Text accessibilityRole="header" style={s.titulo}>Invitar a Janal Delivery</Text>
      <Text style={s.texto}>Usa el correo con el que el repartidor inicia sesión en Delivery.</Text>
      <TextInput
        accessibilityLabel="Correo del repartidor"
        placeholder="Correo del repartidor"
        placeholderTextColor={tema.textoSec}
        autoCapitalize="none"
        autoComplete="email"
        autoCorrect={false}
        keyboardType="email-address"
        editable={!ocupado}
        value={correo}
        onChangeText={(valor) => {
          setCorreo(valor);
          setCodigo("");
          setError("");
        }}
        style={s.campo}
      />
      <Pressable accessibilityRole="button" disabled={deshabilitado}
        accessibilityState={{ busy: ocupado }} onPress={() => void generar()}
        style={[s.boton, deshabilitado && s.deshabilitado]}>
        <Text style={s.botonTexto}>{ocupado ? "Generando…" : "Generar PIN de Delivery"}</Text>
      </Pressable>
      {error ? <Text accessibilityRole="alert" style={s.error}>{error}</Text> : null}
      {codigo ? <View accessibilityLiveRegion="polite" style={s.resultado}>
        <Text style={s.texto}>Comparte este PIN con {correo.trim()}. Vence en 30 minutos.</Text>
        <Text selectable style={s.codigo}>{codigo}</Text>
      </View> : null}
    </View>
  );
}

const s = StyleSheet.create({
  panel: { backgroundColor: tema.superficie, borderWidth: 1, borderColor: tema.borde,
    borderRadius: 16, padding: 16, gap: 10 },
  titulo: { color: tema.texto, fontSize: 18, fontWeight: "700" },
  texto: { color: tema.textoSec, fontSize: 14, lineHeight: 20 },
  campo: { color: tema.texto, backgroundColor: tema.fondo, borderWidth: 1, borderColor: tema.borde,
    borderRadius: 10, paddingHorizontal: 12, minHeight: 48 },
  boton: { backgroundColor: tema.acento, borderRadius: 10, minHeight: 48, padding: 12,
    justifyContent: "center", alignSelf: "flex-start" },
  botonTexto: { color: "#101820", fontWeight: "700" },
  deshabilitado: { opacity: 0.55 },
  error: { color: tema.peligro },
  resultado: { backgroundColor: tema.fondo, padding: 12, borderRadius: 10, gap: 4 },
  codigo: { color: tema.texto, fontSize: 26, fontWeight: "800", letterSpacing: 3, fontVariant: ["tabular-nums"] },
});
