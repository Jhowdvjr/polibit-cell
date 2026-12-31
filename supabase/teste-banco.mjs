// Testa o banco.sql e as migrações em um Postgres local descartável (PGlite), sem tocar no Supabase.
// Uso, a partir de uma pasta qualquer fora do projeto:
//   npm install @electric-sql/pglite
//   PGLITE=<pasta>/node_modules/@electric-sql/pglite/dist/index.js node supabase/teste-banco.mjs
import { readFileSync, readdirSync } from 'node:fs';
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
 create schema storage;
 create table storage.buckets(id text primary key, name text, public boolean, file_size_limit bigint, allowed_mime_types text[]);
 create table storage.objects(id uuid primary key default gen_random_uuid(), bucket_id text, name text);
 alter table storage.objects enable row level security;
 grant usage on schema storage to anon, authenticated; grant select, insert, delete on storage.objects to anon, authenticated;
`);
const sql = (nome) => readFileSync(new URL(nome, import.meta.url), 'utf8');
await db.exec(sql('banco.sql'));
const migracoes = readdirSync(new URL('.', import.meta.url)).filter((f) => /^migracao-.*\.sql$/.test(f)).sort();
for (const m of migracoes.filter((f) => f < 'migracao-03')) await db.exec(sql(m));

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

// ===== migração 1 =====
const entrega = async () => (await dono('select entregue_em::text as e from ordens where id=$1', [os1.id]))[0].e;
await dono(`update ordens set status='entregue' where id=$1`, [os2.id]);
const antes = await entrega();
await como(atendente, `update ordens set entregue_em='2000-01-01' where id=$1`, [os1.id]);
await como(atendente, `update ordens set entregue_em=null, valor=400 where id=$1`, [os1.id]);
confere('data de entrega não muda em ordem entregue', !!antes && (await entrega()) === antes);
await como(atendente, `update ordens set status='pronto' where id=$1`, [os1.id]);
confere('reabrir a ordem limpa a data de entrega', (await entrega()) === null);

await como(atendente, `update clientes set nome='Ana B', telefone='1100', email='ana@x.com' where id=$1`, [balcao.id]);
confere('balcão edita nome, telefone e e-mail', (await dono('select nome from clientes where id=$1', [balcao.id]))[0].nome === 'Ana B');
for (const [coluna, valor] of [['usuario_id', `'${bia}'`], ['usuario_id', 'null'], ['criado_em', 'now()'], ['id', 'gen_random_uuid()']])
  await erro(`balcão não altera clientes.${coluna} = ${valor.startsWith("'") ? 'outra conta' : valor}`, () => como(atendente, `update clientes set ${coluna}=${valor} where id=$1`, [balcao.id]));
await como(ana, `select atualizar_meus_dados('Ana', '1199')`);
confere('cliente ainda atualiza os próprios dados', (await dono('select nome from clientes where id=$1', [balcao.id]))[0].nome === 'Ana');

await nega('atendente não apaga custo', atendente, `delete from ordem_custos where ordem_id='${os1.id}'`);
await nega('cliente não apaga custo', ana, `delete from ordem_custos where ordem_id='${os1.id}'`);
await como(gerente, 'delete from ordem_custos where ordem_id=$1', [os1.id]);
confere('gerente apaga o custo', (await dono('select * from ordem_custos where ordem_id=$1', [os1.id])).length === 0);
const h = await dono(`select de, para from ordem_historico where ordem_id=$1 and campo='custo_peca' order by id desc limit 1`, [os1.id]);
confere('exclusão do custo fica no histórico', +h[0].de === 120 && h[0].para === null);
await dono('insert into ordem_custos values($1,50)', [os2.id]);
await dono('delete from ordens where id=$1', [os2.id]);
confere('apagar uma ordem com custo não dá erro', (await dono('select * from ordem_custos where ordem_id=$1', [os2.id])).length === 0);

// rodar as migrações de novo, com o banco em uso, não perde nada
const contagem = async () => JSON.stringify(await dono(`select (select count(*) from clientes) c, (select count(*) from aparelhos) a,
  (select count(*) from ordens) o, (select count(*) from ordem_custos) k, (select count(*) from ordem_historico) h`));
const cheio = await contagem();
for (const m of migracoes.filter((f) => f < 'migracao-03')) await db.exec(sql(m));
confere('migrações rodam de novo sem perder dados', (await contagem()) === cheio);

// administrador promove cliente: a Edge Function faz este update
await db.exec('set role service_role');
await db.query(`update public.perfis set cargo='atendente' where id=$1`, [bia]);
await db.exec('reset role');
confere('cliente promovido passa a ver o balcão', (await como(bia, 'select * from clientes')).length > 1);

// ===== migração 2 =====
const atende = (uid, dados) => como(uid, 'select novo_atendimento($1::jsonb) r', [JSON.stringify(dados)]).then((l) => l[0].r);
const novo = { nome: 'Duda Lima', telefone: '(11) 98888-7777', email: 'DUDA@x.com', marca: 'Samsung', modelo: 'A15', defeito: 'tela', valor: '', prazo: '', tecnico_id: '' };
const feito = await atende(atendente, novo);
confere('novo atendimento cria cliente, aparelho e ordem', !!feito.numero
  && (await dono('select 1 from ordens o join aparelhos a on a.id=o.aparelho_id join clientes c on c.id=o.cliente_id where o.id=$1 and c.email=$2', [feito.id, 'duda@x.com'])).length === 1);
const antesDeFalhar = await contagem();
for (const [nome, uid, dados] of [
  ['defeito vazio', atendente, { ...novo, email: '', defeito: ' ' }],
  ['marca inválida', atendente, { ...novo, email: '', marca: 'Nokia' }],
  ['e-mail repetido', atendente, novo],
  ['telefone vazio', atendente, { ...novo, email: '', telefone: ' ' }],
  ['custo enviado por atendente', atendente, { ...novo, email: '', custo: '10' }],
  ['aparelho de outro cliente', atendente, { cliente_id: balcao.id, aparelho_id: apc.id, defeito: 'x' }],
  ['pedido do técnico', tec2, novo], ['pedido do cliente', ana, novo], ['sem login', '', novo],
]) await erro(`novo atendimento recusa: ${nome}`, () => atende(uid, dados));
confere('nada fica gravado pela metade', (await contagem()) === antesDeFalhar);
const [apDuda] = await dono('select id from aparelhos where cliente_id=$1', [feito.cliente_id]);
const repetido = await atende(gerente, { cliente_id: feito.cliente_id, aparelho_id: apDuda.id, defeito: 'bateria', custo: '35' });
confere('atendimento de cliente e aparelho existentes, com custo', repetido.cliente_id === feito.cliente_id
  && +(await dono('select custo_peca from ordem_custos where ordem_id=$1', [repetido.id]))[0].custo_peca === 35
  && (await dono('select 1 from aparelhos where cliente_id=$1', [feito.cliente_id])).length === 1);

const acha = async (uid, texto) => (await como(uid, 'select id from buscar_ordens($1)', [texto])).map((l) => l.id);
for (const texto of ['duda', 'LIMA', '11988887777', '98888-7777', '(11) 98888'])
  confere(`busca de ordens por "${texto}"`, (await acha(atendente, texto)).length === 2);
for (const texto of [String(feito.numero), '#' + feito.numero])
  confere(`busca por número "${texto}"`, (await acha(atendente, texto)).join() === feito.id);
confere('busca sem resultado', (await acha(atendente, 'zzz')).length === 0 && (await acha(atendente, '%')).length === 0);
confere('busca de clientes por telefone', (await como(atendente, 'select * from buscar_clientes($1)', ['98888 7777'])).length === 1);
confere('cliente não acha os outros pela busca', (await como(ana, 'select * from buscar_clientes($1)', ['duda'])).length === 0 && (await acha(ana, 'duda')).length === 0);
await como(atendente, 'update ordens set tecnico_id=$1 where id=$2', [(await conta('tec3@x.com', 'tecnico')), feito.id]);
const [{ tecnico_id: tec3 }] = await dono('select tecnico_id from ordens where id=$1', [feito.id]);
confere('técnico acha só a ordem dele, por nome ou telefone', (await acha(tec3, 'duda')).join() === feito.id && (await acha(tec3, '98888')).join() === feito.id);
await erro('visitante não usa a busca', () => como('', `select * from buscar_ordens('')`));

// ===== migração 3 =====
// simula ordens antigas: uma entregue, reaberta e entregue de novo
const [velha] = await como(atendente, `insert into ordens(cliente_id,aparelho_id,defeito,valor) values($1,$2,'antiga',100) returning id`, [balcao.id, ap.id]);
for (const s of ['entregue', 'pronto', 'entregue']) await como(atendente, 'update ordens set status=$2 where id=$1', [velha.id, s]);
await dono(`update ordem_historico set criado_em='2026-01-10 12:00Z' where id=(select min(id) from ordem_historico where ordem_id=$1 and para='entregue')`, [velha.id]);
const atualizadoAntes = (await dono('select atualizado_em::text t from ordens where id=$1', [velha.id]))[0].t;
for (const m of migracoes.filter((f) => f >= 'migracao-03')) await db.exec(sql(m));
const primeira = async (id) => (await dono(`select to_char(primeira_entrega_em at time zone 'UTC','YYYY-MM-DD') d from ordens where id=$1`, [id]))[0].d;
confere('ordens antigas ganham a data da primeira entrega', (await primeira(velha.id)) === '2026-01-10');
confere('o preenchimento não muda "atualizado em"', (await dono('select atualizado_em::text t from ordens where id=$1', [velha.id]))[0].t === atualizadoAntes);
await como(atendente, `update ordens set status='pronto' where id=$1`, [velha.id]);
await como(atendente, `update ordens set status='entregue', primeira_entrega_em=now() where id=$1`, [velha.id]);
confere('reabrir e entregar de novo não renova a garantia', (await primeira(velha.id)) === '2026-01-10');
const [nova] = await como(atendente, `insert into ordens(cliente_id,aparelho_id,defeito,primeira_entrega_em) values($1,$2,'x','2000-01-01') returning id`, [balcao.id, ap.id]);
confere('ordem não entregue não tem data de garantia', (await primeira(nova.id)) === null);
await como(atendente, `update ordens set status='entregue', valor=50, tipo_defeito='Tela', tecnico_id=null where id=$1`, [nova.id]);
confere('primeira entrega é registrada', !!(await primeira(nova.id)));
await erro('tipo de defeito fora da lista é recusado', () => como(atendente, `update ordens set tipo_defeito='xyz' where id=$1`, [nova.id]));

const t3 = await atende(atendente, { ...novo, email: '', tipo_defeito: 'Bateria' });
confere('novo atendimento grava o tipo de defeito', (await dono('select tipo_defeito from ordens where id=$1', [t3.id]))[0].tipo_defeito === 'Bateria');
await dono(`update ordens set prazo='2020-01-01' where id=$1`, [t3.id]);
const soma = (l, c) => l.reduce((t, x) => t + Number(x[c]), 0);
const res = await como(atendente, 'select * from resumo_ordens()');
confere('contagem por status e atrasadas', soma(res, 'total') === (await dono('select * from ordens')).length && soma(res, 'atrasadas') === 1);
confere('técnico conta só as ordens dele', soma(await como(tec3, 'select * from resumo_ordens()'), 'total') === 1);
const periodo = `('2000-01-01','2100-01-01')`;
const [geral] = await como(gerente, `select * from relatorio${periodo}`);
const det = await como(gerente, `select * from relatorio_detalhado${periodo}`);
for (const g of ['tecnico', 'defeito']) {
  const l = det.filter((x) => x.grupo === g);
  confere(`relatório por ${g} fecha com o total`, soma(l, 'entregues') === Number(geral.entregues)
    && soma(l, 'faturamento') === Number(geral.faturamento) && soma(l, 'custo') === Number(geral.custo) && soma(l, 'margem') === Number(geral.lucro));
}
for (const [nome, uid] of [['atendente', atendente], ['técnico', tec3], ['cliente', ana]])
  await erro(`${nome} não vê o relatório detalhado`, () => como(uid, `select * from relatorio_detalhado${periodo}`));
await erro('visitante não conta ordens', () => como('', 'select * from resumo_ordens()'));
const cheio3 = await contagem();
for (const m of migracoes) await db.exec(sql(m));
confere('as três migrações rodam de novo sem perder dados', (await contagem()) === cheio3 && (await primeira(velha.id)) === '2026-01-10');

// remover e editar aparelho
const [solto] = await como(atendente, `insert into aparelhos(cliente_id,marca,modelo) values($1,'Xiaomi','Redmi 12') returning id`, [balcao.id]);
await como(atendente, `update aparelhos set modelo='Redmi 13' where id=$1`, [solto.id]);
confere('balcão edita aparelho', (await dono('select modelo from aparelhos where id=$1', [solto.id]))[0].modelo === 'Redmi 13');
await como(atendente, 'delete from aparelhos where id=$1', [solto.id]);
confere('balcão remove aparelho sem ordem', (await dono('select 1 from aparelhos where id=$1', [solto.id])).length === 0);
await erro('aparelho em uma ordem não é removido', () => como(atendente, 'delete from aparelhos where id=$1', [ap.id]));

// ===== migração 4: agendamentos =====
const util = (n) => { const d = new Date(Date.now() - 3 * 36e5); for (let k = 0; k < n;) { d.setUTCDate(d.getUTCDate() + 1); const x = d.toISOString().slice(0, 10); if (d.getUTCDay() % 6 && !/-(01-01|12-25)$|2026-12-31/.test(x)) k++; } return d.toISOString().slice(0, 10); };
const pedido = { nome: 'Rui', telefone: '(11) 95555-0000', marca: 'Samsung', modelo: 'A15', defeito: 'Tela', observacao: '', dia: util(1), hora: '10' };
async function agenda(dados) {
  await db.exec('set role service_role');
  try { return (await db.query('select criar_agendamento($1::jsonb) id', [JSON.stringify(dados)])).rows[0].id; } finally { await db.exec('reset role'); }
}
for (const [nome, uid] of [['visitante', ''], ['cliente', ana], ['atendente', atendente]])
  await erro(`${nome} não grava agendamento direto`, () => como(uid, 'select criar_agendamento($1::jsonb)', [JSON.stringify(pedido)]));
await nega('atendente não insere na tabela', atendente, `insert into agendamentos(nome,telefone,defeito,dia,hora) values('x','1','x',current_date,9)`);
const ag1 = await agenda(pedido);
confere('o servidor grava o pedido, com o telefone só em dígitos', (await dono('select telefone from agendamentos where id=$1', [ag1]))[0].telefone === '11955550000');
const sabado = (() => { const d = new Date(); do d.setUTCDate(d.getUTCDate() + 1); while (d.getUTCDay() !== 6); return d.toISOString().slice(0, 10); })();
for (const [nome, muda] of [['fim de semana', { dia: sabado }], ['dia fechado', { dia: '2027-01-01' }], ['data passada', { dia: '2020-01-06' }], ['longe demais', { dia: '2030-01-07' }],
  ['antes de abrir', { hora: '7' }], ['depois de fechar', { hora: '18' }], ['telefone sem DDD', { telefone: '5555' }], ['sem nome', { nome: ' ' }], ['dia em formato errado', { dia: 'amanhã' }]])
  await erro(`recusa agendamento: ${nome}`, () => agenda({ ...pedido, telefone: '(11) 94444-0000', ...muda }));
await agenda({ ...pedido, telefone: '11 93333-0000' });
await erro('terceiro cliente no mesmo horário é recusado', () => agenda({ ...pedido, telefone: '11 92222-0000' }));
await agenda({ ...pedido, hora: '11' });
await agenda({ ...pedido, hora: '12' });
await erro('quarto pedido do mesmo telefone no dia é recusado', () => agenda({ ...pedido, hora: '13' }));
await erro('o DDI 55 não dribla o limite', () => agenda({ ...pedido, telefone: '+55 11 95555-0000', hora: '14' }));
confere('cliente e técnico não veem agendamentos', (await como(ana, 'select * from agendamentos')).length === 0 && (await como(tec3, 'select * from agendamentos')).length === 0);
await como(atendente, `update agendamentos set status='confirmado' where id=$1`, [ag1]);
await erro('balcão não altera o telefone pedido', () => como(atendente, `update agendamentos set telefone='1' where id=$1`, [ag1]));
await dono(`update agendamentos set criado_em = now() - interval '40 days'`);
await dono(`update agendamentos set criado_em = now() where hora = 12`);
await erro('cliente não dispara a limpeza', () => como(ana, 'select limpar_agendamentos()'));
await como(atendente, 'select limpar_agendamentos()');
const sobraram = await dono('select status, hora from agendamentos order by hora');
confere('limpeza apaga só os não confirmados com mais de 30 dias', sobraram.length === 2 && sobraram[0].status === 'confirmado' && sobraram[1].hora === 12);

// ===== migração 5: estoque =====
const [peca] = await como(atendente, `insert into pecas(nome,modelo,minimo) values('Tela','A15',1) returning id`);
const qtd = async () => (await dono('select quantidade q from pecas where id=$1', [peca.id]))[0].q;
const custoDe = async (o) => { const [l] = await dono('select custo_peca c from ordem_custos where ordem_id=$1', [o]); return l ? +l.c : null; };
await como(gerente, 'insert into peca_custos values($1,80)', [peca.id]);
await erro('atendente não edita a quantidade direto', () => como(atendente, 'update pecas set quantidade=99 where id=$1', [peca.id]));
await como(atendente, `select movimentar_estoque($1,'entrada',5,'compra')`, [peca.id]);
await como(atendente, `select movimentar_estoque($1,'saida',1,'quebrou')`, [peca.id]);
await como(atendente, `select movimentar_estoque($1,'ajuste',3,'contagem')`, [peca.id]);
confere('entrada, saída e contagem', (await qtd()) === 3);
await erro('não dá para sair mais do que existe', () => como(atendente, `select movimentar_estoque($1,'saida',9,'')`, [peca.id]));
for (const [nome, uid] of [['cliente', ana], ['técnico', tec3]]) await erro(`${nome} não movimenta estoque`, () => como(uid, `select movimentar_estoque($1,'entrada',1,'')`, [peca.id]));
confere('cliente não vê peças', (await como(ana, 'select * from pecas')).length === 0);
for (const [nome, uid] of [['atendente', atendente], ['técnico', tec3], ['cliente', ana]])
  confere(`${nome} não vê custo de peça`, (await como(uid, 'select * from peca_custos')).length === 0);
const [doTec] = await como(atendente, `insert into ordens(cliente_id,aparelho_id,defeito,tecnico_id) values($1,$2,'tela',$3) returning id`, [balcao.id, ap.id, tec3]);
await erro('técnico não lança em ordem de outro', () => como(tec3, 'select usar_peca($1,$2,1)', [nova.id, peca.id]));
await como(tec3, 'select usar_peca($1,$2,2)', [doTec.id, peca.id]);
confere('peça usada baixa o estoque e soma o custo', (await qtd()) === 1 && (await custoDe(doTec.id)) === 160);
confere('a peça fica marcada no mínimo', (await dono('select no_minimo m from pecas where id=$1', [peca.id]))[0].m === true);
confere('técnico vê o lançamento e não vê o custo', (await como(tec3, 'select * from estoque_movimentos')).length === 1
  && (await como(tec3, 'select * from movimento_custos')).length === 0 && (await como(tec3, 'select * from ordem_custos')).length === 0);
await erro('não usa mais do que existe', () => como(tec3, 'select usar_peca($1,$2,5)', [doTec.id, peca.id]));
const [uso] = await dono(`select id from estoque_movimentos where tipo='uso'`);
await como(tec3, 'select estornar_uso($1)', [uso.id]);
confere('devolver a peça repõe o estoque e tira o custo', (await qtd()) === 3 && (await custoDe(doTec.id)) === null);
await erro('a mesma peça não é devolvida duas vezes', () => como(tec3, 'select estornar_uso($1)', [uso.id]));
await como(gerente, 'insert into ordem_custos values($1,25)', [doTec.id]);
await como(atendente, 'select usar_peca($1,$2,1)', [doTec.id, peca.id]);
await como(atendente, 'select estornar_uso(max(id)) from estoque_movimentos where tipo=$1', ['uso']);
confere('o custo digitado antes é preservado', (await custoDe(doTec.id)) === 25);
await como(atendente, `update ordens set status='entregue' where id=$1`, [doTec.id]);
await erro('técnico não lança em ordem entregue', () => como(tec3, 'select usar_peca($1,$2,1)', [doTec.id, peca.id]));

// ===== migração 6: fotos =====
const foto = (uid, o) => como(uid, `insert into storage.objects(bucket_id,name) values('fotos-entrada',$1) returning id`, [o + '/a.jpg']);
confere('o armazenamento é privado', (await dono('select public p from storage.buckets'))[0].p === false);
await foto(atendente, doTec.id);
await foto(tec3, doTec.id);
await foto(atendente, nova.id);
await erro('técnico não envia foto para ordem de outro', () => foto(tec3, nova.id));
await erro('cliente não envia foto', () => foto(ana, doTec.id));
await erro('visitante não envia foto', () => foto('', doTec.id));
await erro('foto sem ordem é recusada', () => foto(atendente, 'qualquer'));
const vistas = async (uid) => (await como(uid, 'select * from storage.objects')).length;
confere('balcão vê todas; técnico só as das ordens dele; cliente nenhuma', (await vistas(atendente)) === 3 && (await vistas(tec3)) === 2 && (await vistas(ana)) === 0);
await nega('técnico não apaga foto', tec3, `delete from storage.objects where name like '${doTec.id}%'`);
confere('nada vence antes de 6 meses', (await como(atendente, 'select * from fotos_vencidas()')).length === 0);
await db.exec('alter table ordens disable trigger ordem_antes');
await dono(`update ordens set entregue_em = now() - interval '7 months' where id=$1`, [doTec.id]);
await db.exec('alter table ordens enable trigger ordem_antes');
confere('vencem as fotos de ordens entregues há mais de 6 meses', (await como(atendente, 'select * from fotos_vencidas()')).length === 2
  && (await como(ana, 'select * from fotos_vencidas()')).length === 0);
const cheio6 = await contagem();
for (const m of migracoes) await db.exec(sql(m));
confere('as seis migrações rodam de novo sem perder dados', (await contagem()) === cheio6 && (await qtd()) === 3);

console.log(falhas ? `\n${falhas} teste(s) falharam.` : '\nTodos os testes passaram.');
process.exit(falhas ? 1 : 0);
