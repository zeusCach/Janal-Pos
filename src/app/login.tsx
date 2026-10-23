import { supabase } from "@/lib/supabase";
import { tema } from "@/theme/tema";
import { useState } from "react";
import {
  ActivityIndicator,
  Pressable,
  Text,
  TextInput,
  View,
} from "react-native";

const campo = {
  borderWidth: 1,
  borderColor: tema.borde,
  borderRadius: 8,
  padding: 12,
  fontSize: 16,
  color: tema.texto,
  backgroundColor: tema.superficie,
};

export default function Login() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [enviando, setEnviando] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function entrar() {
    setError(null);
    setEnviando(true);
    const { error } = await supabase.auth.signInWithPassword({
      email,
      password,
    });
    setEnviando(false);
    if (error) setError(error.message);
  }

  return (
    <View
      style={{
        flex: 1,
        justifyContent: "center",
        padding: 24,
        gap: 12,
        maxWidth: 380,
        width: "100%",
        alignSelf: "center",
        backgroundColor: tema.fondo,
      }}
    >
      <Text
        style={{
          fontSize: 24,
          fontWeight: "500",
          color: tema.texto,
          marginBottom: 8,
        }}
      >
        Janal POS
      </Text>

      <TextInput
        placeholder="correo@ejemplo.com"
        placeholderTextColor={tema.textoMuted}
        autoCapitalize="none"
        keyboardType="email-address"
        value={email}
        onChangeText={setEmail}
        style={campo}
      />
      <TextInput
        placeholder="Contraseña"
        placeholderTextColor={tema.textoMuted}
        secureTextEntry
        value={password}
        onChangeText={setPassword}
        style={campo}
      />

      {error && (
        <Text style={{ color: tema.peligro, fontSize: 13 }}>{error}</Text>
      )}

      <Pressable
        onPress={entrar}
        disabled={enviando}
        style={{
          backgroundColor: tema.acento,
          borderRadius: 8,
          padding: 14,
          alignItems: "center",
        }}
      >
        {enviando ? (
          <ActivityIndicator color="#fff" />
        ) : (
          <Text style={{ color: "#fff", fontSize: 15 }}>Entrar</Text>
        )}
      </Pressable>
    </View>
  );
}
