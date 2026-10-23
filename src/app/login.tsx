import { supabase } from "@/lib/supabase";
import { useState } from "react";
import {
  ActivityIndicator,
  Pressable,
  Text,
  TextInput,
  View,
} from "react-native";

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
      }}
    >
      <Text style={{ fontSize: 24, fontWeight: "500", marginBottom: 8 }}>
        Janal POS
      </Text>

      <TextInput
        placeholder="correo@ejemplo.com"
        autoCapitalize="none"
        keyboardType="email-address"
        value={email}
        onChangeText={setEmail}
        style={{
          borderWidth: 0.5,
          borderColor: "#B4B2A9",
          borderRadius: 8,
          padding: 12,
          fontSize: 16,
        }}
      />
      <TextInput
        placeholder="Contraseña"
        secureTextEntry
        value={password}
        onChangeText={setPassword}
        style={{
          borderWidth: 0.5,
          borderColor: "#B4B2A9",
          borderRadius: 8,
          padding: 12,
          fontSize: 16,
        }}
      />

      {error && <Text style={{ color: "#A32D2D", fontSize: 13 }}>{error}</Text>}

      <Pressable
        onPress={entrar}
        disabled={enviando}
        style={{
          backgroundColor: "#185FA5",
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
