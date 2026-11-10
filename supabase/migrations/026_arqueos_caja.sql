create table public.arqueos_caja (
  id uuid primary key default gen_random_uuid(),
  negocio_id uuid not null references public.negocios(id) on delete cascade,
  caja_id uuid not null,
  empleado_id uuid not null,
  empleado_nombre text not null,
  solicitud text not null,
  creado_at timestamptz not null default now(),
  esperado_centavos bigint not null,
  contado_centavos bigint not null check (contado_centavos >= 0),
  diferencia_centavos bigint generated always as (contado_centavos - esperado_centavos) stored,
  denominaciones jsonb,
  motivo text,
  unique (negocio_id, solicitud),
  check (contado_centavos = esperado_centavos or nullif(btrim(motivo), '') is not null)
);

create index arqueos_caja_historial_idx on public.arqueos_caja (negocio_id, creado_at desc);
alter table public.arqueos_caja enable row level security;
revoke all on public.arqueos_caja from public, anon, authenticated;

create function public.validar_dueno_arqueo(p_negocio uuid, p_empleado uuid, p_pin text)
returns text language plpgsql set search_path = ''
as $$
declare identidad jsonb;
begin
  if auth.uid() is null then raise exception 'Inicia sesión para acceder a los arqueos'; end if;
  select public.identificar_pin(p_negocio => p_negocio, p_pin => p_pin)::jsonb into identidad;
  if identidad->>'ok' is distinct from 'true'
    or identidad->>'empleado_id' is distinct from p_empleado::text
    or identidad->>'rol' is distinct from 'dueno'
    or nullif(btrim(identidad->>'nombre'), '') is null then
    raise exception 'Solo el dueño puede registrar y consultar arqueos';
  end if;
  return identidad->>'nombre';
end;
$$;
revoke all on function public.validar_dueno_arqueo(uuid, uuid, text) from public, anon, authenticated;

create function public.registrar_arqueo_caja(
  p_negocio uuid, p_caja uuid, p_empleado uuid, p_pin text, p_solicitud text,
  p_esperado_centavos bigint, p_manual_centavos bigint, p_denominaciones jsonb, p_motivo text
) returns jsonb language plpgsql security definer set search_path = ''
as $$
declare
  nombre text;
  resumen jsonb;
  esperado bigint;
  contado bigint := 0;
  fila record;
  valor integer;
  arqueo public.arqueos_caja%rowtype;
  valores constant jsonb := '{"m10":10,"m20":20,"m50":50,"m100":100,"m200":200,"m500":500,"m1000":1000,"m2000":2000,"b2000":2000,"b5000":5000,"b10000":10000,"b20000":20000,"b50000":50000,"b100000":100000}';
begin
  nombre := public.validar_dueno_arqueo(p_negocio, p_empleado, p_pin);
  if coalesce(length(p_solicitud), 0) not between 1 and 100 then raise exception 'Identificador de arqueo inválido'; end if;

  perform pg_advisory_xact_lock(hashtextextended('arqueo:' || p_negocio::text || ':' || p_solicitud, 0));
  select * into arqueo from public.arqueos_caja where negocio_id = p_negocio and solicitud = p_solicitud;
  if found then
    if arqueo.empleado_id is distinct from p_empleado or arqueo.caja_id is distinct from p_caja then
      raise exception 'El identificador ya pertenece a otro arqueo';
    end if;
    return to_jsonb(arqueo) - 'solicitud' - 'negocio_id' - 'empleado_id';
  end if;

  if p_denominaciones is null then
    if p_manual_centavos is null or p_manual_centavos < 0 then raise exception 'Escribe un total válido'; end if;
    contado := p_manual_centavos;
  else
    if p_manual_centavos is not null or jsonb_typeof(p_denominaciones) is distinct from 'object' or p_denominaciones = '{}'::jsonb then
      raise exception 'Registra un conteo por denominación o un total manual';
    end if;
    for fila in select key, value from jsonb_each(p_denominaciones) loop
      valor := (valores->>fila.key)::integer;
      if valor is null or jsonb_typeof(fila.value) <> 'number' or fila.value::text !~ '^[0-9]{1,4}$' then
        raise exception 'Cantidad por denominación inválida';
      end if;
      contado := contado + valor::bigint * (fila.value::text)::bigint;
    end loop;
  end if;
  if contado > 999999999 then raise exception 'El efectivo contado excede el límite permitido'; end if;

  select public.caja_resumen(p_negocio => p_negocio)::jsonb into resumen;
  if resumen->>'abierta' is distinct from 'true' or resumen->>'id' is distinct from p_caja::text then
    raise exception 'La caja cambió o ya está cerrada. Actualiza la pantalla.';
  end if;
  esperado := round((resumen->>'en_caja')::numeric * 100)::bigint;
  if esperado is null or esperado is distinct from p_esperado_centavos then
    raise exception 'Cambió el saldo esperado. Revisa la diferencia y vuelve a guardar.';
  end if;
  if contado <> esperado and nullif(btrim(p_motivo), '') is null then
    raise exception 'Escribe el motivo del faltante o sobrante';
  end if;
  if length(p_motivo) > 300 then raise exception 'El motivo admite hasta 300 caracteres'; end if;

  insert into public.arqueos_caja (
    negocio_id, caja_id, empleado_id, empleado_nombre, solicitud, esperado_centavos,
    contado_centavos, denominaciones, motivo
  ) values (
    p_negocio, p_caja, p_empleado, nombre, p_solicitud, esperado,
    contado, p_denominaciones, nullif(btrim(p_motivo), '')
  ) returning * into arqueo;
  return to_jsonb(arqueo) - 'solicitud' - 'negocio_id' - 'empleado_id';
end;
$$;

create function public.historial_arqueos_caja(p_negocio uuid, p_empleado uuid, p_pin text)
returns jsonb language plpgsql security definer set search_path = ''
as $$
begin
  perform public.validar_dueno_arqueo(p_negocio, p_empleado, p_pin);
  return coalesce((
    select jsonb_agg(to_jsonb(a) - 'solicitud' - 'negocio_id' - 'empleado_id' order by a.creado_at desc, a.id)
    from (select * from public.arqueos_caja where negocio_id = p_negocio order by creado_at desc, id limit 25) a
  ), '[]'::jsonb);
end;
$$;

revoke all on function public.registrar_arqueo_caja(uuid, uuid, uuid, text, text, bigint, bigint, jsonb, text) from public, anon;
grant execute on function public.registrar_arqueo_caja(uuid, uuid, uuid, text, text, bigint, bigint, jsonb, text) to authenticated;
revoke all on function public.historial_arqueos_caja(uuid, uuid, text) from public, anon;
grant execute on function public.historial_arqueos_caja(uuid, uuid, text) to authenticated;
notify pgrst, 'reload schema';
