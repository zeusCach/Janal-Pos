import { InvitacionDelivery } from "@/components/InvitacionDelivery";
import { LogoNegocio } from "@/components/LogoNegocio";
import { fetchLogoNegocio } from "@/features/catalogo/api";
import {
  crearEmpleado,
  fetchPersonal,
  resetearPin,
  type EmpleadoLista,
} from "@/features/empleados/api";
import type { Rol } from "@/features/empleados/sesion";
import { quitarLogo, subirLogo } from "@/features/negocio/logo";
import { useEsEscritorio } from "@/hooks/useAnchoPantalla";
import { supabase } from "@/lib/supabase";
import { tema } from "@/theme/tema";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import * as ImagePicker from "expo-image-picker";
import { useState } from "react";
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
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

const soloDigitos = (t: string) => t.replace(/\D/g, "").slice(0, 4);

type Props = {
  negocioId: string;
  dueno: { id: string; pin: string };
};

export function PersonalPanel({ negocioId, dueno }: Props) {
  const amplio = useEsEscritorio();
  const qc = useQueryClient();

  const nombreNegocio = useQuery({
    queryKey: ["negocio-nombre", negocioId],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("negocios")
        .select("nombre")
        .eq("id", negocioId)
        .single();
      if (error) throw error;
      return data.nombre as string;
    },
  });

  const logo = useQuery({
    queryKey: ["logo", negocioId],
    queryFn: () => fetchLogoNegocio(negocioId),
  });

  const personal = useQuery({
    queryKey: ["personal", negocioId],
    queryFn: () => fetchPersonal(negocioId),
    refetchInterval: 8000,
  });

  // Logo
  const [subiendoLogo, setSubiendoLogo] = useState(false);
  const [errLogo, setErrLogo] = useState<string | null>(null);

  // Alta
  const [nombre, setNombre] = useState("");
  const [rol, setRol] = useState<Rol>("servicio");
  const [pinNuevo, setPinNuevo] = useState("");
  const [busy, setBusy] = useState(false);
  const [aviso, setAviso] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  // Cambio de PIN
  const [cambiandoId, setCambiandoId] = useState<string | null>(null);
  const [pinCambio, setPinCambio] = useState("");

  function limpiar() {
    setError(null);
    setAviso(null);
  }

  async function cambiarLogo() {
    setErrLogo(null);
    const permiso = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!permiso.granted) {
      setErrLogo("Permite el acceso a tus fotos para elegir el logo");
      return;
    }

    const res = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ["images"],
      allowsEditing: true,
      aspect: [1, 1],
      quality: 0.8,
    });
    if (res.canceled || !res.assets[0]) return;

    const asset = res.assets[0];
    setSubiendoLogo(true);
    try {
      const blob = await (await fetch(asset.uri)).blob();
      const ext = (asset.uri.split(".").pop() ?? "png").toLowerCase();
      await subirLogo(negocioId, dueno, blob, ext);
      qc.invalidateQueries({ queryKey: ["logo", negocioId] });
      qc.invalidateQueries({ queryKey: ["negocio-logo", negocioId] });
    } catch (e) {
      setErrLogo(e instanceof Error ? e.message : "No se pudo subir el logo");
    } finally {
      setSubiendoLogo(false);
    }
  }

  async function quitarElLogo() {
    setErrLogo(null);
    try {
      await quitarLogo(negocioId, dueno);
      qc.invalidateQueries({ queryKey: ["logo", negocioId] });
      qc.invalidateQueries({ queryKey: ["negocio-logo", negocioId] });
    } catch (e) {
      setErrLogo(e instanceof Error ? e.message : "No se pudo quitar el logo");
    }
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
      setAviso(`${nombre.trim()} agregado`);
      setNombre("");
      setPinNuevo("");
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
  const pinValido = pinNuevo.length === 4;

  return (
    <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ gap: 24, paddingBottom: 40 }}>
      <InvitacionDelivery negocioId={negocioId} dueno={dueno} />
      {/* ================= LOGO ================= */}
      <View style={{ gap: 12 }}>
        <Text
          style={{ color: tema.textoSec, fontSize: 13, letterSpacing: 0.4 }}
        >
          LOGO
        </Text>

        <View
          style={{
            flexDirection: "row",
            alignItems: "center",
            gap: 20,
            padding: 18,
            borderRadius: 18,
            backgroundColor: tema.superficie,
            borderWidth: 1,
            borderColor: tema.borde,
          }}
        >
          <LogoNegocio
            url={logo.data}
            nombre={nombreNegocio.data ?? ""}
            tamano={96}
          />

          <View style={{ flex: 1, gap: 10 }}>
            <Text
              style={{ color: tema.texto, fontSize: 16, fontWeight: "600" }}
            >
              Logo del negocio
            </Text>
            <Text style={{ color: tema.textoSec, fontSize: 13 }}>
              Se muestra en el acceso y en el comandero móvil.
            </Text>

            <View style={{ flexDirection: "row", gap: 8 }}>
              <Pressable
                onPress={cambiarLogo}
                disabled={subiendoLogo}
                style={({ pressed }) => ({
                  paddingVertical: 10,
                  paddingHorizontal: 16,
                  borderRadius: 10,
                  backgroundColor: tema.acento,
                  opacity: subiendoLogo ? 0.5 : pressed ? 0.9 : 1,
                })}
              >
                <Text
                  style={{ color: "#fff", fontSize: 14, fontWeight: "500" }}
                >
                  {subiendoLogo
                    ? "Subiendo…"
                    : logo.data
                      ? "Cambiar"
                      : "Subir logo"}
                </Text>
              </Pressable>

              {logo.data && (
                <Pressable
                  onPress={quitarElLogo}
                  style={({ pressed }) => ({
                    paddingVertical: 10,
                    paddingHorizontal: 16,
                    borderRadius: 10,
                    borderWidth: 1,
                    borderColor: tema.borde,
                    opacity: pressed ? 0.7 : 1,
                  })}
                >
                  <Text style={{ color: tema.textoSec, fontSize: 14 }}>
                    Quitar
                  </Text>
                </Pressable>
              )}
            </View>

            {errLogo && (
              <Text style={{ color: tema.peligro, fontSize: 13 }}>
                {errLogo}
              </Text>
            )}
          </View>
        </View>
      </View>

      {/* ================= PERSONAL ================= */}
      <View style={{ flexDirection: amplio ? "row" : "column", gap: 20, alignItems: amplio ? "flex-start" : "stretch" }}>
        {/* Lista */}
        <View style={{ flex: amplio ? 1 : undefined, gap: 10 }}>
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
                    style={{
                      flexDirection: "row",
                      alignItems: "center",
                      gap: 6,
                    }}
                  >
                    <View
                      style={{
                        width: 7,
                        height: 7,
                        borderRadius: 4,
                        backgroundColor: e.en_turno
                          ? "#3FB27F"
                          : tema.textoMuted,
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
                    style={{
                      paddingHorizontal: 14,
                      paddingBottom: 14,
                      gap: 10,
                    }}
                  >
                    <Text style={{ color: tema.textoSec, fontSize: 12 }}>
                      Nuevo PIN para {e.nombre}
                    </Text>
                    <View style={{ flexDirection: "row", gap: 8 }}>
                      <TextInput
                        keyboardType="number-pad"
                        secureTextEntry
                        placeholder="4 dígitos"
                        placeholderTextColor={tema.textoMuted}
                        value={pinCambio}
                        onChangeText={(t) => setPinCambio(soloDigitos(t))}
                        style={{
                          flex: 1,
                          height: 44,
                          borderRadius: 10,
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
                          borderRadius: 10,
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
            width: amplio ? 340 : "100%",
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
            secureTextEntry
            placeholder="PIN de 4 dígitos"
            placeholderTextColor={tema.textoMuted}
            value={pinNuevo}
            onChangeText={(t) => setPinNuevo(soloDigitos(t))}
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
            disabled={busy || !pinValido || !nombre.trim()}
            style={({ pressed }) => ({
              alignItems: "center",
              paddingVertical: 14,
              borderRadius: 12,
              backgroundColor: tema.acento,
              opacity:
                busy || !pinValido || !nombre.trim() ? 0.4 : pressed ? 0.9 : 1,
            })}
          >
            {busy && !cambiandoId ? (
              <ActivityIndicator color="#fff" />
            ) : (
              <Text style={{ color: "#fff", fontSize: 15, fontWeight: "500" }}>
                Agregar
              </Text>
            )}
          </Pressable>
        </View>
      </View>
    </ScrollView>
  );
}
