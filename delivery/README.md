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

1. Aplica la [migración 027](../supabase/migrations/027_delivery_repartidores.sql) en el proyecto Supabase que usa el POS.
2. Copia `.env.example` a `.env` dentro de `delivery` y usa la URL y la clave pública del mismo proyecto. Reinicia Expo. Sin esas variables se abre la demostración.
3. Crea una cuenta de correo y contraseña en Supabase Auth para el repartidor. Desde el editor SQL de Supabase, vincúlala a un negocio con los UUID correspondientes:

   ```sql
   insert into public.delivery_repartidores (negocio_id, usuario_id)
   values ('UUID_DEL_NEGOCIO', 'UUID_DE_AUTH_USERS')
   on conflict do nothing;
   ```

4. En Janal POS guarda un **Pedido a domicilio** con dirección completa (calle, número, colonia y ciudad). En Delivery, inicia sesión con la cuenta habilitada y toca **Actualizar pedidos**. Toma el pedido y abre **Google Maps**. Delivery pide ubicación en primer plano para usarla como origen, y abre el destino aunque el repartidor rechace el permiso. La ubicación no se guarda en Supabase. La navegación se realiza en Google Maps mediante Maps URLs, sin clave de Google.
5. Confirma la entrega en Delivery. El estado `estado_entrega` del pedido queda como `entregado` en el POS.

La bandeja muestra domicilios pendientes con dirección de los negocios vinculados. El nombre, teléfono y dirección se devuelven al repartidor que tomó el pedido. La vinculación por PIN y las calificaciones siguen disponibles en la demostración.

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
