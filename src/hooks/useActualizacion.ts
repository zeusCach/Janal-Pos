import * as Updates from "expo-updates";
import { useEffect, useState } from "react";
import { AppState, type AppStateStatus } from "react-native";

// Revisa si hay una actualización al abrir la app y cada vez que vuelve a primer plano
export function useActualizacion() {
  const [disponible, setDisponible] = useState(false);
  const [descargando, setDescargando] = useState(false);
  const [descartada, setDescartada] = useState(false);

  async function revisar() {
    if (__DEV__ || !Updates.isEnabled) return;
    try {
      const r = await Updates.checkForUpdateAsync();
      if (r.isAvailable) {
        // Descarga en segundo plano; el aviso solo aparece cuando ya está lista
        setDescargando(true);
        await Updates.fetchUpdateAsync();
        setDisponible(true);
        setDescargando(false);
      }
    } catch {
      setDescargando(false);
    }
  }

  useEffect(() => {
    revisar();
    const sub = AppState.addEventListener(
      "change",
      (estado: AppStateStatus) => {
        if (estado === "active") revisar();
      },
    );
    return () => sub.remove();
  }, []);

  async function aplicar() {
    await Updates.reloadAsync();
  }

  return {
    disponible: disponible && !descartada,
    descargando,
    aplicar,
    descartar: () => setDescartada(true),
  };
}
