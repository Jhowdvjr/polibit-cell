-- Polibit Cell: tabelas, regras de acesso e funções.
-- Rode o arquivo inteiro UMA vez no painel do Supabase: SQL Editor > New query > Run.
begin;

create schema if not exists privado; -- não é exposto pela API

create type public.cargo as enum ('cliente','atendente','tecnico','gerente','administrador');
create type public.status_ordem as enum ('recebido','em_analise','aguardando_aprovacao','aguardando_peca','em_conserto','pronto','entregue','cancelado');

-- ===== Tabelas =====
create table public.perfis (
  id uuid primary key references auth.users(id) on delete cascade,
  nome text not null default '' check (length(nome) <= 80),
  telefone text not null default '' check (length(telefone) <= 20),
  email text not null default '',
  cargo public.cargo not null default 'cliente',
  ativo boolean not null default true,
  criado_em timestamptz not null default now()
);

create table public.clientes (
  id uuid primary key default gen_random_uuid(),
  usuario_id uuid unique references auth.users(id) on delete set null, -- vazio: cliente de balcão sem conta
  nome text not null check (length(btrim(nome)) between 1 and 80),
  telefone text not null default '' check (length(telefone) <= 20),
  email text check (email = lower(email) and length(email) <= 254),
  criado_em timestamptz not null default now()
);
create unique index clientes_email on public.clientes (email);

create table public.aparelhos (
  id uuid primary key default gen_random_uuid(),
  cliente_id uuid not null references public.clientes(id) on delete cascade,
  marca text not null check (marca in ('Samsung','Apple (iPhone)','Motorola','Xiaomi','Outra')),
  modelo text not null check (length(btrim(modelo)) between 1 and 60),
  criado_em timestamptz not null default now(),
  unique (id, cliente_id)
);
create index aparelhos_cliente on public.aparelhos (cliente_id);

create table public.ordens (
  id uuid primary key default gen_random_uuid(),
  numero bigint generated always as identity unique,
  cliente_id uuid not null references public.clientes(id),
  aparelho_id uuid not null,
  defeito text not null check (length(btrim(defeito)) between 1 and 500),
  valor numeric(10,2) check (valor >= 0),
  prazo date,
  tecnico_id uuid references public.perfis(id),
  status public.status_ordem not null default 'recebido',
  entregue_em timestamptz,
  criado_em timestamptz not null default now(),
  atualizado_em timestamptz not null default now(),
  -- o aparelho tem de ser do mesmo cliente da ordem
  foreign key (aparelho_id, cliente_id) references public.aparelhos (id, cliente_id) on update cascade
);
create index ordens_cliente on public.ordens (cliente_id);
create index ordens_aparelho on public.ordens (aparelho_id);
create index ordens_tecnico on public.ordens (tecnico_id);
create index ordens_status on public.ordens (status);

-- custo fica separado: só gerente e administrador enxergam
create table public.ordem_custos (
  ordem_id uuid primary key references public.ordens(id) on delete cascade,
  custo_peca numeric(10,2) not null check (custo_peca >= 0)
);

-- observações internas: o cliente nunca vê
create table public.ordem_notas (
  id bigint generated always as identity primary key,
  ordem_id uuid not null references public.ordens(id) on delete cascade,
  autor_id uuid not null default auth.uid(),
  autor_nome text not null default '',
  texto text not null check (length(btrim(texto)) between 1 and 1000),
  criado_em timestamptz not null default now()
);
create index notas_ordem on public.ordem_notas (ordem_id);

-- autor sem chave estrangeira de propósito: o histórico continua mesmo se a pessoa sair
create table public.ordem_historico (
  id bigint generated always as identity primary key,
  ordem_id uuid not null references public.ordens(id) on delete cascade,
  autor_id uuid,
  autor_nome text not null default '',
  campo text not null,
  de text,
  para text,
  criado_em timestamptz not null default now()
);
create index historico_ordem on public.ordem_historico (ordem_id);

-- ===== Quem está pedindo =====
-- Lido da tabela a cada consulta: desativar ou trocar o cargo vale na hora.
create function privado.meu_cargo() returns public.cargo
language sql stable security definer set search_path = '' as
$$ select cargo from public.perfis where id = auth.uid() and ativo $$;

create function privado.equipe_balcao() returns boolean
language sql stable security definer set search_path = '' as
$$ select coalesce(privado.meu_cargo() in ('atendente','gerente','administrador'), false) $$;

create function privado.gestao() returns boolean
language sql stable security definer set search_path = '' as
$$ select coalesce(privado.meu_cargo() in ('gerente','administrador'), false) $$;

create function privado.meu_cliente() returns uuid
language sql stable security definer set search_path = '' as
$$ select id from public.clientes where usuario_id = auth.uid() and privado.meu_cargo() is not null $$;

create function privado.minha_ordem_tecnica(o uuid) returns boolean
language sql stable security definer set search_path = '' as
$$ select exists(select 1 from public.ordens where id = o and tecnico_id = auth.uid() and privado.meu_cargo() = 'tecnico') $$;

create function privado.meu_aparelho_tecnico(a uuid) returns boolean
language sql stable security definer set search_path = '' as
$$ select exists(select 1 from public.ordens where aparelho_id = a and tecnico_id = auth.uid() and privado.meu_cargo() = 'tecnico') $$;

-- ===== Contas novas =====
-- Toda conta nasce como cliente, não importa o que o navegador envie.
create function privado.ao_criar_conta() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  insert into public.perfis (id, nome, telefone, email) values (
    new.id,
    left(coalesce(btrim(new.raw_user_meta_data->>'nome'), ''), 80),
    left(coalesce(btrim(new.raw_user_meta_data->>'telefone'), ''), 20),
    lower(coalesce(new.email, '')));
  return new;
end $$;

-- Só depois do e-mail confirmado a conta é ligada ao cadastro de cliente (e às ordens do balcão).
create function privado.ao_confirmar_email() returns trigger
language plpgsql security definer set search_path = '' as $$
declare p public.perfis;
begin
  if new.email_confirmed_at is null then return new; end if;
  select * into p from public.perfis where id = new.id;
  if p.cargo is distinct from 'cliente' or exists(select 1 from public.clientes where usuario_id = new.id) then return new; end if;
  update public.clientes set usuario_id = new.id where email = lower(new.email) and usuario_id is null;
  if not found then
    insert into public.clientes (usuario_id, nome, telefone, email)
    values (new.id, coalesce(nullif(p.nome, ''), 'Cliente'), p.telefone, lower(new.email))
    on conflict (email) do nothing;
  end if;
  return new;
end $$;

create trigger conta_criada after insert on auth.users for each row execute function privado.ao_criar_conta();
-- o nome dos gatilhos define a ordem: este roda depois de conta_criada
create trigger conta_ligada after insert or update of email_confirmed_at on auth.users for each row execute function privado.ao_confirmar_email();

-- ===== Nunca ficar sem administrador ativo =====
create function privado.protege_ultimo_admin() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if old.cargo = 'administrador' and old.ativo
     and (tg_op = 'DELETE' or new.cargo <> 'administrador' or not new.ativo) then
    perform pg_advisory_xact_lock(4711); -- evita dois pedidos ao mesmo tempo
    if not exists(select 1 from public.perfis where cargo = 'administrador' and ativo and id <> old.id) then
      raise exception 'O sistema precisa ter pelo menos um administrador ativo.';
    end if;
  end if;
  return case when tg_op = 'DELETE' then old else new end;
end $$;
create trigger ultimo_admin before update or delete on public.perfis for each row execute function privado.protege_ultimo_admin();

-- ===== Ordens: validações e histórico =====
create function privado.antes_da_ordem() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if new.tecnico_id is not null and (tg_op = 'INSERT' or new.tecnico_id is distinct from old.tecnico_id)
     and not exists(select 1 from public.perfis where id = new.tecnico_id and cargo = 'tecnico' and ativo) then
    raise exception 'Escolha um técnico ativo.';
  end if;
  if new.status <> 'entregue' then new.entregue_em := null;
  elsif tg_op = 'INSERT' or old.status <> 'entregue' then new.entregue_em := now();
  end if;
  new.atualizado_em := now();
  return new;
end $$;
create trigger ordem_antes before insert or update on public.ordens for each row execute function privado.antes_da_ordem();

create function privado.anota(o uuid, campo text, de text, para text) returns void
language sql security definer set search_path = '' as $$
  insert into public.ordem_historico (ordem_id, autor_id, autor_nome, campo, de, para)
  values (o, auth.uid(), coalesce((select nome from public.perfis where id = auth.uid()), 'sistema'), campo, de, para)
$$;

create function privado.historico_da_ordem() returns trigger
language plpgsql security definer set search_path = '' as $$
declare a jsonb := '{}'; n jsonb := to_jsonb(new); c text;
begin
  if tg_op = 'UPDATE' then a := to_jsonb(old); end if;
  foreach c in array array['status','valor','prazo','defeito'] loop
    if a->>c is distinct from n->>c then perform privado.anota(new.id, c, a->>c, n->>c); end if;
  end loop;
  if a->>'tecnico_id' is distinct from n->>'tecnico_id' then
    perform privado.anota(new.id, 'tecnico',
      (select nome from public.perfis where id = (a->>'tecnico_id')::uuid),
      (select nome from public.perfis where id = new.tecnico_id));
  end if;
  return new;
end $$;
create trigger ordem_depois after insert or update on public.ordens for each row execute function privado.historico_da_ordem();

create function privado.historico_do_custo() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if tg_op = 'INSERT' then perform privado.anota(new.ordem_id, 'custo_peca', null, new.custo_peca::text);
  elsif new.custo_peca <> old.custo_peca then perform privado.anota(new.ordem_id, 'custo_peca', old.custo_peca::text, new.custo_peca::text);
  end if;
  return new;
end $$;
create trigger custo_depois after insert or update on public.ordem_custos for each row execute function privado.historico_do_custo();

create function privado.assina_nota() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  new.autor_id := auth.uid();
  new.autor_nome := coalesce((select nome from public.perfis where id = auth.uid()), '');
  new.criado_em := now();
  return new;
end $$;
create trigger nota_assinada before insert on public.ordem_notas for each row execute function privado.assina_nota();

-- ===== Permissões =====
alter table public.perfis enable row level security;
alter table public.clientes enable row level security;
alter table public.aparelhos enable row level security;
alter table public.ordens enable row level security;
alter table public.ordem_custos enable row level security;
alter table public.ordem_notas enable row level security;
alter table public.ordem_historico enable row level security;

revoke all on public.perfis, public.clientes, public.aparelhos, public.ordens, public.ordem_custos, public.ordem_notas, public.ordem_historico from anon, authenticated;

-- perfis: ninguém altera pela API. Cargo e acesso só mudam pela Edge Function.
grant select on public.perfis to authenticated;
grant select, update on public.perfis to service_role;
create policy ver on public.perfis for select to authenticated
  using (id = (select auth.uid()) or (select privado.meu_cargo()) = 'administrador');

grant select, insert, update on public.clientes to authenticated;
grant select on public.clientes to service_role;
create policy ver on public.clientes for select to authenticated
  using ((select privado.equipe_balcao()) or id = (select privado.meu_cliente()));
create policy criar on public.clientes for insert to authenticated
  with check ((select privado.equipe_balcao()) and usuario_id is null);
create policy editar on public.clientes for update to authenticated
  using ((select privado.equipe_balcao())) with check ((select privado.equipe_balcao()));

grant select, insert, update, delete on public.aparelhos to authenticated;
create policy ver on public.aparelhos for select to authenticated
  using ((select privado.equipe_balcao()) or cliente_id = (select privado.meu_cliente()) or privado.meu_aparelho_tecnico(id));
create policy criar on public.aparelhos for insert to authenticated
  with check ((select privado.equipe_balcao()) or cliente_id = (select privado.meu_cliente()));
-- o cliente adiciona e remove, mas não altera: o aparelho pode já estar em uma ordem
create policy editar on public.aparelhos for update to authenticated
  using ((select privado.equipe_balcao())) with check ((select privado.equipe_balcao()));
create policy apagar on public.aparelhos for delete to authenticated
  using ((select privado.equipe_balcao()) or cliente_id = (select privado.meu_cliente()));

-- ordens: o técnico não tem permissão de UPDATE; muda o status só pela função mudar_status
grant select, insert, update on public.ordens to authenticated;
create policy ver on public.ordens for select to authenticated
  using ((select privado.equipe_balcao()) or cliente_id = (select privado.meu_cliente())
         or (tecnico_id = (select auth.uid()) and (select privado.meu_cargo()) = 'tecnico'));
create policy criar on public.ordens for insert to authenticated with check ((select privado.equipe_balcao()));
create policy editar on public.ordens for update to authenticated
  using ((select privado.equipe_balcao())) with check ((select privado.equipe_balcao()));

grant select, insert, update on public.ordem_custos to authenticated;
create policy gestao on public.ordem_custos for all to authenticated
  using ((select privado.gestao())) with check ((select privado.gestao()));

grant select, insert on public.ordem_notas to authenticated;
create policy ver on public.ordem_notas for select to authenticated
  using ((select privado.equipe_balcao()) or privado.minha_ordem_tecnica(ordem_id));
create policy criar on public.ordem_notas for insert to authenticated
  with check ((select privado.equipe_balcao()) or privado.minha_ordem_tecnica(ordem_id));

-- histórico: só leitura; quem escreve são os gatilhos. Custo aparece só para a gestão.
grant select on public.ordem_historico to authenticated;
create policy ver on public.ordem_historico for select to authenticated
  using ((select privado.gestao())
         or (campo <> 'custo_peca' and ((select privado.equipe_balcao()) or privado.minha_ordem_tecnica(ordem_id))));

-- ===== Funções chamadas pelo site =====
create function public.mudar_status(ordem uuid, novo public.status_ordem) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not privado.minha_ordem_tecnica(ordem) then raise exception 'Sem permissão.'; end if;
  if novo not in ('em_analise','aguardando_aprovacao','aguardando_peca','em_conserto','pronto') then
    raise exception 'Entrega e cancelamento são registrados no balcão.';
  end if;
  update public.ordens set status = novo where id = ordem and status not in ('entregue','cancelado');
  if not found then raise exception 'Essa ordem já foi encerrada.'; end if;
end $$;

-- o técnico recebe do cliente apenas nome e telefone
create function public.contatos_das_minhas_ordens() returns table (ordem_id uuid, nome text, telefone text)
language sql stable security definer set search_path = '' as $$
  select o.id, c.nome, c.telefone from public.ordens o join public.clientes c on c.id = o.cliente_id
  where o.tecnico_id = auth.uid() and privado.meu_cargo() = 'tecnico'
$$;

create function public.tecnicos() returns table (id uuid, nome text, ativo boolean)
language sql stable security definer set search_path = '' as $$
  select p.id, p.nome, (p.ativo and p.cargo = 'tecnico') from public.perfis p
  where privado.equipe_balcao() and (p.cargo = 'tecnico' or exists(select 1 from public.ordens o where o.tecnico_id = p.id))
  order by p.nome
$$;

-- o cliente vê o histórico de status, sem nomes da equipe
create function public.historico_do_cliente(ordem uuid) returns table (status text, quando timestamptz)
language sql stable security definer set search_path = '' as $$
  select h.para, h.criado_em from public.ordem_historico h join public.ordens o on o.id = h.ordem_id
  where o.id = ordem and o.cliente_id = privado.meu_cliente() and h.campo = 'status'
  order by h.id
$$;

create function public.atualizar_meus_dados(novo_nome text, novo_telefone text) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if privado.meu_cargo() is null then raise exception 'Sem permissão.'; end if;
  if length(btrim(novo_nome)) = 0 then raise exception 'Escreva seu nome.'; end if;
  update public.perfis set nome = btrim(novo_nome), telefone = btrim(novo_telefone) where id = auth.uid();
  update public.clientes set nome = btrim(novo_nome), telefone = btrim(novo_telefone) where usuario_id = auth.uid();
end $$;

-- cadastro único: junta o cadastro do balcão com o da conta criada no site
create function public.unir_clientes(balcao uuid, conta uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare b public.clientes; c public.clientes;
begin
  if not privado.equipe_balcao() then raise exception 'Sem permissão.'; end if;
  select * into b from public.clientes where id = balcao for update;
  select * into c from public.clientes where id = conta for update;
  if b.id is null or c.id is null or b.id = c.id or b.usuario_id is not null or c.usuario_id is null then
    raise exception 'Esses cadastros não podem ser unidos.';
  end if;
  update public.aparelhos set cliente_id = b.id where cliente_id = c.id; -- as ordens acompanham
  delete from public.clientes where id = c.id;
  update public.clientes set usuario_id = c.usuario_id, email = c.email where id = b.id;
end $$;
revoke execute on function public.unir_clientes(uuid, uuid) from public, anon;
grant execute on function public.unir_clientes(uuid, uuid) to authenticated;

-- faturamento e custo contam as ordens entregues no período (datas de São Paulo)
create function public.relatorio(inicio date, fim date)
returns table (abertas bigint, entregues bigint, faturamento numeric, custo numeric, lucro numeric, sem_custo bigint)
language plpgsql stable security definer set search_path = '' as $$
#variable_conflict use_column
begin
  if not privado.gestao() then raise exception 'Sem permissão.'; end if;
  return query
  with e as (
    select o.valor, c.custo_peca from public.ordens o left join public.ordem_custos c on c.ordem_id = o.id
    where (o.entregue_em at time zone 'America/Sao_Paulo')::date between inicio and fim)
  select
    (select count(*) from public.ordens o where (o.criado_em at time zone 'America/Sao_Paulo')::date between inicio and fim),
    count(*),
    coalesce(sum(e.valor), 0),
    coalesce(sum(e.custo_peca), 0),
    coalesce(sum(e.valor), 0) - coalesce(sum(e.custo_peca), 0),
    count(*) filter (where e.custo_peca is null)
  from e;
end $$;

revoke execute on all functions in schema privado from public;
grant usage on schema privado to authenticated;
grant execute on function privado.meu_cargo(), privado.equipe_balcao(), privado.gestao(), privado.meu_cliente(),
  privado.minha_ordem_tecnica(uuid), privado.meu_aparelho_tecnico(uuid) to authenticated;

revoke execute on function public.mudar_status(uuid, public.status_ordem), public.contatos_das_minhas_ordens(), public.tecnicos(),
  public.historico_do_cliente(uuid), public.atualizar_meus_dados(text, text), public.relatorio(date, date) from public, anon;
grant execute on function public.mudar_status(uuid, public.status_ordem), public.contatos_das_minhas_ordens(), public.tecnicos(),
  public.historico_do_cliente(uuid), public.atualizar_meus_dados(text, text), public.relatorio(date, date) to authenticated;

-- contas que já existiam antes deste arquivo
insert into public.perfis (id, email, nome)
select id, lower(coalesce(email, '')), left(coalesce(raw_user_meta_data->>'nome', ''), 80) from auth.users
on conflict (id) do nothing;
update auth.users set email_confirmed_at = email_confirmed_at where email_confirmed_at is not null;

commit;
