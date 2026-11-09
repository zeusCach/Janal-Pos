create function public.crear_pedido_whatsapp_agrupado(
  p_mensajes text[], p_negocio uuid, p_empleado uuid, p_pin text,
  p_items jsonb, p_nombre text, p_direccion text, p_costo_envio numeric
) returns uuid
language plpgsql security definer set search_path = ''
as $$
declare
  mensaje public.whatsapp_mensajes%rowtype;
  primer_telefono text;
  primera_conexion text;
  encontrados integer := 0;
  nuevo_id uuid;
begin
  if coalesce(cardinality(p_mensajes), 0) not between 2 and 100 then
    raise exception 'Selecciona entre dos y cien mensajes de una conversación';
  end if;

  for mensaje in
    select m.* from public.whatsapp_mensajes m
    join public.whatsapp_conexiones c using (phone_number_id)
    where m.id = any(p_mensajes) and c.negocio_id = p_negocio and c.usuario_id = auth.uid()
    order by m.id
    for update of m
  loop
    if encontrados = 0 then
      primer_telefono := mensaje.telefono;
      primera_conexion := mensaje.phone_number_id;
    end if;
    if mensaje.telefono is distinct from primer_telefono
      or mensaje.phone_number_id is distinct from primera_conexion then
      raise exception 'Los mensajes deben pertenecer a la misma conversación';
    end if;
    if mensaje.pedido_id is not null then
      raise exception 'Uno de los mensajes ya está vinculado a un pedido. Actualiza la conversación.';
    end if;
    encontrados := encontrados + 1;
  end loop;

  if encontrados <> cardinality(p_mensajes) then
    raise exception 'No se encontraron todos los mensajes de la conversación';
  end if;

  nuevo_id := public.crear_pedido_whatsapp(
    p_mensajes[1], p_negocio, p_empleado, p_pin, p_items, p_nombre, p_direccion, p_costo_envio
  );
  update public.whatsapp_mensajes set pedido_id = nuevo_id where id = any(p_mensajes);
  return nuevo_id;
end;
$$;

revoke all on function public.crear_pedido_whatsapp_agrupado(text[], uuid, uuid, text, jsonb, text, text, numeric) from public, anon;
grant execute on function public.crear_pedido_whatsapp_agrupado(text[], uuid, uuid, text, jsonb, text, text, numeric) to authenticated;
