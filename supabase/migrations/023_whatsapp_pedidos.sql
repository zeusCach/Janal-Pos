create table public.whatsapp_conexiones (
  phone_number_id text primary key,
  negocio_id uuid not null references public.negocios(id) on delete cascade,
  usuario_id uuid not null references auth.users(id) on delete cascade
);

create table public.whatsapp_mensajes (
  id text primary key,
  phone_number_id text not null references public.whatsapp_conexiones(phone_number_id) on delete cascade,
  telefono text not null,
  nombre text,
  mensaje text not null,
  recibido_at timestamptz not null,
  pedido_id uuid references public.pedidos(id)
);

alter table public.whatsapp_conexiones enable row level security;
alter table public.whatsapp_mensajes enable row level security;
revoke all on public.whatsapp_conexiones, public.whatsapp_mensajes from anon, authenticated;
grant select on public.whatsapp_conexiones, public.whatsapp_mensajes to authenticated;
grant select, insert on public.whatsapp_mensajes to service_role;
grant select on public.whatsapp_conexiones to service_role;

create policy whatsapp_conexion_del_usuario on public.whatsapp_conexiones
  for select to authenticated using (usuario_id = (select auth.uid()));

create policy whatsapp_mensaje_del_usuario on public.whatsapp_mensajes
  for select to authenticated using (
    exists (select 1 from public.whatsapp_conexiones c
      where c.phone_number_id = whatsapp_mensajes.phone_number_id
        and c.usuario_id = (select auth.uid()))
  );

create index whatsapp_mensajes_bandeja_idx
  on public.whatsapp_mensajes (phone_number_id, recibido_at desc);

create function public.crear_pedido_whatsapp(
  p_mensaje text, p_negocio uuid, p_empleado uuid, p_pin text,
  p_items jsonb, p_nombre text, p_direccion text, p_costo_envio numeric
) returns uuid
language plpgsql security definer set search_path = ''
as $$
declare
  mensaje public.whatsapp_mensajes%rowtype;
  identidad jsonb;
  resultado jsonb;
  nuevo_id uuid;
begin
  select m.* into mensaje
  from public.whatsapp_mensajes m
  join public.whatsapp_conexiones c using (phone_number_id)
  where m.id = p_mensaje and c.negocio_id = p_negocio and c.usuario_id = auth.uid()
  for update of m;

  if not found then raise exception 'Mensaje de WhatsApp no disponible'; end if;

  select public.identificar_pin(p_negocio => p_negocio, p_pin => p_pin)::jsonb into identidad;
  if identidad->>'ok' is distinct from 'true'
    or identidad->>'empleado_id' is distinct from p_empleado::text
    or coalesce(identidad->>'rol', '') not in ('dueno', 'servicio') then
    raise exception 'El empleado no tiene acceso a pedidos de WhatsApp';
  end if;

  if mensaje.pedido_id is not null then return mensaje.pedido_id; end if;
  if nullif(btrim(p_direccion), '') is null or nullif(btrim(p_nombre), '') is null
    or p_costo_envio is null or p_costo_envio < 0
    or coalesce(jsonb_typeof(p_items), '') <> 'array' then
    raise exception 'Completa los datos del pedido';
  end if;
  if jsonb_array_length(p_items) = 0 then raise exception 'Agrega al menos un producto'; end if;

  select public.guardar_pedido_pin_v2(
    p_negocio => p_negocio, p_empleado => p_empleado, p_pin => p_pin,
    p_pedido_id => null, p_tipo => 'domicilio', p_mesa_id => null,
    p_items => p_items, p_nombre_cliente => btrim(p_nombre),
    p_telefono => regexp_replace(mensaje.telefono, '^(521|52)(?=[0-9]{10}$)', ''),
    p_direccion => btrim(p_direccion), p_referencia => null,
    p_costo_envio => p_costo_envio
  )::jsonb into resultado;
  nuevo_id := (resultado->>'pedido_id')::uuid;
  if nuevo_id is null or resultado->>'ok' = 'false' then
    raise exception '%', coalesce(resultado->>'error', 'No se pudo guardar el pedido');
  end if;

  update public.whatsapp_mensajes set pedido_id = nuevo_id where id = mensaje.id;
  return nuevo_id;
end;
$$;

revoke all on function public.crear_pedido_whatsapp(text, uuid, uuid, text, jsonb, text, text, numeric) from public, anon;
grant execute on function public.crear_pedido_whatsapp(text, uuid, uuid, text, jsonb, text, text, numeric) to authenticated;
