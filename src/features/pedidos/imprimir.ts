import * as Print from "expo-print";
import { Platform } from "react-native";

// En web, expo-print imprime la página actual. Aquí abrimos una ventana
// con el ticket y lanzamos el diálogo desde ahí.
export async function imprimirHtml(html: string) {
  if (Platform.OS !== "web") {
    await Print.printAsync({ html });
    return;
  }

  const w = window.open("", "_blank", "width=420,height=640");
  if (!w) {
    throw new Error(
      "El navegador bloqueó la ventana. Permite ventanas emergentes para este sitio.",
    );
  }
  w.document.open();
  w.document.write(html);
  w.document.close();
  w.addEventListener("load", () => {
    w.focus();
    w.print();
  });
}
