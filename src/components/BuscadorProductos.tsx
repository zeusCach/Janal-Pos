import { tema } from "@/theme/tema";
import { IconSearch, IconX } from "@tabler/icons-react-native";
import { useEffect, useRef } from "react";
import { Pressable, Text, TextInput, View } from "react-native";

type Props = {
  valor: string;
  onChange: (v: string) => void;
  onCerrar: () => void;
  autoFocus?: boolean;
};

// Campo de búsqueda con atajo visible. Se abre con "/" y se cierra con Esc.
export function BuscadorProductos({
  valor,
  onChange,
  onCerrar,
  autoFocus,
}: Props) {
  const ref = useRef<TextInput>(null);

  useEffect(() => {
    if (autoFocus) {
      (ref.current as unknown as { focus: () => void } | null)?.focus();
    }
  }, [autoFocus]);

  return (
    <View
      style={{
        flexDirection: "row",
        alignItems: "center",
        gap: 8,
        paddingHorizontal: 12,
        height: 40,
        borderRadius: 10,
        borderWidth: 1,
        borderColor: tema.acento,
        backgroundColor: tema.superficie,
      }}
    >
      <IconSearch size={16} color={tema.textoSec} />
      <TextInput
        ref={ref as any}
        value={valor}
        onChangeText={onChange}
        placeholder="Buscar producto o categoría"
        placeholderTextColor={tema.textoMuted}
        style={
          {
            flex: 1,
            color: tema.texto,
            fontSize: 14,
            outlineStyle: "none",
          } as any
        }
        onKeyPress={(e: any) => {
          if (e.nativeEvent?.key === "Escape") onCerrar();
        }}
      />
      {valor.length > 0 && (
        <Pressable onPress={() => onChange("")} style={{ padding: 4 }}>
          <IconX size={14} color={tema.textoSec} />
        </Pressable>
      )}
      <Text style={{ color: tema.textoMuted, fontSize: 11 }}>Esc</Text>
    </View>
  );
}
