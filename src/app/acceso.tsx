import { PinPad } from "@/components/PinPad";
import { TarjetaEmpleado } from "@/components/TarjetaEmpleado";
import { fetchNegocioId } from "@/features/catalogo/api";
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

function Stat({
  etiqueta,
  valor,
  color,
}: {
  etiqueta: string;
  valor: string;
  color?: string;
}) {
  return (
    <View
      style={{
        width: 170,
        padding: 18,
        gap: 6,
        borderRadius: 18,
        backgroundColor: tema.superficie,
      }}
    >
      <Text style={{ color: tema.textoSec, fontSize: 13 }}>{etiqueta}</Text>
      <Text
        style={{ color: color ?? tema.texto, fontSize: 22, fontWeight: "600" }}
      >
        {valor}
      </Text>
    </View>
  );
}

function Fila({ etiqueta, valor }: { etiqueta: string; valor: string }) {
  return (
    <View style={{ flexDirection: "row", justifyContent: "space-between" }}>
      <Text style={{ color: tema.textoSec, fontSize: 15 }}>{etiqueta}</Text>
      <Text style={{ color: tema.texto, fontSize: 15 }}>{valor}</Text>
    </View>
  );
}

function ResumenView({
  r,
  onListo,
}: {
  r: ResumenCierre;
  onListo: () => void;
}) {
  const dinero = (n?: number) => `$${Number(n ?? 0).toFixed(2)}`;
  const minutos = r.minutos ?? 0;
  const horas = `${Math.floor(minutos / 60)} h ${minutos % 60} min`;
  const esCocina = r.rol === "cocinero";

  return (
    <Animated.View
      entering={FadeIn.duration(220)}
      style={{
        flex: 1,
        backgroundColor: tema.fondo,
        alignItems: "center",
        justifyContent: "center",
        gap: 28,
        padding: 32,
      }}
    >
      <Text style={{ color: tema.textoSec, fontSize: 15 }}>Turno cerrado</Text>
      <Text style={{ color: tema.texto, fontSize: 32, fontWeight: "600" }}>
        {r.nombre}
      </Text>

      <View style={{ flexDirection: "row", gap: 16 }}>
        {!esCocina && <Stat etiqueta="Ventas" valor={String(r.ventas ?? 0)} />}
        {!esCocina && (
          <Stat etiqueta="Total vendido" valor={dinero(r.total_vendido)} />
        )}
        {!esCocina && (
          <Stat
            etiqueta="Propinas"
            valor={dinero(r.propinas)}
            color="#3FB27F"
          />
        )}
        <Stat etiqueta="Horas trabajadas" valor={horas} />
      </View>

      {!esCocina && (
        <View
          style={{
            width: 560,
            padding: 18,
            gap: 10,
            borderRadius: 18,
            backgroundColor: tema.superficie,
          }}
        >
          <Fila etiqueta="Efectivo" valor={dinero(r.efectivo)} />
          <Fila etiqueta="Tarjeta" valor={dinero(r.tarjeta)} />
          <Fila etiqueta="Transferencia" valor={dinero(r.transferencia)} />
          {!!r.transferidos && (
            <Fila
              etiqueta="Pedidos pasados a otro turno"
              valor={String(r.transferidos)}
            />
          )}
        </View>
      )}

      <Pressable
        onPress={onListo}
        style={{
          width: 360,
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
    </Animated.View>
  );
}

export default function Acceso() {
  const router = useRouter();
  const qc = useQueryClient();
  const entrar = useEmpleado((s) => s.entrar);

  const [identificado, setIdentificado] = useState<Identidad | null>(null);
  const [cerrando, setCerrando] = useState<Cierre | null>(null);
  const [pinCierre, setPinCierre] = useState<string | null>(null);
  const [pendientes, setPendientes] = useState(0);
  const [resumen, setResumen] = useState<ResumenCierre | null>(null);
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

  const lista = useQuery({
    queryKey: ["empleados", negocioId],
    queryFn: () => fetchEmpleados(negocioId!),
    enabled: !!negocioId,
    refetchInterval: 5000,
  });

  const caja = useQuery({
    queryKey: ["caja", negocioId],
    queryFn: () => fetchCaja(negocioId!),
    enabled: !!negocioId,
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
    router.replace("/");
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

  function manejarPin(pin: string) {
    return cerrando ? cerrarConPin(pin) : identificar(pin);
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

  function cancelarCierre() {
    setCerrando(null);
    setPinCierre(null);
    setPendientes(0);
    setError(null);
  }

  if (resumen) {
    return <ResumenView r={resumen} onListo={() => setResumen(null)} />;
  }

  const esDueno = identificado?.rol === "dueno";

  return (
    <View
      style={{
        flex: 1,
        backgroundColor: tema.fondo,
        paddingHorizontal: 40,
        paddingVertical: 20,
      }}
    >
      {/* Barra superior */}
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
            paddingVertical: 8,
            paddingHorizontal: 12,
            borderRadius: 10,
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

      {/* Cuerpo: PIN a la izquierda, turnos a la derecha */}
      <View
        style={{
          flexDirection: "row",
          gap: 48,
          marginTop: 32,
          alignItems: "flex-start",
        }}
      >
        <View style={{ width: 320, alignItems: "center", gap: 20 }}>
          <View style={{ alignItems: "center", gap: 6 }}>
            <Text
              style={{ color: tema.texto, fontSize: 20, fontWeight: "600" }}
            >
              {cerrando ? "Cerrar turno" : "Ingresa tu PIN"}
            </Text>
            {cerrando && (
              <Text style={{ color: tema.textoSec, fontSize: 15 }}>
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

          {cerrando && (
            <Pressable onPress={cancelarCierre} style={{ padding: 8 }}>
              <Text style={{ color: tema.textoSec, fontSize: 14 }}>
                Cancelar
              </Text>
            </Pressable>
          )}
        </View>

        <View style={{ width: 360, gap: 12 }}>
          {identificado ? (
            <Animated.View entering={FadeIn.duration(180)} style={{ gap: 16 }}>
              <Encabezado texto="Confirmar entrada" />

              <TarjetaEmpleado
                nombre={identificado.nombre}
                rol={identificado.rol}
                enTurno={false}
              />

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
                  cerrando ? "Toca tu nombre para cerrar turno" : "En turno"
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
                  seleccionado={cerrando?.id === e.id}
                  onPress={
                    cerrando
                      ? undefined
                      : () => {
                          setError(null);
                          setPinCierre(null);
                          setPendientes(0);
                          setCerrando({
                            id: e.id,
                            nombre: e.nombre,
                            rol: e.rol,
                          });
                        }
                  }
                />
              ))}
            </View>
          )}
        </View>
      </View>
    </View>
  );
}
