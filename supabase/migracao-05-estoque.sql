-- Polibit Cell, migração 5: estoque de peças.
-- SQL Editor > New query > Run, depois da migração 4 e ANTES de publicar o site novo.
-- Só cria tabelas e funções. Pode ser rodada de novo.
begin;

create table if not exists public.pecas (
  id uuid primary key default gen_random_uuid(),
  nome text not null check (length(btrim(nome)) between 1 and 80),
  modelo text not null default '' check (length(modelo) <= 80),
  quantidade int not null default 0 check (quantidade >= 0),
  minimo int not null default 0 check (minimo >= 0),
  ativo boolean not null default true,
  no_minimo boolean generated always as (quantidade <= minimo) stored,
  criado_em timestamptz not null default now()
);
-- custo separado: só a gestão enxerga
create table if not exists public.peca_custos (
  peca_id uuid primary key references public.pecas(id) on delete cascade,
  custo numeric(10,2) not null check (custo >= 0)
);
create table if not exists public.estoque_movimentos (
  id bigint generated always as identity primary key,
  peca_id uuid not null references public.pecas(id),
  ordem_id uuid references public.ordens(id) on delete set null,
  quantidade int not null, -- negativa: saiu do estoque
  tipo text not null check (tipo in ('entrada','saida','ajuste','uso','estorno')),
  motivo text not null default '' check (length(motivo) <= 200),
  estorna bigint unique references public.estoque_movimentos(id), -- cada uso só é devolvido uma vez
  autor_nome text not null default '',
  criado_em timestamptz not null default now()
);
create index if not exists movimentos_peca on public.estoque_movimentos (peca_id);
create index if not exists movimentos_ordem on public.estoque_movimentos (ordem_id);
-- custo de cada uso, para desfazer exatamente o que foi somado na ordem
create table if not exists public.movimento_custos (
  movimento_id bigint primary key references public.estoque_movimentos(id) on delete cascade,
  custo_unit numeric(10,2) not null
);

alter table public.pecas enable row level security;
alter table public.peca_custos enable row level security;
alter table public.estoque_movimentos enable row level security;
alter table public.movimento_custos enable row level security;
revoke all on public.pecas, public.peca_custos, public.estoque_movimentos, public.movimento_custos from anon, authenticated;

-- a quantidade não é editável: só muda pelas funções abaixo, que deixam registro
grant select, insert (nome, modelo, minimo, ativo), update (nome, modelo, minimo, ativo) on public.pecas to authenticated;
drop policy if exists ver on public.pecas;
create policy ver on public.pecas for select to authenticated
  using ((select privado.equipe_balcao()) or (select privado.meu_cargo()) = 'tecnico');
drop policy if exists criar on public.pecas;
create policy criar on public.pecas for insert to authenticated with check ((select privado.equipe_balcao()));
drop policy if exists editar on public.pecas;
create policy editar on public.pecas for update to authenticated
  using ((select privado.equipe_balcao())) with check ((select privado.equipe_balcao()));

grant select, insert, update, delete on public.peca_custos to authenticated;
drop policy if exists gestao on public.peca_custos;
create policy gestao on public.peca_custos for all to authenticated
  using ((select privado.gestao())) with check ((select privado.gestao()));

grant select on public.estoque_movimentos, public.movimento_custos to authenticated;
drop policy if exists ver on public.estoque_movimentos;
create policy ver on public.estoque_movimentos for select to authenticated
  using ((select privado.equipe_balcao()) or privado.minha_ordem_tecnica(ordem_id));
drop policy if exists gestao on public.movimento_custos;
create policy gestao on public.movimento_custos for select to authenticated using ((select privado.gestao()));

-- entrada e saída: quantidade movimentada. ajuste: quantidade contada na prateleira
create or replace function public.movimentar_estoque(peca uuid, tipo text, qtd int, motivo text) returns void
language plpgsql security definer set search_path = '' as $$
#variable_conflict use_variable
declare atual int; muda int;
begin
  if not privado.equipe_balcao() then raise exception 'Sem permissão.'; end if;
  if tipo not in ('entrada','saida','ajuste') or qtd is null or qtd < 0 or (tipo <> 'ajuste' and qtd = 0) then
    raise exception 'Informe uma quantidade válida.';
  end if;
  select p.quantidade into atual from public.pecas p where p.id = peca for update;
  if not found then raise exception 'Peça não encontrada.'; end if;
  muda := case tipo when 'entrada' then qtd when 'saida' then -qtd else qtd - atual end;
  if muda = 0 then return; end if;
  if atual + muda < 0 then raise exception 'Não há estoque suficiente.'; end if;
  update public.pecas p set quantidade = p.quantidade + muda where p.id = peca;
  insert into public.estoque_movimentos (peca_id, quantidade, tipo, motivo, autor_nome)
  values (peca, muda, tipo, btrim(coalesce(motivo, '')), coalesce((select nome from public.perfis where id = auth.uid()), ''));
end $$;

-- balcão e gestão em qualquer ordem; o técnico, só nas dele e ainda abertas
create or replace function privado.pode_usar_peca(o uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists(select 1 from public.ordens where id = o and status <> 'cancelado'
    and (privado.equipe_balcao() or (status <> 'entregue' and privado.minha_ordem_tecnica(o))))
$$;

create or replace function public.usar_peca(ordem uuid, peca uuid, qtd int) returns void
language plpgsql security definer set search_path = '' as $$
#variable_conflict use_variable
declare atual int; unit numeric; mov bigint;
begin
  if not privado.pode_usar_peca(ordem) then raise exception 'Sem permissão para lançar peça nessa ordem.'; end if;
  if qtd is null or qtd <= 0 then raise exception 'Informe uma quantidade válida.'; end if;
  select p.quantidade into atual from public.pecas p where p.id = peca and p.ativo for update;
  if not found then raise exception 'Peça não encontrada.'; end if;
  if atual < qtd then raise exception 'Não há estoque suficiente.'; end if;
  update public.pecas p set quantidade = p.quantidade - qtd where p.id = peca;
  insert into public.estoque_movimentos (peca_id, ordem_id, quantidade, tipo, autor_nome)
  values (peca, ordem, -qtd, 'uso', coalesce((select nome from public.perfis where id = auth.uid()), ''))
  returning id into mov;
  select c.custo into unit from public.peca_custos c where c.peca_id = peca;
  if unit is not null then
    insert into public.movimento_custos values (mov, unit);
    insert into public.ordem_custos as k (ordem_id, custo_peca) values (ordem, unit * qtd)
    on conflict (ordem_id) do update set custo_peca = k.custo_peca + excluded.custo_peca;
  end if;
end $$;

create or replace function public.estornar_uso(movimento bigint) returns void
language plpgsql security definer set search_path = '' as $$
#variable_conflict use_variable
declare m public.estoque_movimentos; unit numeric; novo numeric;
begin
  select * into m from public.estoque_movimentos x where x.id = movimento and x.tipo = 'uso' for update;
  if not found or not privado.pode_usar_peca(m.ordem_id) then raise exception 'Sem permissão para devolver essa peça.'; end if;
  if exists(select 1 from public.estoque_movimentos x where x.estorna = movimento) then
    raise exception 'Essa peça já foi devolvida.';
  end if;
  update public.pecas p set quantidade = p.quantidade - m.quantidade where p.id = m.peca_id; -- m.quantidade é negativa
  insert into public.estoque_movimentos (peca_id, ordem_id, quantidade, tipo, estorna, autor_nome)
  values (m.peca_id, m.ordem_id, -m.quantidade, 'estorno', movimento, coalesce((select nome from public.perfis where id = auth.uid()), ''));
  select c.custo_unit into unit from public.movimento_custos c where c.movimento_id = movimento;
  if unit is not null then
    select k.custo_peca + unit * m.quantidade into novo from public.ordem_custos k where k.ordem_id = m.ordem_id for update;
    if novo <= 0 then delete from public.ordem_custos k where k.ordem_id = m.ordem_id;
    elsif novo is not null then update public.ordem_custos k set custo_peca = novo where k.ordem_id = m.ordem_id;
    end if;
  end if;
end $$;

revoke execute on function privado.pode_usar_peca(uuid) from public;
revoke execute on function public.movimentar_estoque(uuid, text, int, text), public.usar_peca(uuid, uuid, int), public.estornar_uso(bigint) from public, anon;
grant execute on function public.movimentar_estoque(uuid, text, int, text), public.usar_peca(uuid, uuid, int), public.estornar_uso(bigint) to authenticated;

commit;
