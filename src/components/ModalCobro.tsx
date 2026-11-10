import { tema } from "@/theme/tema";
import {
  IconArrowsExchange,
  IconCash,
  IconCreditCard,
} from "@/theme/iconos";
import { useEffect, useState } from "react";
import { useEsMovil } from "@/hooks/useAnchoPantalla";
import {
  ActivityIndicator,
  Modal,
  Pressable,
  ScrollView,
  Text,
  TextInput,
  View,
} from "react-native";

type Metodo = "efectivo" | "tarjeta" | "transferencia";

type Props = {
  visible: boolean;
  total: number;
  cobrando: boolean;
  error: string | null;
  onCobrar: (metodo: Metodo, recibido: number | null, propina: number) => void;
  onClose: () => void;
};

const METODOS = [
  { id: "efectivo" as const, nombre: "Efectivo", Icono: IconCash },
  { id: "tarjeta" as const, nombre: "Tarjeta", Icono: IconCreditCard },
  {
    id: "transferencia" as const,
    nombre: "Transferencia",
    Icono: IconArrowsExchange,
  },
];

const RAPIDOS = [100, 200, 500];
const money = (n: number) => `$${n.toFixed(2)}`;

const boton = (activo: boolean) => ({
  paddingVertical: 10,
  paddingHorizontal: 12,
  borderRadius: 8,
  borderWidth: 1,
  borderColor: activo ? tema.acento : tema.borde,
  backgroundColor: activo ? tema.acento : tema.superficie2,
});

const campo = {
  borderWidth: 1,
  borderColor: tema.borde,
  borderRadius: 8,
  padding: 12,
  fontSize: 18,
  color: tema.texto,
  backgroundColor: tema.fondo,
};

export function ModalCobro({
  visible,
  total,
  cobrando,
  error,
  onCobrar,
  onClose,
}: Props) {
  const compacto = useEsMovil();
  const [metodo, setMetodo] = useState<Metodo>("efectivo");
  const [recibidoTxt, setRecibidoTxt] = useState("");
  const [propinaTxt, setPropinaTxt] = useState("");

  useEffect(() => {
    if (!visible) {
      setMetodo("efectivo");
      setRecibidoTxt("");
      setPropinaTxt("");
    }
  }, [visible]);

  const recibido = Number(recibidoTxt) || 0;
  const cambio = recibido - total;
  const esEfectivo = metodo === "efectivo";
  const puedeCobrar = !cobrando && (!esEfectivo || recibido >= total);

  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      onRequestClose={onClose}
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
        <ScrollView keyboardShouldPersistTaps="handled" style={{ width: 420, maxWidth: "100%", maxHeight: "100%", flexGrow: 0 }}
          contentContainerStyle={{
            padding: compacto ? 14 : 20,
            gap: 14,
            borderRadius: 14,
            borderWidth: 1,
            borderColor: tema.borde,
            backgroundColor: tema.superficie,
          }}
        >
          <View
            style={{
              flexDirection: "row",
              flexWrap: "wrap",
              gap: 8,
              justifyContent: "space-between",
              alignItems: "center",
            }}
          >
            <Text
              style={{ color: tema.texto, fontSize: 18, fontWeight: "500" }}
            >
              Cobrar
            </Text>
            <Text
              style={{ color: tema.texto, fontSize: 22, fontWeight: "500" }}
            >
              {money(total)}
            </Text>
          </View>

          <View style={{ flexDirection: compacto ? "column" : "row", gap: 6 }}>
            {METODOS.map(({ id, nombre, Icono }) => {
              const activo = metodo === id;
              return (
                <Pressable
                  key={id}
                  onPress={() => setMetodo(id)}
                  style={[
                    boton(activo),
                    {
                      flex: compacto ? undefined : 1,
                      minHeight: 44,
                      flexDirection: "row",
                      justifyContent: "center",
                      alignItems: "center",
                      gap: 6,
                    },
                  ]}
                >
                  <Icono size={16} color={activo ? "#fff" : tema.texto} />
                  <Text
                    style={{
                      color: activo ? "#fff" : tema.texto,
                      fontSize: 13,
                      flexShrink: 1,
                    }}
                  >
                    {nombre}
                  </Text>
                </Pressable>
              );
            })}
          </View>

          {esEfectivo && (
            <View style={{ gap: 10 }}>
              <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 6 }}>
                <Pressable
                  onPress={() => setRecibidoTxt(String(total))}
                  style={boton(false)}
                >
                  <Text style={{ color: tema.texto }}>Exacto</Text>
                </Pressable>
                {RAPIDOS.map((m) => (
                  <Pressable
                    key={m}
                    onPress={() => setRecibidoTxt(String(m))}
                    style={boton(false)}
                  >
                    <Text style={{ color: tema.texto }}>${m}</Text>
                  </Pressable>
                ))}
              </View>

              <TextInput
                keyboardType="decimal-pad"
                placeholder="Monto recibido"
                placeholderTextColor={tema.textoMuted}
                value={recibidoTxt}
                onChangeText={setRecibidoTxt}
                style={campo}
              />

              <View
                style={{
                  flexDirection: "row",
                  flexWrap: "wrap",
                  gap: 8,
                  justifyContent: "space-between",
                }}
              >
                <Text style={{ color: tema.textoSec, fontSize: 15 }}>
                  {cambio >= 0 || recibidoTxt === "" ? "Cambio" : "Faltan"}
                </Text>
                <Text
                  style={{
                    color:
                      cambio < 0 && recibidoTxt !== ""
                        ? tema.peligro
                        : tema.texto,
                    fontSize: 18,
                    fontWeight: "500",
                  }}
                >
                  {money(Math.abs(cambio))}
                </Text>
              </View>
            </View>
          )}

          <View style={{ gap: 6 }}>
            <Text style={{ color: tema.textoSec, fontSize: 13 }}>
              Propina (opcional)
            </Text>
            <TextInput
              keyboardType="decimal-pad"
              placeholder="$0"
              placeholderTextColor={tema.textoMuted}
              value={propinaTxt}
              onChangeText={setPropinaTxt}
              style={{ ...campo, fontSize: 16 }}
            />
          </View>

          {error && (
            <Text style={{ color: tema.peligro, fontSize: 13 }}>{error}</Text>
          )}

          <View style={{ flexDirection: "row", gap: 8 }}>
            <Pressable
              onPress={onClose}
              style={[boton(false), { flex: 1, alignItems: "center" }]}
            >
              <Text style={{ color: tema.texto }}>Cancelar</Text>
            </Pressable>
            <Pressable
              onPress={() =>
                onCobrar(
                  metodo,
                  esEfectivo ? recibido : null,
                  Number(propinaTxt) || 0,
                )
              }
              disabled={!puedeCobrar}
              style={{
                flex: 1,
                alignItems: "center",
                padding: 12,
                borderRadius: 8,
                backgroundColor: tema.acento,
                opacity: puedeCobrar ? 1 : 0.4,
              }}
            >
              {cobrando ? (
                <ActivityIndicator color="#fff" />
              ) : (
                <Text style={{ color: "#fff", fontSize: 15 }}>Confirmar</Text>
              )}
            </Pressable>
          </View>
        </ScrollView>
      </View>
    </Modal>
  );
}
