import { RielNavegacion } from "@/components/RielNavegacion";
import { fetchNegocioId } from "@/features/catalogo/api";
import { useEmpleado } from "@/features/empleados/sesion";
import { useCarrito } from "@/features/pedidos/carrito";
import { fetchBandejaWhatsapp, type MensajeWhatsapp } from "@/features/whatsapp/api";
import { direccionWhatsapp, prepararMensajesWhatsapp } from "@/features/whatsapp/pedidos";
import { useEsEscritorio } from "@/hooks/useAnchoPantalla";
import { IconArrowLeft, IconBrandWhatsapp } from "@/theme/iconos";
import { tema } from "@/theme/tema";
import { useQuery } from "@tanstack/react-query";
import { useRouter } from "expo-router";
import { useMemo, useState } from "react";
import { ActivityIndicator, FlatList, Pressable, StyleSheet, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

const nombreContacto = (m: MensajeWhatsapp) => m.nombre || `+${m.telefono}`;
const claveContacto = (m: MensajeWhatsapp) => `${m.phone_number_id}:${m.telefono}`;
const hora = (fecha: string) => new Date(fecha).toLocaleTimeString("es-MX", { hour: "2-digit", minute: "2-digit" });

function Boton({ texto, onPress, destacado }: {
  texto: string;
  onPress: () => void;
  destacado?: boolean;
}) {
  return (
    <Pressable accessibilityRole="button" onPress={onPress}
      style={({ pressed }) => [s.boton, destacado && s.botonVerde, pressed && s.presionado]}>
      <Text style={s.etiqueta}>{texto}</Text>
    </Pressable>
  );
}

export default function Whatsapp() {
  const router = useRouter();
  const escritorio = useEsEscritorio();
  const rol = useEmpleado((estado) => estado.empleado?.rol);
  const permitido = rol === "dueno" || rol === "servicio";
  const [telefono, setTelefono] = useState<string | null>(null);
  const [seleccion, setSeleccion] = useState<string[]>([]);
  const negocio = useQuery({ queryKey: ["negocio"], queryFn: fetchNegocioId, enabled: permitido });
  const negocioId = negocio.data;
  const bandeja = useQuery({
    queryKey: ["whatsapp", negocioId],
    queryFn: () => fetchBandejaWhatsapp(negocioId!),
    enabled: permitido && !!negocioId,
    refetchInterval: 15000,
  });

  const chats = useMemo(() => {
    const grupos = new Map<string, MensajeWhatsapp[]>();
    for (const mensaje of bandeja.data?.mensajes ?? []) {
      const clave = claveContacto(mensaje);
      const grupo = grupos.get(clave);
      if (grupo) grupo.push(mensaje);
      else grupos.set(clave, [mensaje]);
    }
    return grupos;
  }, [bandeja.data]);
  const primero = bandeja.data?.mensajes[0];
  const telefonoActivo = telefono && chats.has(telefono)
    ? telefono
    : escritorio && primero ? claveContacto(primero) : undefined;
  const chat = telefonoActivo ? chats.get(telefonoActivo) : undefined;
  const contacto = chat?.[0];

  const seleccionados = (chat ?? []).filter((m) => !m.pedido_id && seleccion.includes(m.id));

  function cargarSeleccion() {
    const mensaje = seleccionados[0];
    if (!mensaje) return;

    const { mensajesIds, direccion, texto, clave } = prepararMensajesWhatsapp(seleccionados);
    useCarrito.getState().abrir({
      clave,
      tipo: "domicilio",
      whatsapp: { id: mensaje.id, mensaje: texto, mensajesIds },
      domicilio: {
        nombreCliente: mensaje.nombre,
        telefono: mensaje.telefono.replace(/^(?:521|52)(?=\d{10}$)/, ""),
        direccion,
        costoEnvio: 25,
      },
    });
    setSeleccion([]);
    router.push({ pathname: "/", params: { borradorWhatsapp: mensaje.id } });
  }

  if (!permitido) return null;
  return (
    <SafeAreaView style={[s.pantalla, escritorio && s.fila]}>
      {escritorio && <RielNavegacion activa="whatsapp" />}
      <View style={[s.cuerpo, escritorio && s.fila]}>
        {(escritorio || !contacto) && (
          <View style={[s.bandeja, escritorio ? s.bandejaAncha : s.bandejaMovil]}>
            <View style={s.cabecera}>
              {!escritorio && (
                <Pressable accessibilityRole="button" accessibilityLabel="Volver al POS"
                  onPress={() => router.canGoBack() ? router.back() : router.replace("/comandero")} style={s.iconoBoton}>
                  <IconArrowLeft size={22} color={tema.texto} />
                </Pressable>
              )}
              <IconBrandWhatsapp size={25} color={verde} />
              <Text accessibilityRole="header" style={[s.titulo, s.flex]}>WhatsApp Business</Text>
              {!!negocioId && <Boton texto="Actualizar" onPress={() => void bandeja.refetch()} />}
            </View>
            <FlatList
              data={Array.from(chats.values(), (mensajes) => mensajes[0])}
              keyExtractor={claveContacto}
              refreshing={bandeja.isRefetching}
              onRefresh={negocioId ? () => void bandeja.refetch() : undefined}
              ListEmptyComponent={negocio.isError || bandeja.isError ? (
                <Text accessibilityRole="alert" style={s.vacio}>No se pudo cargar la bandeja. Pulsa Actualizar para reintentar.</Text>
              ) : negocio.isPending || (negocioId && bandeja.isPending) ? (
                <ActivityIndicator style={s.vacio} color={verde} />
              ) : (
                <Text style={s.vacio}>{bandeja.data?.conectado
                  ? "Todavía no hay mensajes de texto."
                  : "Conecta tu número a WhatsApp Cloud API para recibir pedidos aquí."}</Text>
              )}
              renderItem={({ item }) => (
                <Pressable accessibilityRole="button" accessibilityState={{ selected: telefonoActivo === claveContacto(item) }}
                  onPress={() => {
                    const clave = claveContacto(item);
                    setTelefono(clave);
                    if (clave !== telefonoActivo) setSeleccion([]);
                  }}
                  style={({ pressed }) => [s.contacto, telefonoActivo === claveContacto(item) && s.contactoActivo, pressed && s.presionado]}>
                  <View style={s.avatar}><Text style={s.etiqueta}>{item.nombre?.trim().slice(0, 1).toUpperCase() || "+"}</Text></View>
                  <View style={s.flex}>
                    <Text numberOfLines={1} style={s.etiqueta}>{nombreContacto(item)}</Text>
                    <Text numberOfLines={1} style={s.secundario}>{item.mensaje}</Text>
                  </View>
                  <Text style={s.hora}>{hora(item.recibido_at)}</Text>
                </Pressable>
              )}
            />
          </View>
        )}
        {contacto && chat ? (
          <View style={s.conversacion}>
            <View style={s.cabecera}>
              {!escritorio && (
                <Pressable accessibilityRole="button" accessibilityLabel="Volver a conversaciones"
                  style={s.iconoBoton} onPress={() => {
                    setTelefono(null);
                    setSeleccion([]);
                  }}>
                  <IconArrowLeft size={22} color={tema.texto} />
                </Pressable>
              )}
              <View style={s.flex}>
                <Text accessibilityRole="header" style={s.titulo}>{nombreContacto(contacto)}</Text>
                {!!contacto.nombre && <Text style={s.secundario}>+{contacto.telefono}</Text>}
              </View>
            </View>
            <FlatList key={telefonoActivo} data={chat} inverted keyExtractor={(m) => m.id}
              contentContainerStyle={s.mensajes}
              renderItem={({ item }) => {
                const direccion = direccionWhatsapp(item.mensaje);
                const abierto = item.pedidos?.estado === "abierto";
                const marcado = !item.pedido_id && seleccion.includes(item.id);
                return (
                  <View style={[s.burbuja, marcado && s.burbujaMarcada]}>
                    <Text selectable style={s.texto}>{item.mensaje}</Text>
                    {!!direccion && <Text style={s.secundario}>Entrega · {direccion}</Text>}
                    <Text style={[s.hora, s.horaMensaje]}>
                      {new Date(item.recibido_at).toLocaleDateString("es-MX", { day: "numeric", month: "short" })} · {hora(item.recibido_at)}
                    </Text>
                    {!item.pedido_id ? (
                      <Boton destacado={marcado} texto={marcado ? "Quitar del pedido" : "Agregar al pedido"}
                        onPress={() => {
                          setTelefono(telefonoActivo ?? null);
                          setSeleccion((actual) => actual.includes(item.id)
                            ? actual.filter((id) => id !== item.id) : [...actual, item.id]);
                        }} />
                    ) : abierto ? (
                      <Boton texto="Abrir en Venta"
                        onPress={() => router.push({ pathname: "/", params: { pedidoWhatsapp: item.pedido_id! } })} />
                    ) : <Text style={s.secundario}>Pedido cargado</Text>}
                  </View>
                );
              }}
            />
            {!!seleccionados.length && (
              <View style={[s.cabecera, s.resumen]}>
                <Text style={[s.secundario, s.flex]} accessibilityLiveRegion="polite">
                  {seleccionados.length === 1 ? "1 mensaje en el pedido" : `${seleccionados.length} mensajes en el pedido`}
                </Text>
                <Boton texto="Limpiar" onPress={() => setSeleccion([])} />
                <Boton destacado texto="Cargar pedido" onPress={cargarSeleccion} />
              </View>
            )}
          </View>
        ) : escritorio && (
          <View style={[s.conversacion, s.sinChat]}>
            <IconBrandWhatsapp size={36} color={verde} />
            <Text style={s.titulo}>Abre una conversación</Text>
            <Text style={s.secundario}>Lee lo que pidió el cliente y cárgalo en Venta.</Text>
          </View>
        )}
      </View>
    </SafeAreaView>
  );
}

const verde = "#58d6ab";
const s = StyleSheet.create({
  pantalla: { flex: 1, backgroundColor: tema.fondo },
  fila: { flexDirection: "row" },
  cuerpo: { flex: 1 },
  flex: { flex: 1, minWidth: 0 },
  bandeja: { backgroundColor: "#111b21" },
  bandejaMovil: { flex: 1 },
  bandejaAncha: { flexBasis: 360, flexGrow: 0, flexShrink: 0, borderRightWidth: 1, borderColor: "#344249" },
  conversacion: { flex: 1, minWidth: 0, backgroundColor: "#0b141a" },
  cabecera: { flexDirection: "row", alignItems: "center", minHeight: 64, gap: 10, paddingHorizontal: 12, paddingVertical: 8, backgroundColor: "#202c33" },
  iconoBoton: { minWidth: 44, minHeight: 44, alignItems: "center", justifyContent: "center" },
  titulo: { color: tema.texto, fontSize: 17, fontWeight: "700" },
  etiqueta: { color: tema.texto, fontSize: 14, fontWeight: "600" },
  texto: { color: tema.texto, fontSize: 16, lineHeight: 23 },
  secundario: { color: "#aebac1", fontSize: 13, lineHeight: 19 },
  hora: { color: "#aebac1", fontSize: 12 },
  horaMensaje: { alignSelf: "flex-end" },
  contacto: { flexDirection: "row", alignItems: "center", minHeight: 68, paddingHorizontal: 14, gap: 12, borderBottomWidth: 1, borderColor: "#233138" },
  contactoActivo: { backgroundColor: "#26363c" },
  avatar: { width: 42, height: 42, borderRadius: 21, alignItems: "center", justifyContent: "center", backgroundColor: "#23534a" },
  mensajes: { padding: 14, gap: 12 },
  burbuja: { alignSelf: "flex-start", maxWidth: "92%", width: "auto", padding: 12, gap: 8, backgroundColor: "#202c33", borderRadius: 12, borderTopLeftRadius: 4 },
  burbujaMarcada: { backgroundColor: "#23534a" },
  resumen: { borderTopWidth: 1, borderColor: "#344249", flexWrap: "wrap" },
  boton: { alignSelf: "flex-start", minHeight: 44, paddingHorizontal: 12, justifyContent: "center", borderRadius: 10, backgroundColor: "#344249" },
  botonVerde: { backgroundColor: "#145c49" },
  presionado: { opacity: 0.75 },
  vacio: { padding: 20, color: "#aebac1", fontSize: 14 },
  sinChat: { alignItems: "center", justifyContent: "center", gap: 10, padding: 24 },
});
