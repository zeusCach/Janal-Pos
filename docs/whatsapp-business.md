# Pedidos por WhatsApp Business

La bandeja recibe mensajes de texto de números conectados a WhatsApp Cloud API y los agrupa en conversaciones. Desde el mensaje original se puede abrir un borrador en Venta, donde el operador selecciona los productos del catálogo.

## Activación

1. Conecta el número a Cloud API. Si el número ya se usa en la app WhatsApp Business, consulta la [modalidad de coexistencia de Meta](https://developers.facebook.com/documentation/business-messaging/whatsapp/embedded-signup/onboarding-business-app-users). La disponibilidad depende de la cuenta y del proceso de incorporación de Meta.
2. Aplica las migraciones de WhatsApp 023, 024 y 025, en orden, en el proyecto Supabase que ya ejecuta Janal POS. Ejecuta solo las que te falten. En ese entorno deben existir `public.identificar_pin` y `public.guardar_pedido_pin_v2` con los parámetros de domicilio que usa el POS. Revisa las firmas desplegadas antes de aplicar las migraciones en producción.
3. Crea una conexión en Supabase con el **Phone Number ID** de Meta, el ID del negocio y el UUID del usuario de Supabase Auth que inicia sesión en el POS. El ID de Meta es distinto del número telefónico.

   ```sql
   insert into public.whatsapp_conexiones (phone_number_id, negocio_id, usuario_id)
   values ('PHONE_NUMBER_ID', 'UUID_DEL_NEGOCIO', 'UUID_DEL_USUARIO');
   ```

4. Configura `WHATSAPP_APP_SECRET` y `WHATSAPP_VERIFY_TOKEN` como secretos de la Edge Function en Supabase. El primero se obtiene de la aplicación de Meta. El segundo lo defines tú y lo usas también al configurar el webhook. La función toma `SUPABASE_URL` y `SUPABASE_SERVICE_ROLE_KEY` del entorno de Supabase. Mantén los secretos fuera del cliente Expo y del repositorio.
5. Despliega `whatsapp-webhook` en el proyecto Supabase. La configuración del repositorio permite llamadas sin JWT de Supabase porque Meta valida el alta con el token y firma las entregas con el secreto de la app.
6. En Meta registra `https://<proyecto>.supabase.co/functions/v1/whatsapp-webhook` como URL de callback, usa el token de verificación y suscribe el campo `messages` de la cuenta de WhatsApp Business asociada al número.

## Prueba de punta a punta

Envía desde otro número un mensaje con un pedido en lenguaje natural. Puedes incluir la dirección con el prefijo `Dirección:`.

```text
Hola, quiero dos aguas de jamaica y un taco de pastor.
Dirección: Calle 45 x 86, colonia Centro
```

En el POS abre **WhatsApp**, entra a la conversación y pulsa **Agregar al pedido** en los mensajes que correspondan, incluida la dirección si llegó por separado. Pulsa **Cargar pedido** para abrir un borrador con los mensajes seleccionados. Agrega los productos y cantidades desde el catálogo de Venta. El pedido se guarda al enviarlo a cocina o cobrarlo.

La bandeja muestra los últimos 100 mensajes de texto y se actualiza cada 15 segundos. Todos los mensajes seleccionados quedan vinculados al mismo pedido cuando se guarda.
