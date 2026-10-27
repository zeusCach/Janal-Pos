import { PinPad } from "@/components/PinPad";
import { fetchNegocioId } from "@/features/catalogo/api";
import {
    fetchEmpleados,
    verificarPin,
    type EmpleadoPublico,
} from "@/features/empleados/api";
import { useEmpleado } from "@/features/empleados/sesion";
import { supabase } from "@/lib/supabase";
import { tema } from "@/theme/tema";
import { IconArrowLeft, IconLogout } from "@tabler/icons-react-native";
import { useQuery } from "@tanstack/react-query";
import { useRouter } from "expo-router";
import { useState } from "react";
import {
    ActivityIndicator,
    Pressable,
    ScrollView,
    Text,
    View,
} from "react-native";

const ROL_TEXTO = { dueno: "Dueño", servicio: "Servicio", cocinero: "Cocina" };
const ROL_COLOR = {
  dueno: "#4A8FD9",
  servicio: "#E0A030",
  cocinero: "#D85A30",
};

export default function Acceso() {
  const router = useRouter();
  const entrar = useEmpleado((s) => s.entrar);
  const [elegido, setElegido] = useState<EmpleadoPublico | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [verificando, setVerificando] = useState(false);

  const negocio = useQuery({ queryKey: ["negocio"], queryFn: fetchNegocioId });
  const negocioId = negocio.data ?? null;

  const lista = useQuery({
    queryKey: ["empleados", negocioId],
    queryFn: () => fetchEmpleados(negocioId!),
    enabled: !!negocioId,
  });

  async function validar(pin: string) {
    if (!elegido || !negocioId) return;
    setVerificando(true);
    setError(null);
    try {
      const r = await verificarPin(negocioId, elegido.id, pin);
      if (!r.ok) return setError(r.error ?? "PIN incorrecto");
      entrar({ id: elegido.id, nombre: elegido.nombre, rol: elegido.rol, pin });
      router.replace("/");
    } catch {
      setError("No se pudo verificar. Revisa la conexión.");
    } finally {
      setVerificando(false);
    }
  }

  return (
    <View style={{ flex: 1, backgroundColor: tema.fondo, padding: 24 }}>
      {!elegido ? (
        <>
          <Text
            style={{
              color: tema.texto,
              fontSize: 22,
              fontWeight: "500",
              marginBottom: 16,
            }}
          >
            ¿Quién está en caja?
          </Text>
          {lista.isLoading && <ActivityIndicator color={tema.texto} />}
          <ScrollView
            contentContainerStyle={{
              flexDirection: "row",
              flexWrap: "wrap",
              gap: 12,
            }}
          >
            {(lista.data ?? []).map((e) => {
              const color = ROL_COLOR[e.rol];
              return (
                <Pressable
                  key={e.id}
                  onPress={() => {
                    setError(null);
                    setElegido(e);
                  }}
                  style={{
                    width: 180,
                    padding: 16,
                    gap: 8,
                    borderRadius: 12,
                    borderWidth: 1,
                    borderColor: tema.borde,
                    borderLeftWidth: 4,
                    borderLeftColor: color,
                    backgroundColor: tema.superficie,
                  }}
                >
                  <Text
                    style={{
                      color: tema.texto,
                      fontSize: 16,
                      fontWeight: "500",
                    }}
                  >
                    {e.nombre}
                  </Text>
                  <Text style={{ color, fontSize: 13 }}>
                    {ROL_TEXTO[e.rol]}
                  </Text>
                </Pressable>
              );
            })}
          </ScrollView>

          <Pressable
            onPress={() => supabase.auth.signOut()}
            style={{
              marginTop: "auto",
              flexDirection: "row",
              alignItems: "center",
              justifyContent: "center",
              gap: 8,
              padding: 12,
            }}
          >
            <IconLogout size={16} color={tema.textoSec} />
            <Text style={{ color: tema.textoSec, fontSize: 14 }}>
              Cerrar sesión del dispositivo
            </Text>
          </Pressable>
        </>
      ) : (
        <View
          style={{
            flex: 1,
            alignItems: "center",
            gap: 24,
            justifyContent: "center",
          }}
        >
          <Pressable
            onPress={() => {
              setElegido(null);
              setError(null);
            }}
            style={{
              position: "absolute",
              left: 0,
              top: 0,
              flexDirection: "row",
              gap: 6,
              padding: 8,
            }}
          >
            <IconArrowLeft size={18} color={tema.textoSec} />
            <Text style={{ color: tema.textoSec }}>Volver</Text>
          </Pressable>

          <Text style={{ color: tema.texto, fontSize: 20, fontWeight: "500" }}>
            PIN de {elegido.nombre}
          </Text>

          {verificando ? (
            <ActivityIndicator color={tema.texto} />
          ) : (
            <PinPad onCompletar={validar} error={error} />
          )}
        </View>
      )}
    </View>
  );
}
