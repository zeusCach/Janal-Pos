import type { Ticket } from "@/features/pedidos/api";
import { ticketHtml, ticketTexto } from "@/features/pedidos/ticket";
import { tema } from "@/theme/tema";
import { IconBrandWhatsapp, IconPrinter } from "@tabler/icons-react-native";
import * as Print from "expo-print";
import { useState } from "react";
import {
    Linking,
    Modal,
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

export function ModalTicket({ ticket, onClose }: Props) {
  const [numero, setNumero] = useState("");
  const [aviso, setAviso] = useState<string | null>(null);

  function cerrar() {
    setNumero("");
    setAviso(null);
    onClose();
  }

  async function imprimir() {
    if (!ticket) return;
    try {
      await Print.printAsync({ html: ticketHtml(ticket) });
    } catch {
      setAviso("No se pudo imprimir en este dispositivo");
    }
  }

  function enviarWhatsApp() {
    if (!ticket) return;
    const limpio = numero.replace(/\D/g, "");
    if (limpio.length !== 10) {
      setAviso("Escribe un número de 10 dígitos");
      return;
    }
    const url = `https://wa.me/52${limpio}?text=${encodeURIComponent(ticketTexto(ticket))}`;
    Linking.openURL(url).catch(() => setAviso("No se pudo abrir WhatsApp"));
  }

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
          padding: 24,
        }}
      >
        <View
          style={{
            width: 420,
            maxWidth: "100%",
            padding: 20,
            gap: 14,
            borderRadius: 14,
            borderWidth: 1,
            borderColor: tema.borde,
            backgroundColor: tema.superficie,
          }}
        >
          <Text style={{ color: tema.texto, fontSize: 18, fontWeight: "500" }}>
            Ticket · Folio {ticket?.folio}
          </Text>

          <ScrollView
            style={{
              maxHeight: 240,
              padding: 12,
              borderRadius: 8,
              backgroundColor: tema.fondo,
            }}
          >
            <Text
              style={{
                color: tema.texto,
                fontFamily: "monospace",
                fontSize: 13,
              }}
            >
              {ticket ? ticketTexto(ticket).replace(/\*/g, "") : ""}
            </Text>
          </ScrollView>

          <Pressable
            onPress={imprimir}
            style={{
              flexDirection: "row",
              justifyContent: "center",
              alignItems: "center",
              gap: 8,
              padding: 12,
              borderRadius: 8,
              borderWidth: 1,
              borderColor: tema.borde,
              backgroundColor: tema.superficie2,
            }}
          >
            <IconPrinter size={18} color={tema.texto} />
            <Text style={{ color: tema.texto, fontSize: 15 }}>
              Imprimir ticket
            </Text>
          </Pressable>

          <View style={{ gap: 8 }}>
            <Text style={{ color: tema.textoSec, fontSize: 13 }}>
              Enviar por WhatsApp
            </Text>
            <View style={{ flexDirection: "row", gap: 8 }}>
              <TextInput
                keyboardType="phone-pad"
                placeholder="10 dígitos"
                placeholderTextColor={tema.textoMuted}
                value={numero}
                onChangeText={setNumero}
                style={{
                  flex: 1,
                  borderWidth: 1,
                  borderColor: tema.borde,
                  borderRadius: 8,
                  padding: 12,
                  fontSize: 16,
                  color: tema.texto,
                  backgroundColor: tema.fondo,
                }}
              />
              <Pressable
                onPress={enviarWhatsApp}
                style={{
                  flexDirection: "row",
                  alignItems: "center",
                  gap: 6,
                  paddingHorizontal: 14,
                  borderRadius: 8,
                  backgroundColor: "#25D366",
                }}
              >
                <IconBrandWhatsapp size={18} color="#fff" />
                <Text style={{ color: "#fff", fontSize: 15 }}>Enviar</Text>
              </Pressable>
            </View>
          </View>

          {aviso && (
            <Text style={{ color: tema.peligro, fontSize: 13 }}>{aviso}</Text>
          )}

          <Pressable
            onPress={cerrar}
            style={{ alignItems: "center", padding: 8 }}
          >
            <Text style={{ color: tema.textoSec }}>Cerrar</Text>
          </Pressable>
        </View>
      </View>
    </Modal>
  );
}
