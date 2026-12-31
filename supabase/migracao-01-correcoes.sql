-- Polibit Cell, migração 1: correções. Para um banco que já rodou o banco.sql.
-- SQL Editor > New query > Run. Não apaga nenhum dado e pode ser rodada de novo sem problema.
-- Rode ANTES de publicar o site novo.
begin;

-- 1. A data de entrega não muda enquanto a ordem continuar entregue
create or replace function privado.antes_da_ordem() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if new.tecnico_id is not null and (tg_op = 'INSERT' or new.tecnico_id is distinct from old.tecnico_id)
     and not exists(select 1 from public.perfis where id = new.tecnico_id and cargo = 'tecnico' and ativo) then
    raise exception 'Escolha um técnico ativo.';
  end if;
  if new.status <> 'entregue' then new.entregue_em := null;
  elsif tg_op = 'INSERT' or old.status <> 'entregue' then new.entregue_em := now();
  else new.entregue_em := old.entregue_em;
  end if;
  new.atualizado_em := now();
  return new;
end $$;

-- 2. Em clientes, a equipe edita só nome, telefone e e-mail (a conta ligada só muda pelas funções do banco)
revoke update on public.clientes from authenticated;
grant update (nome, telefone, email) on public.clientes to authenticated;

-- 3. A gestão pode apagar o custo da peça, e isso fica no histórico
grant delete on public.ordem_custos to authenticated;

create or replace function privado.historico_do_custo() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if tg_op = 'INSERT' then perform privado.anota(new.ordem_id, 'custo_peca', null, new.custo_peca::text);
  elsif tg_op = 'DELETE' then
    -- se a própria ordem está sendo apagada, não há histórico para escrever
    if exists(select 1 from public.ordens where id = old.ordem_id) then
      perform privado.anota(old.ordem_id, 'custo_peca', old.custo_peca::text, null);
    end if;
  elsif new.custo_peca <> old.custo_peca then perform privado.anota(new.ordem_id, 'custo_peca', old.custo_peca::text, new.custo_peca::text);
  end if;
  return null; -- gatilho "after": o retorno é ignorado
end $$;
drop trigger if exists custo_depois on public.ordem_custos;
create trigger custo_depois after insert or update or delete on public.ordem_custos for each row execute function privado.historico_do_custo();

commit;
