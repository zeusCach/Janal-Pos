import { AvisoActualizacion } from "@/components/AvisoActualizacion";
import { useSesion } from "@/features/auth/useSesion";
import { useEmpleado } from "@/features/empleados/sesion";
import { useActualizacion } from "@/hooks/useActualizacion";
import { tema } from "@/theme/tema";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { Stack, useGlobalSearchParams, useRouter, useSegments } from "expo-router";
import { useEffect } from "react";
import { ActivityIndicator, View, useWindowDimensions } from "react-native";

const queryClient = new QueryClient();

export default function RootLayout() {
  const { session, cargando } = useSesion();
  const empleado = useEmpleado((s) => s.empleado);
  const segments = useSegments();
  const { tipo, pedidoCuenta, pedidoWhatsapp, borradorWhatsapp } = useGlobalSearchParams<{
    tipo?: string;
    pedidoCuenta?: string;
    pedidoWhatsapp?: string;
    borradorWhatsapp?: string;
  }>();
  const router = useRouter();
  const { width } = useWindowDimensions();
  const actualizacion = useActualizacion();

  useEffect(() => {
    if (cargando) return;
    const grupo = segments[0] as string | undefined;
    const enLogin = grupo === "login";
    const enAcceso = grupo === "acceso";
    const enComandero = grupo === "comandero";
    const esMovil = width < 600;

    // Sin sesión de dueño: login
    if (!session) {
      if (!enLogin) router.replace("/login");
      return;
    }

    // Sesión sin empleado: acceso por PIN
    if (!empleado) {
      if (!enAcceso) router.replace("/acceso");
      return;
    }

    // Con empleado: el celular vive en el comandero, el resto en la venta
    if (enLogin || enAcceso) {
      router.replace(esMovil ? "/comandero" : "/");
      return;
    }

    if (
      esMovil &&
      !enComandero &&
      grupo !== "whatsapp" &&
      !(grupo === undefined && (tipo === "domicilio" || pedidoCuenta || pedidoWhatsapp || borradorWhatsapp)) &&
      grupo !== "cocina" &&
      grupo !== "cuentas" &&
      grupo !== "caja"
    ) {
      router.replace("/comandero");
    }
  }, [session, empleado, cargando, segments, width, tipo, pedidoCuenta, pedidoWhatsapp, borradorWhatsapp, router]);

  if (cargando) {
    return (
      <View
        style={{
          flex: 1,
          justifyContent: "center",
          backgroundColor: tema.fondo,
        }}
      >
        <ActivityIndicator color={tema.textoSec} />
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
      {actualizacion.notaInstalada ? (
        <AvisoActualizacion
          nota={actualizacion.notaInstalada}
          onCerrar={actualizacion.cerrarNotaInstalada}
        />
      ) : actualizacion.disponible && (
        <AvisoActualizacion
          nota={actualizacion.nota}
          onActualizar={actualizacion.aplicar}
          onCerrar={actualizacion.descartar}
        />
      )}
    </QueryClientProvider>
  );
}
