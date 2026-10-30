import { useWindowDimensions } from "react-native";

// Umbral: 900 px separa tableta/celular de laptop/escritorio
export const UMBRAL_ESCRITORIO = 900;

export function useEsEscritorio() {
  const { width } = useWindowDimensions();
  return width >= UMBRAL_ESCRITORIO;
}

export function useEsMovil() {
  const { width } = useWindowDimensions();
  return width < 600;
}
