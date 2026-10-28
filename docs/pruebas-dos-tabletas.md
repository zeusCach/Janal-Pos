# Pruebas con dos tabletas

## Preparación

- Tableta A: mesero (PIN 2222), en turno.
- Tableta B: cocina (PIN 3333), en turno.
- Tableta C (opcional): dueño (PIN 1111), en turno.
- Las tres en la misma red Wi-Fi.
- Todas con la app abierta y la pantalla de Venta o Cocina visible.

## Escenarios

### 1. Envío a cocina

1. A: abre mesa 4, agrega dos tacos, envía a cocina.
2. B: la comanda debe aparecer en Pendientes en menos de 5 segundos.
3. Criterio: la comanda aparece con el número y los productos correctos.

### 2. Cambio de estado

1. B: toca "Empezar" en la comanda.
2. A: en Cuentas, la mesa 4 debe mostrar "En preparación" (o el estado que corresponda) en menos de 5 segundos.
3. Criterio: el cambio llega a la otra tableta sin recargar.

### 3. Anulación durante preparación

1. A: anula un taco de la mesa 4 con "Cliente lo quitó".
2. B: el taco debe aparecer tachado con "ANULADO".
3. Criterio: cocina no ve el producto como activo.

### 4. Cobro en una tableta, cuenta visible en otra

1. C: cobra la mesa 4 en efectivo.
2. A: la mesa debe quedar libre y la cuenta aparecer en Cobradas.
3. Criterio: ninguna tableta muestra la mesa como abierta.

### 5. Edición simultánea (el caso difícil)

1. A y C abren la misma mesa 5 al mismo tiempo.
2. A agrega un taco. C agrega una horchata, a la vez.
3. Criterio: al final, la mesa tiene los dos productos, o se reporta un error claro. Nunca debe perderse uno en silencio.

### 6. Corte de red

1. A: apaga el Wi-Fi de la tableta, agrega un producto, vuelve a encender.
2. Criterio: el producto se guarda al reconectar, y no se duplica.

## Registro

Por cada escenario, anota:

- Resultado: OK / FALLA
- Segundos que tardó en llegar el cambio
- Captura o descripción del error, si lo hubo
