import { tema } from "@/theme/tema";
import { useState } from "react";
import { Pressable, Text, TextInput, View } from "react-native";

export type DatosDomicilioForm = {
  nombreCliente: string;
  telefono: string;
  direccion: string;
  referencia: string;
  costoEnvio: number;
};

type Props = {
  costoSugerido?: number;
  onConfirmar: (d: DatosDomicilioForm) => void;
  onCancelar: () => void;
};

const campo = {
  borderRadius: 10,
  padding: 12,
  fontSize: 15,
  color: tema.texto,
  backgroundColor: tema.fondo,
  borderWidth: 1,
  borderColor: tema.borde,
} as const;

export function FormularioDomicilio({
  costoSugerido = 25,
  onConfirmar,
  onCancelar,
}: Props) {
  const [nombre, setNombre] = useState("");
  const [telefono, setTelefono] = useState("");
  const [direccion, setDireccion] = useState("");
  const [referencia, setReferencia] = useState("");
  const [costo, setCosto] = useState(String(costoSugerido));
  const [error, setError] = useState<string | null>(null);

  function confirmar() {
    const tel = telefono.replace(/\D/g, "");
    const envio = Number(costo);
    if (!nombre.trim()) return setError("Escribe el nombre");
    if (tel.length !== 10) return setError("El teléfono debe tener 10 dígitos");
    if (!direccion.trim()) return setError("Escribe la dirección");
    if (!Number.isFinite(envio) || envio < 0)
      return setError("El costo de envío no es válido");
    setError(null);
    onConfirmar({
      nombreCliente: nombre.trim(),
      telefono: tel,
      direccion: direccion.trim(),
      referencia: referencia.trim(),
      costoEnvio: envio,
    });
  }

  return (
    <View
      style={{
        gap: 12,
        padding: 16,
        borderRadius: 16,
        backgroundColor: tema.superficie,
        borderWidth: 1,
        borderColor: tema.borde,
      }}
    >
      <Text style={{ color: tema.texto, fontSize: 16, fontWeight: "600" }}>
        Pedido a domicilio
      </Text>

      <TextInput
        placeholder="Nombre"
        placeholderTextColor={tema.textoMuted}
        value={nombre}
        onChangeText={setNombre}
        style={campo}
      />
      <TextInput
        placeholder="Teléfono (10 dígitos)"
        placeholderTextColor={tema.textoMuted}
        keyboardType="phone-pad"
        value={telefono}
        onChangeText={setTelefono}
        style={campo}
      />
      <TextInput
        placeholder="Dirección"
        placeholderTextColor={tema.textoMuted}
        value={direccion}
        onChangeText={setDireccion}
        multiline
        style={campo}
      />
      <TextInput
        placeholder="Referencia (opcional)"
        placeholderTextColor={tema.textoMuted}
        value={referencia}
        onChangeText={setReferencia}
        style={campo}
      />
      <View style={{ gap: 6 }}>
        <Text style={{ color: tema.textoSec, fontSize: 13 }}>
          Costo de envío
        </Text>
        <TextInput
          keyboardType="decimal-pad"
          value={costo}
          onChangeText={setCosto}
          style={campo}
        />
      </View>

      {error && (
        <Text style={{ color: tema.peligro, fontSize: 13 }}>{error}</Text>
      )}

      <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
        <Pressable
          onPress={onCancelar}
          style={{
            flex: 1,
            minWidth: 112,
            alignItems: "center",
            padding: 12,
            borderRadius: 10,
            borderWidth: 1,
            borderColor: tema.borde,
          }}
        >
          <Text style={{ color: tema.textoSec }}>Cancelar</Text>
        </Pressable>
        <Pressable
          onPress={confirmar}
          style={{
            flex: 1,
            minWidth: 112,
            alignItems: "center",
            padding: 12,
            borderRadius: 10,
            backgroundColor: tema.acento,
          }}
        >
          <Text style={{ color: "#fff", fontWeight: "500" }}>Confirmar</Text>
        </Pressable>
      </View>
    </View>
  );
}
