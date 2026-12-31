-- Polibit Cell, migração 2: uso diário do painel (novo atendimento e busca).
-- SQL Editor > New query > Run, depois da migração 1 e ANTES de publicar o site novo.
-- Só cria funções: não altera nem apaga dados, e pode ser rodada de novo sem problema.
-- As três funções são "security invoker": valem as mesmas regras de acesso das tabelas.
begin;

-- o texto buscado está no nome, ou os dígitos estão no telefone (com ou sem parênteses, espaço e traço)
create or replace function privado.combina(busca text, nome text, telefone text) returns boolean
language sql immutable set search_path = '' as $$
  select position(lower(btrim(busca)) in lower(nome)) > 0
    or (busca !~ '[[:alpha:]]' and length(regexp_replace(busca, '\D', '', 'g')) >= 3
        and position(regexp_replace(busca, '\D', '', 'g') in regexp_replace(telefone, '\D', '', 'g')) > 0)
$$;
revoke execute on function privado.combina(text, text, text) from public;
grant execute on function privado.combina(text, text, text) to authenticated;

create or replace function public.buscar_clientes(busca text) returns setof public.clientes
language sql stable security invoker set search_path = '' as $$
  select c.* from public.clientes c where btrim(busca) = '' or privado.combina(busca, c.nome, c.telefone)
$$;

-- por número da ordem, nome ou telefone do cliente; o técnico usa os contatos das ordens dele
create or replace function public.buscar_ordens(busca text) returns setof public.ordens
language sql stable security invoker set search_path = '' as $$
  select o.* from public.ordens o
  where btrim(busca) = ''
    or o.numero = case when btrim(busca) ~ '^#?[0-9]{1,15}$' then ltrim(btrim(busca), '#')::bigint end
    or exists(select 1 from public.clientes c where c.id = o.cliente_id and privado.combina(busca, c.nome, c.telefone))
    or o.id in (select k.ordem_id from public.contatos_das_minhas_ordens() k where privado.combina(busca, k.nome, k.telefone))
$$;

-- cliente, aparelho e ordem de uma vez: se qualquer parte falhar, nada é gravado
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
  insert into public.ordens (cliente_id, aparelho_id, defeito, valor, prazo, tecnico_id)
  values (v_cliente, v_aparelho, btrim(dados->>'defeito'), nullif(dados->>'valor', '')::numeric,
    nullif(dados->>'prazo', '')::date, nullif(dados->>'tecnico_id', '')::uuid)
  returning id, numero into v_ordem, v_numero;
  -- só a gestão grava custo: para outro cargo, a regra da tabela desfaz tudo
  if nullif(dados->>'custo', '') is not null then
    insert into public.ordem_custos (ordem_id, custo_peca) values (v_ordem, (dados->>'custo')::numeric);
  end if;
  return jsonb_build_object('id', v_ordem, 'numero', v_numero, 'cliente_id', v_cliente);
end $$;

revoke execute on function public.buscar_clientes(text), public.buscar_ordens(text), public.novo_atendimento(jsonb) from public, anon;
grant execute on function public.buscar_clientes(text), public.buscar_ordens(text), public.novo_atendimento(jsonb) to authenticated;

commit;
