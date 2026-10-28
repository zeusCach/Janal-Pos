import { useSesion } from "@/features/auth/useSesion";
import { useEmpleado } from "@/features/empleados/sesion";
import { tema } from "@/theme/tema";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { Stack, useRouter, useSegments } from "expo-router";
import { useEffect } from "react";
import { ActivityIndicator, View } from "react-native";

const queryClient = new QueryClient();

export default function RootLayout() {
  const { session, cargando } = useSesion();
  const empleado = useEmpleado((s) => s.empleado);
  const segments = useSegments();
  const router = useRouter();

  useEffect(() => {
    if (cargando) return;
    const grupo = segments[0];
    const enLogin = grupo === "login";
    const enAcceso = grupo === "acceso";

    if (!session) {
      if (!enLogin) router.replace("/login");
      return;
    }
    if (!empleado) {
      if (!enAcceso) router.replace("/acceso");
      return;
    }
    if (enLogin || enAcceso) router.replace("/");
  }, [session, empleado, cargando, segments]);

  if (cargando) {
    return (
      <View
        style={{
          flex: 1,
          justifyContent: "center",
          backgroundColor: tema.fondo,
        }}
      >
        <ActivityIndicator color={tema.texto} />
      </View>
    );
  }

  return (
    <QueryClientProvider client={queryClient}>
      <Stack
        screenOptions={{
          headerShown: false,
          contentStyle: { backgroundColor: tema.fondo },
        }}
      />
    </QueryClientProvider>
  );
}
