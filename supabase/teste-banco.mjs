// Testa o banco.sql em um Postgres local descartável (PGlite), sem tocar no Supabase.
// Uso, a partir de uma pasta qualquer fora do projeto:
//   npm install @electric-sql/pglite
//   PGLITE=<pasta>/node_modules/@electric-sql/pglite/dist/index.js node supabase/teste-banco.mjs
import { readFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
const { PGlite } = await import(process.env.PGLITE ? pathToFileURL(process.env.PGLITE).href : '@electric-sql/pglite');
const db = new PGlite();

// imitação mínima do que o Supabase já traz pronto
await db.exec(`
 create role anon; create role authenticated; create role service_role bypassrls;
 create schema auth;
 create table auth.users(id uuid primary key default gen_random_uuid(), email text, raw_user_meta_data jsonb, email_confirmed_at timestamptz);
 create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('teste.uid', true), '')::uuid $$;
 grant usage on schema auth, public to anon, authenticated, service_role;
 grant execute on function auth.uid() to anon, authenticated, service_role;
`);
await db.exec(readFileSync(new URL('banco.sql', import.meta.url), 'utf8'));

let falhas = 0;
const confere = (nome, ok) => { console.log((ok ? 'ok    ' : 'FALHOU ') + nome); if (!ok) falhas++; };
const dono = async (sql, p) => (await db.query(sql, p)).rows;
async function como(uid, sql, p) {
  await db.exec(`select set_config('teste.uid','${uid}',false); set role ${uid ? 'authenticated' : 'anon'};`);
  try { return (await db.query(sql, p)).rows; } finally { await db.exec('reset role'); }
}
const nega = async (nome, uid, sql, p) => {
  try { const r = await como(uid, sql + ' returning *', p); confere(nome, r.length === 0); } catch { confere(nome, true); }
};
const erro = async (nome, f) => { try { await f(); confere(nome, false); } catch { confere(nome, true); } };

async function conta(email, cargo, meta = {}) {
  const [{ id }] = await dono('insert into auth.users(email,raw_user_meta_data) values($1,$2) returning id', [email, { nome: email.split('@')[0], ...meta }]);
  if (cargo) await dono('update public.perfis set cargo=$2 where id=$1', [id, cargo]);
  await dono('update auth.users set email_confirmed_at=now() where id=$1', [id]);
  return id;
}

const admin = await conta('admin@x.com', 'administrador');
const gerente = await conta('gerente@x.com', 'gerente');
const atendente = await conta('atend@x.com', 'atendente');
const tec1 = await conta('tec1@x.com', 'tecnico');
const tec2 = await conta('tec2@x.com', 'tecnico');

// cliente de balcão, depois cria conta com o mesmo e-mail
const [balcao] = await como(atendente, `insert into clientes(nome,telefone,email) values('Ana','1199','ana@x.com') returning id`);
const [ap] = await como(atendente, `insert into aparelhos(cliente_id,marca,modelo) values($1,'Samsung','A32') returning id`, [balcao.id]);
const [os1] = await como(atendente, `insert into ordens(cliente_id,aparelho_id,defeito,valor,tecnico_id) values($1,$2,'tela',390,$3) returning id`, [balcao.id, ap.id, tec1]);
const [os2] = await como(atendente, `insert into ordens(cliente_id,aparelho_id,defeito,valor) values($1,$2,'bateria',200) returning id`, [balcao.id, ap.id]);
const ana = await conta('ana@x.com', null, { cargo: 'administrador' });
const bia = await conta('bia@x.com');

confere('conta nova nasce como cliente', (await dono('select cargo from perfis where id=$1', [ana]))[0].cargo === 'cliente');
confere('conta confirmada herda o cadastro do balcão', (await como(ana, 'select * from ordens')).length === 2);
confere('outro cliente não vê ordens alheias', (await como(bia, 'select * from ordens')).length === 0);
confere('outro cliente não vê aparelhos alheios', (await como(bia, 'select * from aparelhos')).length === 0);
await nega('outro cliente não cria aparelho para a Ana', bia, `insert into aparelhos(cliente_id,marca,modelo) values('${balcao.id}','Xiaomi','x')`);
await erro('visitante sem login não lê nada', () => como('', 'select * from ordens'));
for (const [nome, uid] of [['cliente', ana], ['atendente', atendente], ['técnico', tec1], ['gerente', gerente], ['administrador', admin]])
  await nega(`${nome} não muda o próprio cargo`, uid, `update perfis set cargo='administrador' where id='${uid}'`);

await como(gerente, 'insert into ordem_custos values($1,120)', [os1.id]);
await como(atendente, `insert into ordem_notas(ordem_id,texto) values($1,'interno')`, [os1.id]);
for (const [nome, uid] of [['cliente', ana], ['atendente', atendente], ['técnico', tec1]]) {
  confere(`${nome} não vê custo`, (await como(uid, 'select * from ordem_custos')).length === 0);
  confere(`${nome} não vê custo no histórico`, (await como(uid, `select * from ordem_historico where campo='custo_peca'`)).length === 0);
  await erro(`${nome} não vê relatório`, () => como(uid, `select * from relatorio('2000-01-01','2100-01-01')`));
}
confere('cliente não vê observações', (await como(ana, 'select * from ordem_notas')).length === 0);
confere('cliente não lê histórico direto', (await como(ana, 'select * from ordem_historico')).length === 0);
confere('cliente vê histórico de status', (await como(ana, 'select * from historico_do_cliente($1)', [os1.id])).length === 1);
confere('cliente não vê histórico alheio', (await como(bia, 'select * from historico_do_cliente($1)', [os1.id])).length === 0);
await nega('cliente não altera a ordem', ana, `update ordens set valor=1`);

confere('técnico vê só a ordem dele', (await como(tec1, 'select * from ordens')).length === 1);
confere('outro técnico não vê', (await como(tec2, 'select * from ordens')).length === 0);
confere('outro técnico não vê observações', (await como(tec2, 'select * from ordem_notas')).length === 0);
confere('técnico não lê a tabela de clientes', (await como(tec1, 'select * from clientes')).length === 0);
confere('técnico recebe nome e telefone', (await como(tec1, 'select * from contatos_das_minhas_ordens()'))[0]?.telefone === '1199');
confere('técnico vê o aparelho da ordem', (await como(tec1, 'select * from aparelhos')).length === 1);
await nega('técnico não altera valor', tec1, `update ordens set valor=1`);
await como(tec1, `select mudar_status($1,'em_conserto')`, [os1.id]);
confere('técnico muda status', (await dono('select status from ordens where id=$1', [os1.id]))[0].status === 'em_conserto');
await erro('técnico não registra entrega', () => como(tec1, `select mudar_status($1,'entregue')`, [os1.id]));
await erro('técnico não muda ordem de outro', () => como(tec2, `select mudar_status($1,'pronto')`, [os1.id]));
await como(tec1, `insert into ordem_notas(ordem_id,texto) values($1,'troquei')`, [os1.id]);
await nega('técnico não anota em ordem alheia', tec1, `insert into ordem_notas(ordem_id,texto) values('${os2.id}','x')`);

await como(atendente, `update ordens set status='entregue' where id=$1`, [os1.id]);
const [r] = await como(gerente, `select * from relatorio('2000-01-01','2100-01-01')`);
confere('relatório soma faturamento, custo e lucro', +r.faturamento === 390 && +r.custo === 120 && +r.lucro === 270);
confere('gerente não vê a lista de usuários', (await como(gerente, 'select * from perfis')).length === 1);
confere('administrador vê todos os usuários', (await como(admin, 'select * from perfis')).length === 7);
await erro('não dá para desativar o último administrador', () => dono('update perfis set ativo=false where id=$1', [admin]));
await erro('não dá para rebaixar o último administrador', () => dono(`update perfis set cargo='gerente' where id=$1`, [admin]));
await erro('não dá para apagar o último administrador', () => dono('delete from auth.users where id=$1', [admin]));

await dono('update perfis set ativo=false where id=$1', [tec1]);
confere('desativado perde o acesso na hora', (await como(tec1, 'select * from ordens')).length === 0);
confere('desativado não recebe contatos', (await como(tec1, 'select * from contatos_das_minhas_ordens()')).length === 0);
confere('histórico do desativado continua', (await dono('select * from ordem_historico where autor_id=$1', [tec1])).length > 0);
await erro('não dá para escolher técnico desativado', () => como(atendente, 'update ordens set tecnico_id=$1 where id=$2', [tec1, os2.id]));

// cadastro único
const [sem] = await como(atendente, `insert into clientes(nome,telefone) values('Caio','1188') returning id`);
const [apc] = await como(atendente, `insert into aparelhos(cliente_id,marca,modelo) values($1,'Motorola','G54') returning id`, [sem.id]);
await como(atendente, `insert into ordens(cliente_id,aparelho_id,defeito) values($1,$2,'tela')`, [sem.id, apc.id]);
const caio = await conta('caio@x.com');
const [dele] = await dono('select id from clientes where usuario_id=$1', [caio]);
await erro('cliente não une cadastros', () => como(caio, 'select unir_clientes($1,$2)', [sem.id, dele.id]));
await como(atendente, 'select unir_clientes($1,$2)', [sem.id, dele.id]);
confere('após unir, o cliente vê a ordem do balcão', (await como(caio, 'select * from ordens')).length === 1);
confere('após unir, sobra um cadastro', (await dono(`select * from clientes where nome in ('Caio','caio')`)).length === 1);

// a Edge Function usa o papel service_role
await db.exec('set role service_role');
confere('servidor troca o cargo', (await db.query(`update public.perfis set cargo='gerente' where id=$1 returning id`, [tec2])).rows.length === 1);
await erro('servidor não remove o último administrador', () => db.query(`update public.perfis set ativo=false where id=$1`, [admin]));
await db.exec('reset role');

console.log(falhas ? `\n${falhas} teste(s) falharam.` : '\nTodos os testes passaram.');
process.exit(falhas ? 1 : 0);
