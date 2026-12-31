-- Polibit Cell, migração 4: agendamentos do site no painel.
-- SQL Editor > New query > Run, depois da migração 3 e ANTES de publicar o site novo.
-- Só cria tabelas e funções. Pode ser rodada de novo.
-- Atenção: pedidos não confirmados há mais de 30 dias são apagados (decisão da loja).
begin;

create table if not exists public.agendamentos (
  id uuid primary key default gen_random_uuid(),
  nome text not null check (length(btrim(nome)) between 1 and 60),
  telefone text not null check (length(telefone) <= 20),
  marca text not null default '' check (length(marca) <= 30),
  modelo text not null default '' check (length(modelo) <= 60),
  defeito text not null check (length(btrim(defeito)) between 1 and 200),
  observacao text not null default '' check (length(observacao) <= 400),
  dia date not null,
  hora int not null check (hora between 0 and 23),
  status text not null default 'novo' check (status in ('novo','confirmado','recusado','atendido')),
  ordem_id uuid references public.ordens(id) on delete set null,
  criado_em timestamptz not null default now()
);
create index if not exists agendamentos_horario on public.agendamentos (dia, hora);

-- dias sem atendimento: mantenha igual ao DATAS_FECHADAS do site/pagina.js ('MM-DD' todo ano, 'AAAA-MM-DD' uma vez)
create table if not exists public.datas_fechadas (dia text primary key check (dia ~ '^([0-9]{4}-)?[0-9]{2}-[0-9]{2}$'));
insert into public.datas_fechadas values ('01-01'), ('12-25'), ('2026-12-31') on conflict do nothing;

alter table public.agendamentos enable row level security;
alter table public.datas_fechadas enable row level security;
revoke all on public.agendamentos, public.datas_fechadas from anon, authenticated;
-- o site não grava aqui: só a função "agendar", depois de conferir o CAPTCHA
grant select, update (status, ordem_id) on public.agendamentos to authenticated;
drop policy if exists balcao on public.agendamentos;
create policy balcao on public.agendamentos for all to authenticated
  using ((select privado.equipe_balcao())) with check ((select privado.equipe_balcao()));

create or replace function privado.apaga_pedidos_velhos() returns int
language sql security definer set search_path = '' as $$
  with a as (delete from public.agendamentos where status in ('novo','recusado') and criado_em < now() - interval '30 days' returning 1)
  select count(*)::int from a
$$;

create or replace function public.limpar_agendamentos() returns int
language plpgsql security definer set search_path = '' as $$
begin
  if not privado.equipe_balcao() then raise exception 'Sem permissão.'; end if;
  return privado.apaga_pedidos_velhos();
end $$;

create or replace function public.criar_agendamento(dados jsonb) returns uuid
language plpgsql security definer set search_path = '' as $$
declare
  agora timestamp := now() at time zone 'America/Sao_Paulo';
  v_tel text := regexp_replace(coalesce(dados->>'telefone', ''), '\D', '', 'g');
  v_dia date;
  v_hora int;
  v_id uuid;
begin
  if length(v_tel) in (12, 13) and v_tel like '55%' then v_tel := substr(v_tel, 3); end if;
  if length(v_tel) not in (10, 11) then raise exception 'Escreva o telefone com DDD.'; end if;
  if coalesce(dados->>'dia', '') !~ '^[0-9]{4}-[0-9]{2}-[0-9]{2}$' or coalesce(dados->>'hora', '') !~ '^[0-9]{1,2}$' then
    raise exception 'Escolha o dia e o horário.';
  end if;
  v_dia := (dados->>'dia')::date;
  v_hora := (dados->>'hora')::int;
  if extract(isodow from v_dia) > 5 or v_hora < 8 or v_hora > 17
     or v_dia < agora::date or v_dia > agora::date + 30
     or (v_dia = agora::date and v_hora <= extract(hour from agora))
     or exists(select 1 from public.datas_fechadas f where f.dia in (to_char(v_dia, 'MM-DD'), to_char(v_dia, 'YYYY-MM-DD'))) then
    raise exception 'Esse horário não está disponível. Escolha outro.';
  end if;
  perform pg_advisory_xact_lock(4712); -- dois pedidos ao mesmo tempo não passam do limite
  perform privado.apaga_pedidos_velhos();
  if (select count(*) from public.agendamentos a where a.telefone = v_tel
      and (a.criado_em at time zone 'America/Sao_Paulo')::date = agora::date) >= 3 then
    raise exception 'Esse telefone já fez 3 pedidos hoje. Fale com a loja pelo WhatsApp.';
  end if;
  if (select count(*) from public.agendamentos a where a.dia = v_dia and a.hora = v_hora and a.status <> 'recusado') >= 2 then
    raise exception 'Esse horário lotou. Escolha outro.';
  end if;
  insert into public.agendamentos (nome, telefone, marca, modelo, defeito, observacao, dia, hora)
  values (btrim(dados->>'nome'), v_tel, btrim(coalesce(dados->>'marca', '')), btrim(coalesce(dados->>'modelo', '')),
    btrim(dados->>'defeito'), btrim(coalesce(dados->>'observacao', '')), v_dia, v_hora)
  returning id into v_id;
  return v_id;
end $$;

revoke execute on function privado.apaga_pedidos_velhos() from public;
revoke execute on function public.criar_agendamento(jsonb) from public, anon, authenticated;
grant execute on function public.criar_agendamento(jsonb) to service_role;
revoke execute on function public.limpar_agendamentos() from public, anon;
grant execute on function public.limpar_agendamentos() to authenticated;

commit;
