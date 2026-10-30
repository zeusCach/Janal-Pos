import { LogoNegocio } from "@/components/LogoNegocio";
import { PinPad } from "@/components/PinPad";
import { TarjetaEmpleado } from "@/components/TarjetaEmpleado";
import { fetchLogoNegocio, fetchNegocioId } from "@/features/catalogo/api";
import {
  abrirCaja,
  cerrarTurnoPin,
  fetchCaja,
  fetchEmpleados,
  identificarPin,
  registrarTurno,
  type ResumenCierre,
} from "@/features/empleados/api";
import { useEmpleado, type Rol } from "@/features/empleados/sesion";
import { useEsEscritorio, useEsMovil } from "@/hooks/useAnchoPantalla";
import { supabase } from "@/lib/supabase";
import { tema } from "@/theme/tema";
import { IconLogin, IconLogout } from "@tabler/icons-react-native";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useRouter } from "expo-router";
import { useEffect, useState, type ReactNode } from "react";
import {
  ActivityIndicator,
  Pressable,
  Text,
  TextInput,
  View,
} from "react-native";
import Animated, { FadeIn } from "react-native-reanimated";

type Identidad = {
  id: string;
  nombre: string;
  rol: Rol;
  en_turno: boolean;
  pin: string;
};

type Cierre = { id: string; nombre: string; rol: Rol };

function Reloj() {
  const [ahora, setAhora] = useState(new Date());
  useEffect(() => {
    const id = setInterval(() => setAhora(new Date()), 15000);
    return () => clearInterval(id);
  }, []);
  return (
    <Text style={{ color: tema.texto, fontSize: 15, fontWeight: "500" }}>
      {ahora.toLocaleTimeString("es-MX", {
        hour: "numeric",
        minute: "2-digit",
      })}
    </Text>
  );
}

function Boton({
  texto,
  color,
  onPress,
  disabled,
  children,
}: {
  texto: string;
  color: string;
  onPress: () => void;
  disabled?: boolean;
  children?: ReactNode;
}) {
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      style={({ pressed }) => ({
        width: "100%",
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "center",
        gap: 8,
        paddingVertical: 15,
        borderRadius: 14,
        backgroundColor: color,
        opacity: disabled ? 0.5 : pressed ? 0.9 : 1,
        transform: [{ scale: pressed ? 0.985 : 1 }],
      })}
    >
      {children}
      <Text style={{ color: "#fff", fontSize: 16, fontWeight: "500" }}>
        {texto}
      </Text>
    </Pressable>
  );
}

function Encabezado({ texto, cantidad }: { texto: string; cantidad?: number }) {
  return (
    <View style={{ flexDirection: "row", alignItems: "center", gap: 10 }}>
      <Text style={{ color: tema.textoSec, fontSize: 13, letterSpacing: 0.4 }}>
        {texto}
      </Text>
      {cantidad !== undefined && cantidad > 0 && (
        <View
          style={{
            minWidth: 22,
            paddingHorizontal: 7,
            paddingVertical: 2,
            borderRadius: 11,
            alignItems: "center",
            backgroundColor: "#1F9D5533",
          }}
        >
          <Text style={{ color: "#3FB27F", fontSize: 12, fontWeight: "600" }}>
            {cantidad}
          </Text>
        </View>
      )}
    </View>
  );
}

export default function Acceso() {
  const router = useRouter();
  const qc = useQueryClient();
  const entrar = useEmpleado((s) => s.entrar);
  const esMovil = useEsMovil();
  const esEscritorio = useEsEscritorio();

  const [identificado, setIdentificado] = useState<Identidad | null>(null);
  const [cerrando, setCerrando] = useState<Cierre | null>(null);
  const [pinCierre, setPinCierre] = useState<string | null>(null);
  const [pendientes, setPendientes] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [verificando, setVerificando] = useState(false);
  const [abriendo, setAbriendo] = useState(false);
  const [fondoTxt, setFondoTxt] = useState("");

  const negocio = useQuery({ queryKey: ["negocio"], queryFn: fetchNegocioId });
  const negocioId = negocio.data ?? null;

  const nombreNegocio = useQuery({
    queryKey: ["negocio-nombre", negocioId],
    enabled: !!negocioId,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("negocios")
        .select("nombre")
        .eq("id", negocioId!)
        .single();
      if (error) throw error;
      return data.nombre as string;
    },
  });

  const logo = useQuery({
    queryKey: ["negocio-logo", negocioId],
    queryFn: () => fetchLogoNegocio(negocioId!),
    enabled: !!negocioId,
  });

  // En celular no se listan turnos: solo se identifica y se entra
  const lista = useQuery({
    queryKey: ["empleados", negocioId],
    queryFn: () => fetchEmpleados(negocioId!),
    enabled: !!negocioId && !esMovil,
    refetchInterval: 5000,
  });

  const caja = useQuery({
    queryKey: ["caja", negocioId],
    queryFn: () => fetchCaja(negocioId!),
    enabled: !!negocioId && !esMovil,
    refetchInterval: 5000,
    select: (d) => ({ abierta: d.abierta }),
  });

  const enTurno = (lista.data ?? []).filter((e) => e.en_turno);
  const cajaAbierta = !!caja.data?.abierta;
  const otrosEnTurno = cerrando
    ? enTurno.filter((e) => e.id !== cerrando.id)
    : [];

  function entrarAlPos(p: Identidad) {
    entrar({ id: p.id, nombre: p.nombre, rol: p.rol, pin: p.pin });
    router.replace(esMovil ? ("/comandero" as never) : "/");
  }

  async function identificar(pin: string) {
    if (!negocioId) return;
    setVerificando(true);
    setError(null);
    try {
      const r = await identificarPin(negocioId, pin);
      if (!r.ok || !r.empleado_id || !r.nombre || !r.rol) {
        setError(r.error ?? "PIN incorrecto");
        return;
      }
      const persona: Identidad = {
        id: r.empleado_id,
        nombre: r.nombre,
        rol: r.rol,
        en_turno: !!r.en_turno,
        pin,
      };

      // Celular: solo entra con turno abierto. Abrir o cerrar turno se hace en caja o en la tableta.
      if (esMovil) {
        if (!persona.en_turno) {
          setError("Tu turno no está abierto. Pide a caja que lo abra.");
          return;
        }
        entrarAlPos(persona);
        return;
      }

      if (persona.en_turno) {
        entrarAlPos(persona);
        return;
      }
      setIdentificado(persona);
    } catch {
      setError("No se pudo verificar. Revisa la conexión.");
    } finally {
      setVerificando(false);
    }
  }

  async function cerrarConPin(pin: string, transferirA?: string) {
    if (!cerrando || !negocioId) return;
    setVerificando(true);
    setError(null);
    try {
      const r = await cerrarTurnoPin(negocioId, cerrando.id, pin, transferirA);
      if (!r.ok) {
        if (r.codigo === "mesas_abiertas") {
          setPinCierre(pin);
          setPendientes(r.pendientes ?? 0);
        }
        setError(r.error ?? "PIN incorrecto");
        return;
      }
      setCerrando(null);
      setPinCierre(null);
      setPendientes(0);
      setResumen(r);
      qc.invalidateQueries({ queryKey: ["empleados"] });
      qc.invalidateQueries({ queryKey: ["turno"] });
      qc.invalidateQueries({ queryKey: ["abiertos"] });
    } catch {
      setError("No se pudo cerrar el turno. Revisa la conexión.");
    } finally {
      setVerificando(false);
    }
  }

  const [resumen, setResumen] = useState<ResumenCierre | null>(null);

  function manejarPin(pin: string) {
    return cerrando ? cerrarConPin(pin) : identificar(pin);
  }

  function toggleCierre(e: { id: string; nombre: string; rol: Rol }) {
    setError(null);
    setPinCierre(null);
    setPendientes(0);
    if (cerrando?.id === e.id) {
      setCerrando(null);
      return;
    }
    setCerrando({ id: e.id, nombre: e.nombre, rol: e.rol });
  }

  async function abrirTurnoYEntrar() {
    if (!identificado || !negocioId) return;
    const esDueno = identificado.rol === "dueno";
    const abrirLaCaja = esDueno && !cajaAbierta;
    const fondo = Number(fondoTxt);

    if (
      abrirLaCaja &&
      (fondoTxt.trim() === "" || Number.isNaN(fondo) || fondo < 0)
    ) {
      setError("Escribe el fondo con el que abres la caja");
      return;
    }

    setAbriendo(true);
    setError(null);
    try {
      if (abrirLaCaja) {
        const c = await abrirCaja(
          negocioId,
          identificado.id,
          identificado.pin,
          fondo,
        );
        if (!c.ok) {
          setError(c.error ?? "No se pudo abrir la caja");
          return;
        }
        qc.invalidateQueries({ queryKey: ["caja"] });
      }
      const t = await registrarTurno(
        negocioId,
        identificado.id,
        identificado.pin,
        "entrar",
      );
      if (!t.ok) {
        setError(t.error ?? "No se pudo abrir el turno");
        return;
      }
      qc.invalidateQueries({ queryKey: ["empleados"] });
      entrarAlPos({ ...identificado, en_turno: true });
    } catch {
      setError("Sin conexión. Intenta de nuevo.");
    } finally {
      setAbriendo(false);
    }
  }

  function cambiarUsuario() {
    setIdentificado(null);
    setFondoTxt("");
    setError(null);
  }

  if (resumen) {
    return (
      <View
        style={{
          flex: 1,
          backgroundColor: tema.fondo,
          alignItems: "center",
          justifyContent: "center",
          gap: 20,
          padding: 24,
        }}
      >
        <Text style={{ color: tema.textoSec, fontSize: 15 }}>
          Turno cerrado
        </Text>
        <Text style={{ color: tema.texto, fontSize: 28, fontWeight: "600" }}>
          {resumen.nombre}
        </Text>
        <Pressable
          onPress={() => setResumen(null)}
          style={{
            width: "100%",
            maxWidth: 360,
            padding: 16,
            borderRadius: 14,
            alignItems: "center",
            backgroundColor: tema.acento,
          }}
        >
          <Text style={{ color: "#fff", fontSize: 16, fontWeight: "500" }}>
            Listo
          </Text>
        </Pressable>
      </View>
    );
  }

  const esDueno = identificado?.rol === "dueno";

  // ---------- Celular: solo PIN, sin listas ni cierre ----------
  if (esMovil) {
    return (
      <View
        style={{
          flex: 1,
          backgroundColor: tema.fondo,
          paddingHorizontal: 20,
          paddingTop: 40,
          paddingBottom: 24,
          alignItems: "center",
          justifyContent: "center",
          gap: 18,
        }}
      >
        <LogoNegocio
          url={logo.data}
          nombre={nombreNegocio.data ?? ""}
          tamano={84}
        />
        <Text style={{ color: tema.texto, fontSize: 17, fontWeight: "600" }}>
          {nombreNegocio.data ?? ""}
        </Text>
        <Text style={{ color: tema.textoSec, fontSize: 14, marginBottom: 6 }}>
          Ingresa tu PIN
        </Text>
        <PinPad onCompletar={identificar} error={error} />
        {verificando && <ActivityIndicator color={tema.textoSec} />}
      </View>
    );
  }

  // ---------- Tableta y escritorio ----------
  return (
    <View
      style={{
        flex: 1,
        backgroundColor: tema.fondo,
        paddingHorizontal: esEscritorio ? 40 : 24,
        paddingVertical: 20,
      }}
    >
      <View
        style={{
          flexDirection: "row",
          alignItems: "center",
          justifyContent: "space-between",
        }}
      >
        <Pressable
          onPress={() => supabase.auth.signOut()}
          style={({ pressed }) => ({
            flexDirection: "row",
            alignItems: "center",
            gap: 8,
            paddingVertical: 10,
            paddingHorizontal: 16,
            borderRadius: 12,
            backgroundColor: tema.superficie,
            opacity: pressed ? 0.7 : 1,
          })}
        >
          <IconLogout size={16} color={tema.textoSec} />
          <Text style={{ color: tema.textoSec, fontSize: 14 }}>
            Cerrar sesión
          </Text>
        </Pressable>

        <Text style={{ color: tema.texto, fontSize: 16, fontWeight: "600" }}>
          {nombreNegocio.data ?? ""}
        </Text>

        <Reloj />
      </View>

      <View
        style={{
          flex: 1,
          flexDirection: esEscritorio ? "row" : "column",
          alignItems: "center",
          justifyContent: "center",
          gap: esEscritorio ? 96 : 32,
        }}
      >
        <View style={{ width: 320, alignItems: "center", gap: 20 }}>
          <LogoNegocio
            url={logo.data}
            nombre={nombreNegocio.data ?? ""}
            tamano={88}
          />
          <View style={{ alignItems: "center", gap: 6 }}>
            <Text
              style={{ color: tema.texto, fontSize: 20, fontWeight: "600" }}
            >
              {cerrando ? "Cerrar turno" : "Ingresa tu PIN"}
            </Text>
            {cerrando && (
              <Text style={{ color: tema.peligro, fontSize: 15 }}>
                {cerrando.nombre}
              </Text>
            )}
          </View>
          <PinPad
            key={cerrando?.id ?? "entrada"}
            onCompletar={manejarPin}
            error={identificado ? null : error}
          />
          {verificando && <ActivityIndicator color={tema.textoSec} />}
        </View>

        <View style={{ width: 360, gap: 12 }}>
          {identificado ? (
            <Animated.View entering={FadeIn.duration(180)} style={{ gap: 16 }}>
              <Encabezado texto="Confirmar entrada" />

              {esDueno && !cajaAbierta && (
                <TextInput
                  keyboardType="decimal-pad"
                  placeholder="Fondo inicial de la caja"
                  placeholderTextColor={tema.textoMuted}
                  value={fondoTxt}
                  onChangeText={setFondoTxt}
                  style={{
                    padding: 14,
                    borderRadius: 14,
                    fontSize: 16,
                    color: tema.texto,
                    backgroundColor: tema.superficie,
                    borderWidth: 1,
                    borderColor: tema.borde,
                  }}
                />
              )}

              {!esDueno && !cajaAbierta && (
                <Text style={{ color: tema.textoMuted, fontSize: 14 }}>
                  La caja está cerrada. El dueño la abre al iniciar turno.
                </Text>
              )}

              <Boton
                texto={
                  esDueno && !cajaAbierta
                    ? "Abrir caja y entrar"
                    : "Abrir turno y entrar"
                }
                color={tema.acento}
                onPress={abrirTurnoYEntrar}
                disabled={abriendo}
              >
                {abriendo ? (
                  <ActivityIndicator color="#fff" />
                ) : (
                  <IconLogin size={18} color="#fff" />
                )}
              </Boton>

              {error && (
                <Text style={{ color: tema.peligro, fontSize: 14 }}>
                  {error}
                </Text>
              )}

              <Pressable
                onPress={cambiarUsuario}
                style={{ alignSelf: "center", padding: 8 }}
              >
                <Text style={{ color: tema.textoSec, fontSize: 14 }}>
                  Cambiar de usuario
                </Text>
              </Pressable>
            </Animated.View>
          ) : (
            <View style={{ gap: 12 }}>
              <Encabezado
                texto={
                  cerrando
                    ? "Toca tu nombre otra vez para cancelar"
                    : "En turno"
                }
                cantidad={cerrando ? undefined : enTurno.length}
              />

              {cerrando && pendientes > 0 && pinCierre && (
                <Animated.View
                  entering={FadeIn.duration(180)}
                  style={{
                    gap: 10,
                    padding: 16,
                    borderRadius: 16,
                    backgroundColor: tema.superficie,
                  }}
                >
                  <Text style={{ color: tema.peligro, fontSize: 14 }}>
                    Tienes {pendientes} pedido(s) abierto(s). Pásalos a alguien
                    en turno:
                  </Text>
                  {otrosEnTurno.length === 0 && (
                    <Text style={{ color: tema.textoMuted, fontSize: 14 }}>
                      No hay nadie más en turno. Cierra o cobra los pedidos
                      antes de salir.
                    </Text>
                  )}
                  {otrosEnTurno.map((e) => (
                    <Pressable
                      key={e.id}
                      onPress={() => cerrarConPin(pinCierre, e.id)}
                      style={({ pressed }) => ({
                        padding: 14,
                        borderRadius: 12,
                        alignItems: "center",
                        backgroundColor: tema.acento,
                        opacity: pressed ? 0.9 : 1,
                      })}
                    >
                      <Text
                        style={{
                          color: "#fff",
                          fontSize: 15,
                          fontWeight: "500",
                        }}
                      >
                        Pasar a {e.nombre}
                      </Text>
                    </Pressable>
                  ))}
                </Animated.View>
              )}

              {lista.isLoading && <ActivityIndicator color={tema.textoSec} />}

              {!lista.isLoading && enTurno.length === 0 && (
                <Text style={{ color: tema.textoMuted, fontSize: 15 }}>
                  Nadie está en turno. Ingresa tu PIN para abrir turno.
                </Text>
              )}

              {enTurno.map((e) => (
                <TarjetaEmpleado
                  key={e.id}
                  nombre={e.nombre}
                  rol={e.rol}
                  enTurno
                  cerrar={cerrando?.id === e.id}
                  onPress={() => toggleCierre(e)}
                />
              ))}
            </View>
          )}
        </View>
      </View>
    </View>
  );
}
