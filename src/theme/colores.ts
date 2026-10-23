import {
    IconBurger,
    IconCircle,
    IconFlame,
    IconMeat,
} from "@tabler/icons-react-native";

const HEX: Record<string, string> = {
  "c-coral": "#D85A30",
  "c-green": "#639922",
  "c-amber": "#BA7517",
  "c-teal": "#1D9E75",
  "c-blue": "#378ADD",
  "c-gray": "#888780",
  "c-red": "#E24B4A",
  "c-purple": "#7F77DD",
  "c-pink": "#D4537E",
};

export const colorHex = (c: string) => HEX[c] ?? "#888780";

const ICONOS = {
  meat: IconMeat,
  flame: IconFlame,
  sandwich: IconBurger,
  burger: IconBurger,
};

export function iconoDe(nombre: string | null) {
  if (nombre && nombre in ICONOS) return ICONOS[nombre as keyof typeof ICONOS];
  return IconCircle;
}
