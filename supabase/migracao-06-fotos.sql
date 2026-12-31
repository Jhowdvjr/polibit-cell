-- Polibit Cell, migração 6: fotos do aparelho na entrada.
-- SQL Editor > New query > Run, depois da migração 5 e ANTES de publicar o site novo.
-- Cria um armazenamento privado e as regras de acesso. Pode ser rodada de novo.
begin;

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('fotos-entrada', 'fotos-entrada', false, 2097152, array['image/jpeg'])
on conflict (id) do update set public = false, file_size_limit = excluded.file_size_limit, allowed_mime_types = excluded.allowed_mime_types;

-- o caminho do arquivo é "<id da ordem>/<nome>.jpg". Balcão e gestão: todas. Técnico: só as ordens dele.
create or replace function privado.pode_foto(caminho text) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists(select 1 from public.ordens o where o.id::text = split_part(caminho, '/', 1)
    and (privado.equipe_balcao() or privado.minha_ordem_tecnica(o.id)))
$$;
revoke execute on function privado.pode_foto(text) from public;
grant execute on function privado.pode_foto(text) to authenticated;

drop policy if exists polibit_fotos_ver on storage.objects;
create policy polibit_fotos_ver on storage.objects for select to authenticated
  using (bucket_id = 'fotos-entrada' and privado.pode_foto(name));
drop policy if exists polibit_fotos_enviar on storage.objects;
create policy polibit_fotos_enviar on storage.objects for insert to authenticated
  with check (bucket_id = 'fotos-entrada' and privado.pode_foto(name));
drop policy if exists polibit_fotos_apagar on storage.objects;
create policy polibit_fotos_apagar on storage.objects for delete to authenticated
  using (bucket_id = 'fotos-entrada' and (select privado.equipe_balcao()));

-- prazo de guarda: 6 meses depois da entrega. O painel apaga os arquivos pela API de armazenamento.
create or replace function public.fotos_vencidas() returns setof text
language sql stable security definer set search_path = '' as $$
  select f.name from storage.objects f join public.ordens o on o.id::text = split_part(f.name, '/', 1)
  where privado.equipe_balcao() and f.bucket_id = 'fotos-entrada'
    and o.status = 'entregue' and o.entregue_em < now() - interval '6 months'
  limit 100
$$;
revoke execute on function public.fotos_vencidas() from public, anon;
grant execute on function public.fotos_vencidas() to authenticated;

commit;
