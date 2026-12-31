-- Polibit Cell, migração 3: controle (tipo de defeito, garantia, contagens e relatórios).
-- SQL Editor > New query > Run, depois das migrações 1 e 2 e ANTES de publicar o site novo.
-- Acrescenta colunas e funções; não apaga dados e pode ser rodada de novo.
-- Se um dia rodar a migração 2 de novo, rode esta em seguida (ela atualiza o novo_atendimento).
begin;

alter table public.ordens add column if not exists tipo_defeito text
  check (tipo_defeito in ('Tela','Bateria','Conector de carga','Mais de um','Outro'));
alter table public.ordens add column if not exists primeira_entrega_em timestamptz;

-- ===== Garantia: conta da primeira entrega =====
-- preenche as ordens antigas pelo histórico, sem mudar a data de "atualizado em"
alter table public.ordens disable trigger ordem_antes;
update public.ordens o set primeira_entrega_em = coalesce(
  (select min(h.criado_em) from public.ordem_historico h where h.ordem_id = o.id and h.campo = 'status' and h.para = 'entregue'),
  o.entregue_em)
where o.primeira_entrega_em is null
  and (o.entregue_em is not null
    or exists(select 1 from public.ordem_historico h where h.ordem_id = o.id and h.campo = 'status' and h.para = 'entregue'));
alter table public.ordens enable trigger ordem_antes;

-- o nome faz este gatilho rodar depois do ordem_antes, que define entregue_em
create or replace function privado.marca_primeira_entrega() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if tg_op = 'INSERT' then new.primeira_entrega_em := new.entregue_em;
  else new.primeira_entrega_em := coalesce(old.primeira_entrega_em, new.entregue_em); -- ninguém altera depois
  end if;
  return new;
end $$;
drop trigger if exists ordem_garantia on public.ordens;
create trigger ordem_garantia before insert or update on public.ordens for each row execute function privado.marca_primeira_entrega();

-- ===== Contagem da tela inicial (cada um conta só as ordens que pode ver) =====
create or replace function public.resumo_ordens() returns table (status public.status_ordem, total bigint, atrasadas bigint, vencem_hoje bigint)
language sql stable security invoker set search_path = '' as $$
  with d as (select (now() at time zone 'America/Sao_Paulo')::date as hoje)
  select o.status, count(*),
    count(*) filter (where o.prazo < d.hoje and o.status not in ('entregue','cancelado','pronto')),
    count(*) filter (where o.prazo = d.hoje and o.status not in ('entregue','cancelado','pronto'))
  from public.ordens o cross join d group by o.status
$$;

-- ===== Relatório por técnico e por tipo de defeito (só gestão), pelas entregas do período =====
create or replace function public.relatorio_detalhado(inicio date, fim date)
returns table (grupo text, nome text, entregues bigint, faturamento numeric, custo numeric, margem numeric, sem_custo bigint)
language plpgsql stable security definer set search_path = '' as $$
#variable_conflict use_column
begin
  if not privado.gestao() then raise exception 'Sem permissão.'; end if;
  return query
  with e as (
    select o.tecnico_id, o.tipo_defeito, coalesce(o.valor, 0) as valor, c.custo_peca
    from public.ordens o left join public.ordem_custos c on c.ordem_id = o.id
    where (o.entregue_em at time zone 'America/Sao_Paulo')::date between inicio and fim),
  g as (
    select 'tecnico' as grupo, coalesce(p.nome, 'Sem técnico') as nome, e.tecnico_id::text as chave, e.valor, e.custo_peca
    from e left join public.perfis p on p.id = e.tecnico_id
    union all
    select 'defeito', coalesce(e.tipo_defeito, 'Não informado'), e.tipo_defeito, e.valor, e.custo_peca from e)
  select g.grupo, g.nome, count(*), sum(g.valor), coalesce(sum(g.custo_peca), 0),
    sum(g.valor) - coalesce(sum(g.custo_peca), 0), count(*) filter (where g.custo_peca is null)
  from g group by g.grupo, g.nome, g.chave
  order by g.grupo desc, 4 desc, g.nome;
end $$;

-- ===== Novo atendimento passa a gravar o tipo de defeito =====
create or replace function public.novo_atendimento(dados jsonb) returns jsonb
language plpgsql security invoker set search_path = '' as $$
declare
  v_cliente uuid := nullif(dados->>'cliente_id', '')::uuid;
  v_aparelho uuid := nullif(dados->>'aparelho_id', '')::uuid;
  v_email text := nullif(lower(btrim(dados->>'email')), '');
  v_ordem uuid;
  v_numero bigint;
  v_outro text;
begin
  if not privado.equipe_balcao() then raise exception 'Sem permissão.'; end if;
  if v_cliente is null then
    if v_aparelho is not null then raise exception 'Escolha o cliente desse aparelho.'; end if;
    if btrim(coalesce(dados->>'telefone', '')) = '' then raise exception 'Escreva o telefone do cliente.'; end if;
    select nome into v_outro from public.clientes where email = v_email;
    if found then raise exception 'Esse e-mail já é do cliente %. Busque e escolha esse cadastro.', v_outro; end if;
    insert into public.clientes (nome, telefone, email)
    values (btrim(dados->>'nome'), btrim(dados->>'telefone'), v_email) returning id into v_cliente;
  end if;
  if v_aparelho is null then
    insert into public.aparelhos (cliente_id, marca, modelo)
    values (v_cliente, dados->>'marca', btrim(dados->>'modelo')) returning id into v_aparelho;
  end if;
  insert into public.ordens (cliente_id, aparelho_id, defeito, tipo_defeito, valor, prazo, tecnico_id)
  values (v_cliente, v_aparelho, btrim(dados->>'defeito'), nullif(dados->>'tipo_defeito', ''), nullif(dados->>'valor', '')::numeric,
    nullif(dados->>'prazo', '')::date, nullif(dados->>'tecnico_id', '')::uuid)
  returning id, numero into v_ordem, v_numero;
  -- só a gestão grava custo: para outro cargo, a regra da tabela desfaz tudo
  if nullif(dados->>'custo', '') is not null then
    insert into public.ordem_custos (ordem_id, custo_peca) values (v_ordem, (dados->>'custo')::numeric);
  end if;
  return jsonb_build_object('id', v_ordem, 'numero', v_numero, 'cliente_id', v_cliente);
end $$;

revoke execute on function public.resumo_ordens(), public.relatorio_detalhado(date, date) from public, anon;
grant execute on function public.resumo_ordens(), public.relatorio_detalhado(date, date) to authenticated;

commit;
