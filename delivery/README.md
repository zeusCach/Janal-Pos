# Janal for Delivery

Aplicación independiente de Janal POS para repartidores de negocios afiliados y repartidores que trabajan con varios negocios.

## Ejecutar la demostración

Desde este directorio:

```sh
npm ci
npx expo start
npm run lint
npm run typecheck
```

Accede con `demo@janal.mx` y `janal-demo`, o vincula un negocio con el PIN `246810` (Cocina La Milpa) o `135790` (Casa Comal). Desde **Negocios** puedes vincular el segundo. Abre un pedido asignado para consultar los datos de entrega, marcar el destino y avanzar por las instrucciones. Toma un pedido disponible para asignártelo y confirma la entrega para retirarlo de pendientes.

El mapa es un esquema con instrucciones fijas que se recorren manualmente. Los datos, las cuentas y los PIN son ficticios y el estado vive en memoria durante la sesión.

## Conectar con Janal POS

1. Aplica las migraciones [027](../supabase/migrations/027_delivery_repartidores.sql) y [028](../supabase/migrations/028_delivery_pin.sql), en ese orden, en el proyecto Supabase que usa el POS. Si ya aplicaste la 027, aplica solo la 028.
2. Crea `.env` dentro de `delivery` y define `EXPO_PUBLIC_SUPABASE_URL` y `EXPO_PUBLIC_SUPABASE_ANON_KEY` con la URL y la clave pública del mismo proyecto. Reinicia Expo. Sin esas variables se abre la demostración.
3. En Janal POS, entra como dueño a **Caja → Negocio → Invitar a Janal Delivery**. Escribe el correo del repartidor, genera el PIN de ocho dígitos y compárteselo. El PIN vence a los 30 minutos. Si generas otro PIN para el mismo correo y negocio, reemplaza el anterior.
4. En Delivery, toca **Ya pertenezco a un negocio** e inicia sesión con ese correo. Si aún no tienes cuenta, créala y completa la confirmación de correo si el proyecto la solicita. En **Mis negocios**, escribe el PIN y toca **Vincular negocio**. Las vinculaciones que ya existen siguen activas.

5. En Janal POS guarda un **Pedido a domicilio** con dirección completa (calle, número, colonia y ciudad). En Delivery, inicia sesión con la cuenta habilitada y toca **Actualizar pedidos**. Toma el pedido y abre **Google Maps**. Delivery pide ubicación en primer plano para usarla como origen, y abre el destino aunque el repartidor rechace el permiso. La ubicación no se guarda en Supabase. La navegación se realiza en Google Maps mediante Maps URLs, sin clave de Google.
6. Confirma la entrega en Delivery. El estado `estado_entrega` del pedido queda como `entregado` en el POS.

La bandeja muestra domicilios pendientes con dirección de los negocios vinculados. El nombre, teléfono y dirección se devuelven al repartidor que tomó el pedido. Las calificaciones siguen disponibles en la demostración.

## Modelo de negocio

- La cuenta identifica al repartidor y la vinculación establece para qué negocios puede trabajar. Un repartidor puede prestar servicio a varios negocios.
- Un pedido pasa de disponible a asignado y después a entregado. La toma del pedido debe ser atómica en el servidor para evitar dobles asignaciones. Los datos de contacto se muestran al repartidor cuando el pedido está asignado.
- El negocio y el cliente califican cada entrega por separado. Para la demo, cada estrella aporta cinco puntos una vez registradas las dos calificaciones. La política comercial definitiva y el canje requieren definición.

## Arquitectura

- **Dominio** define negocios, pedidos, destinos y la fórmula de puntos en TypeScript.
- **Aplicación** define el contrato de acceso, vinculación, consulta y transición de pedidos.
- **Infraestructura** incluye un adaptador de demostración y uno de Supabase para cuentas, bandeja y cambios de estado. La base de datos controla el acceso por negocio y pedido.
- **Presentación** usa Expo Router, React Native y controles inspirados en Material Design. Los pedidos reales abren una ruta en Google Maps.

## Compilaciones y actualizaciones

Delivery tiene sus propios identificadores de instalación y perfiles EAS. Configura un proyecto EAS dedicado desde este directorio con `npx eas-cli@latest init` y `npx eas-cli@latest update:configure`. Una vez vinculado, crea la compilación con `npx eas-cli@latest build --profile preview` y publica sus actualizaciones OTA con `npx eas-cli@latest update --channel preview`. La compilación debe llevar el canal y la versión de runtime compatibles con la actualización.

[Documentación de Expo SDK 58](https://docs.expo.dev/versions/v58.0.0/) · [Configuración de EAS Update](https://docs.expo.dev/eas-update/configure-eas-update/)
