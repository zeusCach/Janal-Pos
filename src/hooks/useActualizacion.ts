import AsyncStorage from "@react-native-async-storage/async-storage";
import * as Updates from "expo-updates";
import { useEffect, useState } from "react";
import { AppState, type AppStateStatus } from "react-native";

const CLAVE_NOTA_VISTA = "actualizacion:nota-vista";

function leerNota(manifest: Partial<Updates.Manifest>) {
  if (!("extra" in manifest)) return null;
  const nota: unknown = manifest.extra?.expoClient?.extra?.notaActualizacion;
  return typeof nota === "string" && nota.trim() ? nota.trim() : null;
}

// Revisa si hay una actualización al abrir la app y cada vez que vuelve a primer plano
export function useActualizacion() {
  const [pendiente, setPendiente] = useState<{
    id: string;
    nota: string | null;
  } | null>(null);
  const [notaInstalada, setNotaInstalada] = useState<string | null>(null);
  const [descargando, setDescargando] = useState(false);
  const [descartada, setDescartada] = useState(false);

  useEffect(() => {
    if (__DEV__ || !Updates.isEnabled) return;
    const manifest = Updates.manifest;
    const nota = leerNota(manifest);
    if (nota && manifest.id) {
      void AsyncStorage.getItem(CLAVE_NOTA_VISTA)
        .then((id) => {
          if (id !== manifest.id) setNotaInstalada(nota);
        })
        .catch(() => {});
    }

    let revisando = false;
    async function revisar() {
      if (revisando) return;
      revisando = true;
      try {
        const r = await Updates.checkForUpdateAsync();
        if (!r.isAvailable) return;
        // El aviso aparece cuando la descarga está lista.
        setDescargando(true);
        const resultado = await Updates.fetchUpdateAsync();
        if (resultado.isNew) {
          const manifest = resultado.manifest;
          setPendiente({ id: manifest.id, nota: leerNota(manifest) });
        }
      } catch {
        // Se vuelve a intentar cuando la app regresa a primer plano.
      } finally {
        revisando = false;
        setDescargando(false);
      }
    }

    void revisar();
    const sub = AppState.addEventListener(
      "change",
      (estado: AppStateStatus) => {
        if (estado === "active") revisar();
      },
    );
    return () => sub.remove();
  }, []);

  async function aplicar() {
    if (pendiente) {
      await AsyncStorage.setItem(CLAVE_NOTA_VISTA, pendiente.id).catch(() => {});
    }
    await Updates.reloadAsync();
  }

  return {
    disponible: !!pendiente && !descartada,
    descargando,
    nota: pendiente?.nota ?? null,
    notaInstalada,
    aplicar,
    descartar: () => setDescartada(true),
    cerrarNotaInstalada: () => {
      setNotaInstalada(null);
      const id = Updates.manifest.id;
      if (id) void AsyncStorage.setItem(CLAVE_NOTA_VISTA, id).catch(() => {});
    },
  };
}
