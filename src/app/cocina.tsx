import { fetchNegocioId } from "@/features/catalogo/api";
import {
    avanzarComanda,
    fetchComandasActivas,
    type Comanda,
    type EstadoComanda,
} from "@/features/cocina/api";
import { useEmpleado } from "@/features/empleados/sesion";
import { useEsEscritorio } from "@/hooks/useAnchoPantalla";
import { tema } from "@/theme/tema";
import { IconArrowLeft } from "@/theme/iconos";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useRouter } from "expo-router";
import { useEffect, useState } from "react";
import {
    ActivityIndicator,
    Pressable,
    ScrollView,
    Text,
    View,
} from "react-native";
import Animated, { FadeIn } from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";

const COLUMNAS: { estado: EstadoComanda; titulo: string; color: string }[] = [
  { estado: "pendiente", titulo: "Pendientes", color: "#E5736F" },
  { estado: "preparando", titulo: "En preparación", color: "#E0A030" },
  { estado: "lista", titulo: "Listas", color: "#3FB27F" },
];

// Qué sigue para cada comanda y quién puede hacerlo
const SIGUIENTE: Record<
  Exclude<EstadoComanda, "entregada">,
  { estado: EstadoComanda; texto: string; roles: string[]; color: string }
> = {
  pendiente: {
    estado: "preparando",
    texto: "Empezar",
    roles: ["cocinero", "dueno"],
    color: "#E0A030",
  },
  preparando: {
    estado: "lista",
    texto: "Lista",
    roles: ["cocinero", "dueno"],
    color: "#3FB27F",
  },
  lista: {
    estado: "entregada",
    texto: "Entregada",
    roles: ["servicio", "dueno"],
    color: tema.acento,
  },
};

export default function Cocina() {
  const compacto = !useEsEscritorio();
  const insets = useSafeAreaInsets();
  const [estadoVisible, setEstadoVisible] = useState<EstadoComanda>("pendiente");
  const router = useRouter();
  const qc = useQueryClient();
  const empleado = useEmpleado((s) => s.empleado);
  const [error, setError] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [ahora, setAhora] = useState(Date.now());

  const negocio = useQuery({ queryKey: ["negocio"], queryFn: fetchNegocioId });
  const negocioId = negocio.data ?? null;

  const comandas = useQuery({
    queryKey: ["comandas", negocioId],
    queryFn: () => fetchComandasActivas(negocioId!),
    enabled: !!negocioId,
    refetchInterval: 4000,
  });

  // Refresca los minutos transcurridos cada 30 segundos
  useEffect(() => {
    const id = setInterval(() => setAhora(Date.now()), 30000);
    return () => clearInterval(id);
  }, []);

  async function avanzar(c: Comanda, estado: EstadoComanda) {
    if (!negocioId || !empleado) return;
    setBusyId(c.id);
    setError(null);
    try {
      await avanzarComanda(
        negocioId,
        c.id,
        { id: empleado.id, pin: empleado.pin },
        estado,
      );
      qc.invalidateQueries({ queryKey: ["comandas", negocioId] });
      qc.invalidateQueries({ queryKey: ["abiertos", negocioId] });
    } catch (e) {
      setError(
        e instanceof Error ? e.message : "No se pudo actualizar la comanda",
      );
    } finally {
      setBusyId(null);
    }
  }

  const lista = comandas.data ?? [];
  const rol = empleado?.rol ?? "";

  return (
    <View style={{ flex: 1, backgroundColor: tema.fondo, paddingTop: compacto ? insets.top : 0, paddingBottom: compacto ? insets.bottom : 0 }}>
      {/* Barra superior */}
      <View
        style={{
          flexDirection: "row",
          alignItems: "center",
          justifyContent: "space-between",
          paddingHorizontal: 20,
          minHeight: 56,
          paddingVertical: 8,
          flexWrap: "wrap",
          gap: 8,
          borderBottomWidth: 1,
          borderColor: tema.borde,
        }}
      >
        <Pressable
          onPress={() => router.back()}
          style={({ pressed }) => ({
            flexDirection: "row",
            alignItems: "center",
            gap: 6,
            opacity: pressed ? 0.6 : 1,
          })}
        >
          <IconArrowLeft size={18} color={tema.textoSec} />
          <Text style={{ color: tema.textoSec, fontSize: 14 }}>Venta</Text>
        </Pressable>

        <Text style={{ color: tema.texto, fontSize: 15, fontWeight: "600" }}>
          Cocina
        </Text>

        <Text style={{ color: tema.textoMuted, fontSize: 13 }}>
          {lista.length} activa(s)
        </Text>
      </View>

      {error && (
        <View
          style={{
            margin: 16,
            marginBottom: 0,
            padding: 12,
            borderRadius: 10,
            backgroundColor: "#3A2A2C",
          }}
        >
          <Text style={{ color: tema.peligro, fontSize: 13 }}>{error}</Text>
        </View>
      )}

      {comandas.isLoading && (
        <View
          style={{ flex: 1, alignItems: "center", justifyContent: "center" }}
        >
          <ActivityIndicator color={tema.textoSec} />
        </View>
      )}

      {!comandas.isLoading && lista.length === 0 && (
        <View
          style={{
            flex: 1,
            alignItems: "center",
            justifyContent: "center",
            gap: 6,
          }}
        >
          <Text style={{ color: tema.textoSec, fontSize: 15 }}>
            Sin comandas
          </Text>
          <Text style={{ color: tema.textoMuted, fontSize: 13 }}>
            Aquí aparecen las comandas al enviarlas desde Venta
          </Text>
        </View>
      )}

      {lista.length > 0 && (
        <View style={{ flex: 1, flexDirection: compacto ? "column" : "row", gap: 12, padding: compacto ? 12 : 16 }}>
          {compacto && (
            <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 6 }}>
              {COLUMNAS.map(({ estado, titulo }) => (
                <Pressable key={estado} accessibilityRole="tab" accessibilityState={{ selected: estadoVisible === estado }}
                  onPress={() => setEstadoVisible(estado)} style={{ minHeight: 44, paddingHorizontal: 10, justifyContent: "center",
                    borderRadius: 8, backgroundColor: estadoVisible === estado ? tema.acentoSuave : tema.superficie }}>
                  <Text style={{ color: tema.texto }}>{titulo} · {lista.filter((c) => c.estado === estado).length}</Text>
                </Pressable>
              ))}
            </View>
          )}
          {COLUMNAS.filter((col) => !compacto || col.estado === estadoVisible).map((col) => {
            const items = lista.filter((c) => c.estado === col.estado);
            return (
              <View key={col.estado} style={{ flex: 1, gap: 12 }}>
                <View
                  style={{
                    flexDirection: "row",
                    alignItems: "center",
                    gap: 8,
                    paddingHorizontal: 4,
                  }}
                >
                  <View
                    style={{
                      width: 8,
                      height: 8,
                      borderRadius: 4,
                      backgroundColor: col.color,
                    }}
                  />
                  <Text
                    style={{
                      color: tema.textoSec,
                      fontSize: 13,
                      letterSpacing: 0.4,
                    }}
                  >
                    {col.titulo.toUpperCase()}
                  </Text>
                  <Text style={{ color: tema.textoMuted, fontSize: 13 }}>
                    {items.length}
                  </Text>
                </View>

                <ScrollView
                  style={{ flex: 1 }}
                  contentContainerStyle={{ gap: 12 }}
                >
                  {items.map((c) => {
                    const sig =
                      c.estado !== "entregada" ? SIGUIENTE[c.estado] : null;
                    const puede = !!sig && sig.roles.includes(rol);
                    return (
                      <Tarjeta
                        key={c.id}
                        c={c}
                        ahora={ahora}
                        accion={puede ? sig : null}
                        busy={busyId === c.id}
                        onAccion={() => sig && avanzar(c, sig.estado)}
                      />
                    );
                  })}
                  {items.length === 0 && (
                    <Text
                      style={{
                        color: tema.textoMuted,
                        fontSize: 13,
                        padding: 4,
                      }}
                    >
                      Nada aquí
                    </Text>
                  )}
                </ScrollView>
              </View>
            );
          })}
        </View>
      )}
    </View>
  );
}

function Tarjeta({
  c,
  ahora,
  accion,
  busy,
  onAccion,
}: {
  c: Comanda;
  ahora: number;
  accion: { texto: string; color: string } | null;
  busy: boolean;
  onAccion: () => void;
}) {
  const min = Math.max(
    0,
    Math.floor((ahora - new Date(c.enviadaAt).getTime()) / 60000),
  );
  const colorTiempo =
    min < 10 ? "#3FB27F" : min < 20 ? "#E0A030" : tema.peligro;
  const titulo = c.tipo === "mesa" ? `Mesa ${c.mesaNumero}` : "Para llevar";

  return (
    <Animated.View
      entering={FadeIn.duration(140)}
      style={{
        padding: 16,
        gap: 12,
        borderRadius: 16,
        backgroundColor: tema.superficie,
        borderWidth: 1,
        borderColor: tema.borde,
      }}
    >
      <View
        style={{
          flexDirection: "row",
          justifyContent: "space-between",
          alignItems: "flex-start",
        }}
      >
        <View style={{ gap: 2 }}>
          <Text style={{ color: tema.texto, fontSize: 18, fontWeight: "600" }}>
            {titulo}
          </Text>
          <Text style={{ color: tema.textoMuted, fontSize: 12 }}>
            Comanda #{c.numero}
          </Text>
        </View>
        <Text style={{ color: colorTiempo, fontSize: 15, fontWeight: "600" }}>
          {min} min
        </Text>
      </View>

      <View style={{ gap: 8 }}>
        {c.items.map((i, idx) => (
          <View
            key={idx}
            style={{
              flexDirection: "row",
              gap: 10,
              opacity: i.anulada ? 0.55 : 1,
            }}
          >
            <Text
              style={{
                color: tema.texto,
                fontSize: 16,
                fontWeight: "600",
                minWidth: 30,
                textDecorationLine: i.anulada ? "line-through" : "none",
              }}
            >
              {i.cantidad}×
            </Text>
            <View style={{ flex: 1, gap: 2 }}>
              <Text
                style={{
                  color: tema.texto,
                  fontSize: 15,
                  textDecorationLine: i.anulada ? "line-through" : "none",
                }}
              >
                {i.nombre}
              </Text>
              {i.anulada ? (
                <Text
                  style={{
                    color: tema.peligro,
                    fontSize: 12,
                    fontWeight: "600",
                  }}
                >
                  ANULADO{i.motivo ? ` · ${i.motivo}` : ""}
                </Text>
              ) : i.comentario ? (
                <Text style={{ color: "#E0A030", fontSize: 13 }}>
                  {i.comentario}
                </Text>
              ) : null}
            </View>
          </View>
        ))}
      </View>

      {accion && (
        <Pressable
          onPress={onAccion}
          disabled={busy}
          style={({ pressed }) => ({
            alignItems: "center",
            paddingVertical: 12,
            borderRadius: 10,
            backgroundColor: accion.color,
            opacity: busy ? 0.5 : pressed ? 0.9 : 1,
          })}
        >
          {busy ? (
            <ActivityIndicator color="#fff" />
          ) : (
            <Text style={{ color: "#fff", fontSize: 15, fontWeight: "500" }}>
              {accion.texto}
            </Text>
          )}
        </Pressable>
      )}
    </Animated.View>
  );
}
