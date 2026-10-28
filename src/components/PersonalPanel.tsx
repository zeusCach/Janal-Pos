import {
    crearEmpleado,
    fetchPersonal,
    resetearPin,
    type EmpleadoLista,
} from "@/features/empleados/api";
import type { Rol } from "@/features/empleados/sesion";
import { tema } from "@/theme/tema";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import {
    ActivityIndicator,
    Pressable,
    Text,
    TextInput,
    View,
} from "react-native";
import Animated, { FadeIn } from "react-native-reanimated";

const ROLES: { id: Rol; texto: string; color: string }[] = [
  { id: "servicio", texto: "Servicio", color: "#E0A030" },
  { id: "cocinero", texto: "Cocina", color: "#D85A30" },
  { id: "dueno", texto: "Dueño", color: "#4A8FD9" },
];

const ROL_TEXTO: Record<Rol, string> = {
  dueno: "Dueño",
  servicio: "Servicio",
  cocinero: "Cocina",
};

type Props = {
  negocioId: string;
  dueno: { id: string; pin: string };
};

export function PersonalPanel({ negocioId, dueno }: Props) {
  const qc = useQueryClient();

  const personal = useQuery({
    queryKey: ["personal", negocioId],
    queryFn: () => fetchPersonal(negocioId),
    refetchInterval: 8000,
  });

  const [nombre, setNombre] = useState("");
  const [rol, setRol] = useState<Rol>("servicio");
  const [pinNuevo, setPinNuevo] = useState("");
  const [busy, setBusy] = useState(false);
  const [aviso, setAviso] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const [cambiandoId, setCambiandoId] = useState<string | null>(null);
  const [pinCambio, setPinCambio] = useState("");

  function limpiar() {
    setError(null);
    setAviso(null);
  }

  async function alta() {
    limpiar();
    if (!nombre.trim()) return setError("Escribe el nombre");
    if (!/^[0-9]{4}$/.test(pinNuevo))
      return setError("El PIN debe tener 4 dígitos");

    setBusy(true);
    try {
      const r = await crearEmpleado(negocioId, dueno, {
        nombre: nombre.trim(),
        rol,
        pin: pinNuevo,
      });
      if (!r.ok) return setError(r.error ?? "No se pudo crear el empleado");
      setNombre("");
      setPinNuevo("");
      setAviso(`${nombre.trim()} agregado`);
      qc.invalidateQueries({ queryKey: ["personal"] });
      qc.invalidateQueries({ queryKey: ["empleados"] });
    } catch (e) {
      setError(e instanceof Error ? e.message : "Sin conexión");
    } finally {
      setBusy(false);
    }
  }

  async function guardarPin(e: EmpleadoLista) {
    limpiar();
    if (!/^[0-9]{4}$/.test(pinCambio))
      return setError("El PIN debe tener 4 dígitos");

    setBusy(true);
    try {
      const r = await resetearPin(negocioId, dueno, e.id, pinCambio);
      if (!r.ok) return setError(r.error ?? "No se pudo cambiar el PIN");
      setCambiandoId(null);
      setPinCambio("");
      setAviso(`PIN de ${e.nombre} actualizado`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Sin conexión");
    } finally {
      setBusy(false);
    }
  }

  const lista = personal.data ?? [];

  return (
    <View style={{ flexDirection: "row", gap: 20, alignItems: "flex-start" }}>
      {/* Lista */}
      <View style={{ flex: 1, gap: 10 }}>
        <Text
          style={{ color: tema.textoSec, fontSize: 13, letterSpacing: 0.4 }}
        >
          PERSONAL ({lista.length})
        </Text>

        {personal.isLoading && <ActivityIndicator color={tema.textoSec} />}

        {lista.map((e) => {
          const abierto = cambiandoId === e.id;
          return (
            <Animated.View
              key={e.id}
              entering={FadeIn.duration(120)}
              style={{
                borderRadius: 14,
                backgroundColor: tema.superficie,
                borderWidth: 1,
                borderColor: tema.borde,
                overflow: "hidden",
              }}
            >
              <Pressable
                onPress={() => {
                  limpiar();
                  setPinCambio("");
                  setCambiandoId(abierto ? null : e.id);
                }}
                style={({ pressed }) => ({
                  flexDirection: "row",
                  alignItems: "center",
                  gap: 12,
                  padding: 14,
                  opacity: pressed ? 0.8 : 1,
                })}
              >
                <View style={{ flex: 1, gap: 2 }}>
                  <Text
                    style={{
                      color: tema.texto,
                      fontSize: 15,
                      fontWeight: "600",
                    }}
                  >
                    {e.nombre}
                  </Text>
                  <Text style={{ color: tema.textoSec, fontSize: 12 }}>
                    {ROL_TEXTO[e.rol]}
                  </Text>
                </View>
                <View
                  style={{ flexDirection: "row", alignItems: "center", gap: 6 }}
                >
                  <View
                    style={{
                      width: 7,
                      height: 7,
                      borderRadius: 4,
                      backgroundColor: e.en_turno ? "#3FB27F" : tema.textoMuted,
                    }}
                  />
                  <Text
                    style={{
                      color: e.en_turno ? "#3FB27F" : tema.textoMuted,
                      fontSize: 12,
                    }}
                  >
                    {e.en_turno ? "En turno" : "Sin turno"}
                  </Text>
                </View>
              </Pressable>

              {abierto && (
                <View
                  style={{ paddingHorizontal: 14, paddingBottom: 14, gap: 10 }}
                >
                  <Text style={{ color: tema.textoSec, fontSize: 12 }}>
                    Nuevo PIN para {e.nombre}
                  </Text>
                  <View style={{ flexDirection: "row", gap: 8 }}>
                    <TextInput
                      keyboardType="number-pad"
                      maxLength={4}
                      secureTextEntry
                      placeholder="4 dígitos"
                      placeholderTextColor={tema.textoMuted}
                      value={pinCambio}
                      onChangeText={(t) =>
                        setPinCambio(t.replace(/\D/g, "").slice(0, 4))
                      }
                      style={{
                        flex: 1,
                        borderRadius: 8,
                        paddingVertical: 10,
                        paddingHorizontal: 12,
                        fontSize: 16,
                        color: tema.texto,
                        backgroundColor: tema.fondo,
                        letterSpacing: 4,
                      }}
                    />
                    <Pressable
                      onPress={() => guardarPin(e)}
                      disabled={busy || pinCambio.length !== 4}
                      style={({ pressed }) => ({
                        paddingHorizontal: 16,
                        justifyContent: "center",
                        borderRadius: 8,
                        backgroundColor: tema.acento,
                        opacity:
                          busy || pinCambio.length !== 4
                            ? 0.4
                            : pressed
                              ? 0.9
                              : 1,
                      })}
                    >
                      <Text
                        style={{
                          color: "#fff",
                          fontSize: 14,
                          fontWeight: "500",
                        }}
                      >
                        Guardar
                      </Text>
                    </Pressable>
                  </View>
                </View>
              )}
            </Animated.View>
          );
        })}
      </View>

      {/* Alta */}
      <View
        style={{
          width: 340,
          gap: 14,
          padding: 18,
          borderRadius: 18,
          backgroundColor: tema.superficie,
          borderWidth: 1,
          borderColor: tema.borde,
        }}
      >
        <Text style={{ color: tema.texto, fontSize: 16, fontWeight: "600" }}>
          Agregar persona
        </Text>

        <TextInput
          placeholder="Nombre"
          placeholderTextColor={tema.textoMuted}
          value={nombre}
          onChangeText={setNombre}
          style={{
            borderRadius: 10,
            padding: 12,
            fontSize: 15,
            color: tema.texto,
            backgroundColor: tema.fondo,
            borderWidth: 1,
            borderColor: tema.borde,
          }}
        />

        <View style={{ flexDirection: "row", gap: 6 }}>
          {ROLES.map((r) => {
            const activo = rol === r.id;
            return (
              <Pressable
                key={r.id}
                onPress={() => setRol(r.id)}
                style={{
                  flex: 1,
                  alignItems: "center",
                  paddingVertical: 9,
                  borderRadius: 10,
                  backgroundColor: activo ? r.color : tema.superficie2,
                }}
              >
                <Text
                  style={{
                    color: activo ? "#fff" : tema.textoSec,
                    fontSize: 13,
                    fontWeight: "500",
                  }}
                >
                  {r.texto}
                </Text>
              </Pressable>
            );
          })}
        </View>

        <TextInput
          keyboardType="number-pad"
          maxLength={4}
          secureTextEntry
          placeholder="PIN de 4 dígitos"
          placeholderTextColor={tema.textoMuted}
          value={pinNuevo}
          onChangeText={(t) => setPinNuevo(t.replace(/\D/g, "").slice(0, 4))}
          style={{
            borderRadius: 10,
            padding: 12,
            fontSize: 16,
            color: tema.texto,
            backgroundColor: tema.fondo,
            borderWidth: 1,
            borderColor: tema.borde,
            letterSpacing: 4,
          }}
        />

        {error && (
          <Text style={{ color: tema.peligro, fontSize: 13 }}>{error}</Text>
        )}
        {aviso && (
          <Text style={{ color: "#3FB27F", fontSize: 13 }}>{aviso}</Text>
        )}

        <Pressable
          onPress={alta}
          disabled={busy}
          style={({ pressed }) => ({
            alignItems: "center",
            paddingVertical: 14,
            borderRadius: 12,
            backgroundColor: tema.acento,
            opacity: busy ? 0.5 : pressed ? 0.9 : 1,
          })}
        >
          {busy ? (
            <ActivityIndicator color="#fff" />
          ) : (
            <Text style={{ color: "#fff", fontSize: 15, fontWeight: "500" }}>
              Agregar
            </Text>
          )}
        </Pressable>
      </View>
    </View>
  );
}
