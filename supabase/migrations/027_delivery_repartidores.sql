create table public.delivery_repartidores (
  negocio_id uuid not null references public.negocios(id) on delete cascade,
  usuario_id uuid not null references auth.users(id) on delete cascade,
  primary key (negocio_id, usuario_id)
);

create table public.delivery_asignaciones (
  pedido_id uuid primary key references public.pedidos(id) on delete cascade,
  usuario_id uuid not null references auth.users(id) on delete restrict
);

alter table public.delivery_repartidores enable row level security;
alter table public.delivery_asignaciones enable row level security;
revoke all on public.delivery_repartidores, public.delivery_asignaciones from public, anon, authenticated;
grant select, insert, delete on public.delivery_repartidores to service_role;

create function public.delivery_bandeja()
returns jsonb
language sql stable security definer set search_path = ''
as $$
  with negocios as (
    select n.id, n.nombre
    from public.delivery_repartidores r
    join public.negocios n on n.id = r.negocio_id
    where r.usuario_id = auth.uid()
  ),
  pedidos as (
    select p.id, p.negocio_id, p.folio, p.created_at, p.estado_entrega,
      case when a.usuario_id = auth.uid() then p.nombre_cliente end as cliente,
      case when a.usuario_id = auth.uid() then p.direccion end as direccion,
      case when a.usuario_id = auth.uid() then p.telefono end as telefono,
      case when a.usuario_id = auth.uid() then p.referencia end as referencia
    from public.pedidos p
    join negocios n on n.id = p.negocio_id
    left join public.delivery_asignaciones a on a.pedido_id = p.id
    where p.tipo = 'domicilio' and p.estado <> 'cancelado'
      and nullif(btrim(p.direccion), '') is not null
      and (
        (p.estado_entrega = 'pendiente' and a.pedido_id is null)
        or (p.estado_entrega in ('en_camino', 'entregado') and a.usuario_id = auth.uid())
      )
  )
  select jsonb_build_object(
    'negocios', coalesce((select jsonb_agg(n order by n.nombre) from negocios n), '[]'::jsonb),
    'pedidos', coalesce((select jsonb_agg(p order by p.created_at desc) from pedidos p), '[]'::jsonb)
  );
$$;

create function public.delivery_avanzar(p_pedido uuid, p_accion text)
returns void
language plpgsql security definer set search_path = ''
as $$
declare
  pedido public.pedidos%rowtype;
begin
  select p.* into pedido
  from public.pedidos p
  join public.delivery_repartidores r on r.negocio_id = p.negocio_id
  where p.id = p_pedido and r.usuario_id = auth.uid()
    and p.tipo = 'domicilio' and p.estado <> 'cancelado'
    and nullif(btrim(p.direccion), '') is not null
  for update of p
  for share of r;

  if not found then
    raise exception 'Este pedido ya no está disponible.';
  end if;

  if p_accion = 'tomar' and pedido.estado_entrega = 'pendiente' then
    insert into public.delivery_asignaciones (pedido_id, usuario_id)
    values (p_pedido, auth.uid())
    on conflict (pedido_id) do nothing;
    if not found then raise exception 'Otro repartidor ya tomó este pedido.'; end if;
    update public.pedidos set estado_entrega = 'en_camino' where id = p_pedido;
  elsif p_accion = 'entregar' and pedido.estado_entrega = 'en_camino' and exists (
    select 1 from public.delivery_asignaciones a
    where a.pedido_id = p_pedido and a.usuario_id = auth.uid()
  ) then
    update public.pedidos set estado_entrega = 'entregado' where id = p_pedido;
  else
    raise exception 'El pedido cambió de estado. Actualiza la lista.';
  end if;
end;
$$;

revoke all on function public.delivery_bandeja(), public.delivery_avanzar(uuid, text)
  from public, anon, authenticated;
grant execute on function public.delivery_bandeja(), public.delivery_avanzar(uuid, text)
  to authenticated;
