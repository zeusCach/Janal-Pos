import type { Ticket } from "@/features/pedidos/api";
import { imprimirHtml } from "@/features/pedidos/imprimir";
import {
  archivoParaEnvio,
  datosEntregaTicket,
  mensajeWhatsApp,
  ticketHtml,
  titulo
} from "@/features/pedidos/ticket";
import {
  IconBrandWhatsapp,
  IconFileTypePdf,
  IconPrinter,
} from "@/theme/iconos";
import { tema } from "@/theme/tema";
import { useEsMovil } from "@/hooks/useAnchoPantalla";
import * as Sharing from "expo-sharing";
import { useState, type ReactNode } from "react";
import {
  ActivityIndicator,
  Linking,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  Text,
  TextInput,
  View,
} from "react-native";

type Props = {
  ticket: Ticket | null;
  onClose: () => void;
};

type Accion = "print" | "share" | "wa" | null;

const money = (n: number) => `$${Number(n).toFixed(2)}`;
const esWeb = Platform.OS === "web";

const ESTADO_TEXTO: Record<Ticket["estado"], string> = {
  abierto: "Abierto",
  cobrado: "Cobrado",
  cancelado: "Cancelado",
};
const ESTADO_COLOR: Record<Ticket["estado"], string> = {
  abierto: "#E0A030",
  cobrado: "#3FB27F",
  cancelado: tema.peligro,
};

function Fila({
  etiqueta,
  valor,
  grande,
}: {
  etiqueta: string;
  valor: string;
  grande?: boolean;
}) {
  return (
    <View style={{ flexDirection: "row", flexWrap: "wrap", justifyContent: "space-between", gap: 6 }}>
      <Text style={{ color: tema.textoSec, fontSize: 14 }}>{etiqueta}</Text>
      <Text
        style={{
          color: tema.texto,
          flexShrink: 1,
          fontSize: grande ? 18 : 14,
          fontWeight: grande ? "600" : "400",
        }}
      >
        {valor}
      </Text>
    </View>
  );
}

function Boton({
  onPress,
  disabled,
  children,
}: {
  onPress: () => void;
  disabled?: boolean;
  children: ReactNode;
}) {
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      style={({ pressed }) => ({
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "center",
        gap: 8,
        paddingVertical: 13,
        borderRadius: 12,
        backgroundColor: tema.superficie2,
        borderWidth: 1,
        borderColor: tema.borde,
        opacity: disabled ? 0.4 : pressed ? 0.85 : 1,
      })}
    >
      {children}
    </Pressable>
  );
}

export function ModalTicket({ ticket, onClose }: Props) {
  const compacto = useEsMovil();
  const [numero, setNumero] = useState("");
  const [aviso, setAviso] = useState<string | null>(null);
  const [accion, setAccion] = useState<Accion>(null);

  function cerrar() {
    setNumero("");
    setAviso(null);
    setAccion(null);
    onClose();
  }

  // Impresión en térmica o en el diálogo del navegador (solo uso interno, no se envía al cliente)
  async function imprimir() {
    if (!ticket) return;
    setAccion("print");
    setAviso(null);
    try {
      await imprimirHtml(ticketHtml(ticket));
    } catch (e) {
      setAviso(e instanceof Error ? e.message : "No se pudo imprimir");
    } finally {
      setAccion(null);
    }
  }

  // PDF para el cliente. Tableta: menú del sistema. Web: diálogo de impresión → Guardar como PDF.
  async function pdf() {
    if (!ticket) return;
    setAccion("share");
    setAviso(null);
    try {
      if (esWeb) {
        await imprimirHtml(ticketHtml(ticket));
        return;
      }
      const archivo = await archivoParaEnvio(ticket);
      if (!archivo.uri || !(await Sharing.isAvailableAsync())) {
        setAviso("Compartir no está disponible en este dispositivo");
        return;
      }
      await Sharing.shareAsync(archivo.uri, {
        mimeType: "application/pdf",
        UTI: "com.adobe.pdf",
        dialogTitle: `Ticket folio ${ticket.folio}`,
      });
    } catch (e) {
      setAviso(e instanceof Error ? e.message : "No se pudo generar el PDF");
    } finally {
      setAccion(null);
    }
  }

  // WhatsApp: se sube el PDF y se manda el enlace firmado, nunca el HTML
  // WhatsApp: mensaje de texto con el mismo detalle del ticket (sin logo)
  async function enviarWhatsApp() {
    if (!ticket) return;
    const limpio = numero.replace(/\D/g, "");
    if (limpio.length !== 10) {
      setAviso("Escribe un número de 10 dígitos");
      return;
    }
    setAccion("wa");
    setAviso(null);
    try {
      const url = `https://wa.me/52${limpio}?text=${encodeURIComponent(
        mensajeWhatsApp(ticket),
      )}`;
      await Linking.openURL(url);
    } catch (e) {
      setAviso(e instanceof Error ? e.message : "No se pudo abrir WhatsApp.");
    } finally {
      setAccion(null);
    }
  }
  const ocupado = accion !== null;

  return (
    <Modal
      visible={!!ticket}
      transparent
      animationType="fade"
      onRequestClose={cerrar}
    >
      <View
        style={{
          flex: 1,
          backgroundColor: "rgba(0,0,0,0.6)",
          justifyContent: "center",
          alignItems: "center",
          padding: compacto ? 12 : 24,
        }}
      >
        {ticket && (
          <ScrollView keyboardShouldPersistTaps="handled" style={{ width: 440, maxWidth: "100%", maxHeight: "100%", flexGrow: 0 }}
            contentContainerStyle={{
              padding: compacto ? 14 : 20,
              gap: 16,
              borderRadius: 18,
              borderWidth: 1,
              borderColor: tema.borde,
              backgroundColor: tema.superficie,
            }}
          >
            <View
              style={{
                flexDirection: "row",
                justifyContent: "space-between",
                alignItems: "center",
              }}
            >
              <Text
                style={{ color: tema.texto, fontSize: 18, fontWeight: "600" }}
              >
                Folio {ticket.folio}
              </Text>
              <Text
                style={{
                  color: ESTADO_COLOR[ticket.estado],
                  fontSize: 12,
                  fontWeight: "600",
                }}
              >
                {ESTADO_TEXTO[ticket.estado]}
              </Text>
            </View>

            <View
              style={{
                gap: 8,
                padding: 14,
                borderRadius: 12,
                backgroundColor: tema.superficie2,
              }}
            >
              <Fila etiqueta="Pedido" valor={titulo(ticket)} />
              {datosEntregaTicket(ticket).map(({ etiqueta, valor }) => (
                <Text key={etiqueta} style={{ color: tema.texto, fontSize: 14 }}>
                  {etiqueta}: {valor}
                </Text>
              ))}
              <Fila etiqueta="Atendió" valor={ticket.atendio ?? "—"} />
              {ticket.cobro && <Fila etiqueta="Cobró" valor={ticket.cobro} />}
              <Fila etiqueta="Total" valor={money(ticket.total)} grande />
            </View>

            <View style={{ flexDirection: compacto ? "column" : "row", gap: 8 }}>
              <View style={compacto ? undefined : { flex: 1 }}>
                <Boton onPress={imprimir} disabled={ocupado}>
                  {accion === "print" ? (
                    <ActivityIndicator color={tema.texto} />
                  ) : (
                    <IconPrinter size={18} color={tema.texto} />
                  )}
                  <Text style={{ color: tema.texto, fontSize: 14 }}>
                    Imprimir
                  </Text>
                </Boton>
              </View>
              <View style={compacto ? undefined : { flex: 1 }}>
                <Boton onPress={pdf} disabled={ocupado}>
                  {accion === "share" ? (
                    <ActivityIndicator color={tema.texto} />
                  ) : (
                    <IconFileTypePdf size={18} color={tema.texto} />
                  )}
                  <Text style={{ color: tema.texto, fontSize: 14 }}>
                    {esWeb ? "Guardar PDF" : "Compartir PDF"}
                  </Text>
                </Boton>
              </View>
            </View>

            <View style={{ height: 1, backgroundColor: tema.borde }} />

            <View style={{ gap: 8 }}>
              <Text style={{ color: tema.textoSec, fontSize: 13 }}>
                Enviar ticket por WhatsApp
              </Text>
              <View style={{ flexDirection: compacto ? "column" : "row", gap: 8 }}>
                <TextInput
                  keyboardType="phone-pad"
                  placeholder="10 dígitos"
                  placeholderTextColor={tema.textoMuted}
                  value={numero}
                  onChangeText={setNumero}
                  style={{
                    flex: compacto ? undefined : 1,
                    minHeight: 44,
                    borderRadius: 12,
                    padding: 12,
                    fontSize: 16,
                    color: tema.texto,
                    backgroundColor: tema.fondo,
                    borderWidth: 1,
                    borderColor: tema.borde,
                  }}
                />
                <Pressable
                  onPress={enviarWhatsApp}
                  disabled={ocupado}
                  style={({ pressed }) => ({
                    flexDirection: "row",
                    alignItems: "center",
                    gap: 6,
                    paddingHorizontal: 16,
                    borderRadius: 12,
                    backgroundColor: "#25D366",
                    opacity: ocupado ? 0.4 : pressed ? 0.9 : 1,
                  })}
                >
                  {accion === "wa" ? (
                    <ActivityIndicator color="#fff" />
                  ) : (
                    <>
                      <IconBrandWhatsapp size={18} color="#fff" />
                      <Text
                        style={{
                          color: "#fff",
                          fontSize: 15,
                          fontWeight: "500",
                        }}
                      >
                        Enviar
                      </Text>
                    </>
                  )}
                </Pressable>
              </View>
              <Text style={{ color: tema.textoMuted, fontSize: 11 }}>
                Envía un enlace al PDF, válido 7 días.
              </Text>
            </View>

            {aviso && (
              <Text style={{ color: tema.peligro, fontSize: 13 }}>{aviso}</Text>
            )}

            <Pressable
              onPress={cerrar}
              style={{ alignItems: "center", padding: 8 }}
            >
              <Text style={{ color: tema.textoSec, fontSize: 14 }}>Cerrar</Text>
            </Pressable>
          </ScrollView>
        )}
      </View>
    </Modal>
  );
}
