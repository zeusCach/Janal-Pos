create table public.delivery_invitaciones (
  negocio_id uuid not null references public.negocios(id) on delete cascade,
  correo text not null,
  pin_hash bytea not null,
  vence_at timestamptz not null,
  usado_por uuid references auth.users(id) on delete cascade,
  primary key (negocio_id, correo),
  unique (correo, pin_hash)
);

create table public.delivery_intentos_pin (
  usuario_id uuid primary key references auth.users(id) on delete cascade,
  ventana_at timestamptz not null,
  intentos integer not null
);

alter table public.delivery_invitaciones enable row level security;
alter table public.delivery_intentos_pin enable row level security;
revoke all on public.delivery_invitaciones, public.delivery_intentos_pin from public, anon, authenticated;

create function public.delivery_emitir_pin(
  p_negocio uuid, p_empleado uuid, p_pin_dueno text, p_correo text
) returns text
language plpgsql security definer set search_path = ''
as $$
declare
  identidad jsonb;
  correo_destino text := lower(btrim(p_correo));
  codigo text;
begin
  if auth.uid() is null then raise exception 'Inicia sesión en el POS.'; end if;
  select public.identificar_pin(p_negocio => p_negocio, p_pin => p_pin_dueno)::jsonb into identidad;
  if identidad->>'ok' is distinct from 'true'
    or identidad->>'empleado_id' is distinct from p_empleado::text
    or identidad->>'rol' is distinct from 'dueno' then
    raise exception 'Solo el dueño puede generar un PIN de Delivery.';
  end if;
  if correo_destino is null or length(correo_destino) > 254
    or correo_destino !~ '^[^[:space:]@]+@[^[:space:]@]+[.][^[:space:]@]+$' then
    raise exception 'Escribe el correo del repartidor.';
  end if;

  codigo := lpad(((('x' || left(gen_random_uuid()::text, 8))::bit(32)::bigint) % 100000000)::text, 8, '0');
  insert into public.delivery_invitaciones (negocio_id, correo, pin_hash, vence_at)
  values (p_negocio, correo_destino, sha256(convert_to(codigo, 'UTF8')), now() + interval '30 minutes')
  on conflict (negocio_id, correo) do update
    set pin_hash = excluded.pin_hash, vence_at = excluded.vence_at, usado_por = null;
  return codigo;
end;
$$;

create function public.delivery_canjear_pin(p_pin text)
returns jsonb
language plpgsql security definer set search_path = ''
as $$
declare
  usuario uuid := auth.uid();
  correo_cuenta text;
  invitacion public.delivery_invitaciones%rowtype;
  cantidad integer;
begin
  select lower(btrim(u.email)) into correo_cuenta
  from auth.users u where u.id = usuario and u.email_confirmed_at is not null;
  if correo_cuenta is null then
    return jsonb_build_object('ok', false, 'error', 'Confirma el correo de tu cuenta para vincular un negocio.');
  end if;
  if p_pin is null or p_pin !~ '^[0-9]{8}$' then
    return jsonb_build_object('ok', false, 'error', 'Escribe los 8 dígitos del PIN.');
  end if;

  insert into public.delivery_intentos_pin as i (usuario_id, ventana_at, intentos)
  values (usuario, now(), 1)
  on conflict (usuario_id) do update set
    ventana_at = case when i.ventana_at <= now() - interval '15 minutes' then now() else i.ventana_at end,
    intentos = case when i.ventana_at <= now() - interval '15 minutes' then 1 else least(i.intentos + 1, 7) end
  returning intentos into cantidad;

  if cantidad > 6 then
    return jsonb_build_object('ok', false, 'error', 'Demasiados intentos. Espera 15 minutos.');
  end if;

  select * into invitacion from public.delivery_invitaciones
  where correo = correo_cuenta and pin_hash = sha256(convert_to(p_pin, 'UTF8'))
    and vence_at > now() and (usado_por is null or usado_por = usuario)
  for update;

  if not found then
    return jsonb_build_object('ok', false, 'error', 'El PIN es inválido o venció. Pide un código nuevo a tu negocio.');
  end if;

  -- A retry acknowledges a successful redemption without regranting a revoked membership.
  if invitacion.usado_por is null then
    insert into public.delivery_repartidores (negocio_id, usuario_id)
    values (invitacion.negocio_id, usuario)
    on conflict do nothing;
    update public.delivery_invitaciones set usado_por = usuario
    where negocio_id = invitacion.negocio_id and correo = correo_cuenta;
  elsif not exists (
    select 1 from public.delivery_repartidores
    where negocio_id = invitacion.negocio_id and usuario_id = usuario
  ) then
    return jsonb_build_object('ok', false, 'error', 'Pide un código nuevo a tu negocio.');
  end if;

  return jsonb_build_object('ok', true);
end;
$$;

revoke all on function public.delivery_emitir_pin(uuid, uuid, text, text), public.delivery_canjear_pin(text)
  from public, anon, authenticated;
grant execute on function public.delivery_emitir_pin(uuid, uuid, text, text), public.delivery_canjear_pin(text)
  to authenticated;
