// Painel da equipe. Esconder botões é só conforto: quem garante as permissões é o banco.
(async () => {
const { sb, ligado, STATUS, CARGOS, MARCAS, $, h, campo, entrada, escolha, form, ok, tenta, avisa, perfil, sair, dinheiro, data, quando } = P;
if (!ligado) return location.replace('entrar.html');
const eu = await perfil();
if (!eu) return location.replace('entrar.html');
if (eu.cargo === 'cliente') return location.replace('conta.html');
$('#sair').hidden = false;
$('#sair').onclick = sair;
$('#quem').textContent = `${eu.nome} (${CARGOS[eu.cargo]})`;

const balcao = ['atendente', 'gerente', 'administrador'].includes(eu.cargo);
const gestao = ['gerente', 'administrador'].includes(eu.cargo);
const opcoes = (lista, rotulo, vazio) => Object.fromEntries([...(vazio ? [['', vazio]] : []), ...lista.map((x) => [x.id, rotulo(x)])]);
const numero = (v) => (v === '' || v === undefined ? null : Number(v));
const botao = (texto, props = {}) => h('button', { class: 'bt', ...props }, texto);
const voltar = (f) => h('p', {}, botao('Voltar', { type: 'button', class: 'bt bt2', onclick: () => tenta(null, f) }));
const semAviso = 'Não anote a senha de desbloqueio do celular.';

const abas = [['Ordens', listaOrdens], balcao && ['Clientes', listaClientes], gestao && ['Relatórios', relatorios], eu.cargo === 'administrador' && ['Funcionários', funcionarios]].filter(Boolean);
const miolo = h('div');
const barra = h('nav', { class: 'abas', role: 'tablist' }, abas.map(([nome, f], i) =>
  botao(nome, {
    type: 'button', class: 'bt bt2', role: 'tab', 'aria-selected': String(i === 0),
    onclick: (ev) => { [...barra.children].forEach((b) => b.setAttribute('aria-selected', b === ev.target)); tenta(null, f); },
  })));
$('#tela').replaceChildren(barra, miolo);
const mostra = (...el) => miolo.replaceChildren(...el.filter(Boolean));

// ===== Ordens =====
const filtros = { cliente: '', tecnico: '', status: '' };

async function equipeTecnica() {
  return balcao ? ok(sb.rpc('tecnicos')) : [];
}

async function buscaOrdens(id) {
  let q = sb.from('ordens').select(
    `*, aparelhos(marca, modelo)${balcao ? ', clientes!inner(nome, telefone)' : ''}${gestao ? ', ordem_custos(custo_peca)' : ''}`
  ).order('numero', { ascending: false }).limit(200);
  if (id) q = q.eq('id', id);
  else {
    if (filtros.status) q = q.eq('status', filtros.status);
    if (filtros.tecnico === 'nenhum') q = q.is('tecnico_id', null);
    else if (filtros.tecnico) q = q.eq('tecnico_id', filtros.tecnico);
    if (balcao && filtros.cliente) q = q.ilike('clientes.nome', `%${filtros.cliente}%`);
  }
  let ordens = await ok(q);
  if (!balcao) {
    const contatos = await ok(sb.rpc('contatos_das_minhas_ordens'));
    ordens = ordens.map((o) => ({ ...o, clientes: contatos.find((c) => c.ordem_id === o.id) }));
    if (!id && filtros.cliente) ordens = ordens.filter((o) => o.clientes?.nome.toLowerCase().includes(filtros.cliente.toLowerCase()));
  }
  return ordens;
}

async function listaOrdens() {
  const [ordens, tecs] = await Promise.all([buscaOrdens(), equipeTecnica()]);
  const ativo = (id) => tecs.find((t) => t.id === id)?.ativo;
  const semTecnico = (o) => balcao && !['entregue', 'cancelado'].includes(o.status) && !ativo(o.tecnico_id);
  mostra(
    h('h1', {}, 'Ordens de serviço'),
    balcao && h('p', {}, botao('Nova ordem', { type: 'button', onclick: () => tenta(null, novaOrdem) })),
    form(async (d) => { Object.assign(filtros, { tecnico: '' }, d); await listaOrdens(); },
      h('div', { class: 'grade' },
        campo('Cliente', entrada('cliente', { value: filtros.cliente, type: 'search' })),
        balcao && campo('Técnico', escolha('tecnico', { '': 'Todos', nenhum: 'Sem técnico', ...opcoes(tecs, (t) => t.nome) }, filtros.tecnico)),
        campo('Status', escolha('status', { '': 'Todos', ...STATUS }, filtros.status))),
      h('p', {}, botao('Filtrar', { class: 'bt bt2' }))),
    ...(ordens.length ? ordens.map((o) => h('article', { class: 'cartao' + (semTecnico(o) ? ' alerta' : '') },
      h('h3', {}, `Ordem ${o.numero}: ${o.clientes?.nome ?? ''}`),
      h('p', {}, h('span', { class: 'selo' }, STATUS[o.status]), ' ', semTecnico(o) && h('span', { class: 'selo aviso' }, 'Sem técnico')),
      h('p', {}, `${o.aparelhos?.marca} ${o.aparelhos?.modelo}: ${o.defeito}`),
      h('p', { class: 'suave' }, `Valor: ${dinheiro(o.valor)}. Prazo: ${data(o.prazo)}.`),
      botao('Abrir', { type: 'button', class: 'bt bt2', onclick: () => tenta(null, () => abreOrdem(o.id)) })))
      : [h('p', { class: 'suave' }, 'Nenhuma ordem encontrada.')]));
}

const camposOrdem = (o, tecs) => [
  campo('Defeito', h('textarea', { name: 'defeito', required: true, maxlength: 500, rows: 3, value: o.defeito ?? '' })),
  h('div', { class: 'grade' },
    campo('Valor do conserto (R$)', entrada('valor', { type: 'number', min: 0, step: '0.01', value: o.valor })),
    campo('Prazo', entrada('prazo', { type: 'date', value: o.prazo })),
    campo('Técnico', escolha('tecnico_id', { '': 'Sem técnico', ...opcoes(tecs.filter((t) => t.ativo || t.id === o.tecnico_id), (t) => t.nome + (t.ativo ? '' : ' (inativo)')) }, o.tecnico_id)),
    o.id && campo('Status', escolha('status', STATUS, o.status)),
    gestao && campo('Custo da peça (R$)', entrada('custo', { type: 'number', min: 0, step: '0.01', value: o.ordem_custos?.custo_peca }))),
];
const dadosOrdem = (d) => ({ defeito: d.defeito.trim(), valor: numero(d.valor), prazo: d.prazo || null, tecnico_id: d.tecnico_id || null });
async function gravaCusto(id, d) {
  if (gestao && d.custo !== '') await ok(sb.from('ordem_custos').upsert({ ordem_id: id, custo_peca: Number(d.custo) }));
}

async function novaOrdem() {
  const [clientes, tecs] = await Promise.all([ok(sb.from('clientes').select('id, nome, telefone, aparelhos(id, marca, modelo)').order('nome')), equipeTecnica()]);
  if (!clientes.some((c) => c.aparelhos.length)) return mostra(voltar(listaOrdens), h('p', {}, 'Cadastre primeiro um cliente e o aparelho na aba Clientes.'));
  const itens = clientes.flatMap((c) => c.aparelhos.map((a) => [`${c.id} ${a.id}`, `${c.nome} (${c.telefone}): ${a.marca} ${a.modelo}`]));
  mostra(voltar(listaOrdens), h('h1', {}, 'Nova ordem'),
    form(async (d) => {
      const [cliente_id, aparelho_id] = d.quem.split(' ');
      const [o] = await ok(sb.from('ordens').insert({ cliente_id, aparelho_id, ...dadosOrdem(d) }).select('id, numero'));
      await gravaCusto(o.id, d);
      await abreOrdem(o.id);
      avisa(`Ordem ${o.numero} aberta.`);
    },
    campo('Cliente e aparelho', escolha('quem', { '': 'Escolha', ...Object.fromEntries(itens) }, '', { required: true })),
    camposOrdem({}, tecs),
    h('p', { class: 'suave' }, semAviso),
    h('p', {}, botao('Abrir ordem'))));
}

const NOMES_CAMPO = { status: 'Status', valor: 'Valor', prazo: 'Prazo', defeito: 'Defeito', tecnico: 'Técnico', custo_peca: 'Custo da peça' };

async function abreOrdem(id) {
  const [[o], tecs, notas, historico] = await Promise.all([
    buscaOrdens(id), equipeTecnica(),
    ok(sb.from('ordem_notas').select('*').eq('ordem_id', id).order('id')),
    ok(sb.from('ordem_historico').select('*').eq('ordem_id', id).order('id', { ascending: false })),
  ]);
  if (!o) return listaOrdens();
  const texto = (c, v) => (v === null ? 'vazio' : c === 'status' ? STATUS[v] : c === 'prazo' ? data(v) : ['valor', 'custo_peca'].includes(c) ? dinheiro(v) : v);
  const resumo = `${o.clientes?.nome}, ${o.clientes?.telefone}. ${o.aparelhos?.marca} ${o.aparelhos?.modelo}.`;

  const edicao = balcao
    ? form(async (d) => {
        await ok(sb.from('ordens').update({ ...dadosOrdem(d), status: d.status }).eq('id', id));
        await gravaCusto(id, d);
        await abreOrdem(id);
        avisa('Ordem salva.');
      }, camposOrdem(o, tecs), h('p', {}, botao('Salvar')))
    : h('div', {},
        h('p', {}, o.defeito),
        h('p', {}, `Valor: ${dinheiro(o.valor)}. Prazo: ${data(o.prazo)}.`),
        ['entregue', 'cancelado'].includes(o.status)
          ? h('p', {}, h('span', { class: 'selo' }, STATUS[o.status]))
          : form(async (d) => {
              await ok(sb.rpc('mudar_status', { ordem: id, novo: d.status }));
              await abreOrdem(id);
              avisa('Status atualizado.');
            },
            campo('Status', escolha('status', Object.fromEntries(Object.entries(STATUS).filter(([k]) => !['recebido', 'entregue', 'cancelado'].includes(k))), o.status, { required: true })),
            h('p', {}, botao('Atualizar status'))));

  mostra(voltar(listaOrdens), h('h1', {}, `Ordem ${o.numero}`), h('p', {}, resumo), edicao,
    h('h2', {}, 'Observações internas'),
    h('ul', { class: 'lista' }, notas.map((n) => h('li', {}, h('span', {}, n.texto), h('span', { class: 'suave' }, `${n.autor_nome}, ${quando(n.criado_em)}`)))),
    form(async (d) => {
      await ok(sb.from('ordem_notas').insert({ ordem_id: id, texto: d.texto.trim() }));
      await abreOrdem(id);
    },
    campo('Nova observação', h('textarea', { name: 'texto', required: true, maxlength: 1000, rows: 2 })),
    h('p', { class: 'suave' }, 'O cliente não vê. ' + semAviso),
    h('p', {}, botao('Anotar'))),
    h('h2', {}, 'Histórico'),
    h('ul', { class: 'lista' }, historico.map((x) => h('li', {},
      h('span', {}, `${NOMES_CAMPO[x.campo]}: ${texto(x.campo, x.de)} → ${texto(x.campo, x.para)}`),
      h('span', { class: 'suave' }, `${x.autor_nome}, ${quando(x.criado_em)}`)))));
}

// ===== Clientes =====
let buscaCliente = '';
async function listaClientes() {
  let q = sb.from('clientes').select('*').order('nome').limit(100);
  if (buscaCliente) q = q.ilike('nome', `%${buscaCliente}%`);
  const clientes = await ok(q);
  mostra(h('h1', {}, 'Clientes'),
    h('p', {}, botao('Novo cliente', { type: 'button', onclick: () => tenta(null, () => editaCliente({})) })),
    form(async (d) => { buscaCliente = d.nome.trim(); await listaClientes(); },
      campo('Buscar por nome', entrada('nome', { type: 'search', value: buscaCliente })),
      h('p', {}, botao('Buscar', { class: 'bt bt2' }))),
    h('ul', { class: 'lista' }, clientes.map((c) => h('li', {},
      h('span', {}, c.nome, ' ', h('span', { class: 'suave' }, c.telefone)),
      botao('Abrir', { type: 'button', class: 'bt bt2', onclick: () => tenta(null, () => editaCliente(c)) })))));
}

async function editaCliente(c) {
  const aparelhos = c.id ? await ok(sb.from('aparelhos').select('*').eq('cliente_id', c.id).order('criado_em')) : [];
  mostra(voltar(listaClientes), h('h1', {}, c.id ? c.nome : 'Novo cliente'),
    form(async (d) => {
      const linha = { nome: d.nome.trim(), telefone: d.telefone.trim(), email: d.email.trim().toLowerCase() || null };
      // cadastro único: se o e-mail já é de outro cadastro, usa o que existe
      if (linha.email) {
        const [outro] = await ok(sb.from('clientes').select('*').eq('email', linha.email));
        if (outro && outro.id !== c.id) {
          if (!c.id) { await editaCliente(outro); avisa('Esse e-mail já estava cadastrado. Este é o cadastro dele.'); return; }
          if (c.usuario_id || !outro.usuario_id) throw new Error('Esse e-mail é de outro cliente: ' + outro.nome + '.');
          if (!confirm(`Esse e-mail é da conta de "${outro.nome}". Unir com o cadastro "${c.nome}"? Não dá para desfazer.`)) return;
          await ok(sb.from('clientes').update({ nome: linha.nome, telefone: linha.telefone }).eq('id', c.id));
          await ok(sb.rpc('unir_clientes', { balcao: c.id, conta: outro.id }));
          await editaCliente({ ...c, ...linha, usuario_id: outro.usuario_id });
          avisa('Cadastros unidos.');
          return;
        }
      }
      const [salvo] = await ok(c.id ? sb.from('clientes').update(linha).eq('id', c.id).select() : sb.from('clientes').insert(linha).select());
      await editaCliente(salvo);
      // e-mail novo sem conta: manda o convite
      if (salvo.email && !salvo.usuario_id && salvo.email !== c.email) {
        await chama({ acao: 'convidar_cliente', id: salvo.id });
        avisa('Cliente salvo. Convite enviado para ' + salvo.email + '.');
      } else avisa('Cliente salvo.');
    },
    h('div', { class: 'grade' },
      campo('Nome', entrada('nome', { required: true, maxlength: 80, value: c.nome })),
      campo('Telefone', entrada('telefone', { type: 'tel', required: true, maxlength: 20, value: c.telefone })),
      campo('E-mail (para o cliente ter acesso)', entrada('email', { type: 'email', maxlength: 254, value: c.email }))),
    h('p', { class: 'suave' }, c.usuario_id ? 'Este cliente tem conta no site.' : 'Com e-mail, o cliente recebe um convite para criar a senha e ver as ordens. Confira a digitação.'),
    h('p', {}, botao('Salvar cliente'))),
    c.id && c.email && !c.usuario_id && h('p', {}, botao('Reenviar convite', {
      type: 'button', class: 'bt bt2',
      onclick: (ev) => tenta(ev.target, async () => { await chama({ acao: 'convidar_cliente', id: c.id }); avisa('Convite enviado.'); }),
    })),
    c.id && h('h2', {}, 'Aparelhos'),
    c.id && h('ul', { class: 'lista' }, aparelhos.map((a) => h('li', {}, h('span', {}, `${a.marca} ${a.modelo}`)))),
    c.id && form(async (d) => {
      await ok(sb.from('aparelhos').insert({ cliente_id: c.id, marca: d.marca, modelo: d.modelo.trim() }));
      await editaCliente(c);
    },
    h('div', { class: 'grade' },
      campo('Marca', escolha('marca', Object.fromEntries(MARCAS.map((m) => [m, m])), MARCAS[0])),
      campo('Modelo', entrada('modelo', { required: true, maxlength: 60 }))),
    h('p', {}, botao('Adicionar aparelho'))));
}

// ===== Relatórios =====
async function relatorios() {
  const hoje = new Date().toLocaleDateString('sv-SE', { timeZone: 'America/Sao_Paulo' });
  const saida = h('div');
  const gera = async (d) => {
    const [r] = await ok(sb.rpc('relatorio', { inicio: d.inicio, fim: d.fim }));
    saida.replaceChildren(h('ul', { class: 'lista' }, [
      ['Ordens abertas', r.abertas], ['Ordens entregues', r.entregues], ['Faturamento', dinheiro(r.faturamento)],
      ['Custo de peças', dinheiro(r.custo)], ['Lucro', dinheiro(r.lucro)],
    ].map(([k, v]) => h('li', {}, h('span', {}, k), h('strong', {}, String(v))))),
    r.sem_custo > 0 && h('p', { class: 'selo aviso' }, `${r.sem_custo} entregue(s) sem custo informado: o lucro está maior que o real.`) || '');
  };
  const inicio = hoje.slice(0, 8) + '01';
  mostra(h('h1', {}, 'Relatórios'),
    form(gera, h('div', { class: 'grade' },
      campo('De', entrada('inicio', { type: 'date', required: true, value: inicio })),
      campo('Até', entrada('fim', { type: 'date', required: true, value: hoje }))),
      h('p', {}, botao('Gerar'))),
    saida);
  await gera({ inicio, fim: hoje });
}

// ===== Funcionários (só administrador) =====
async function chama(corpo) {
  const { error } = await sb.functions.invoke('funcionarios', { body: corpo });
  if (!error) return;
  const detalhe = await error.context?.json?.().catch(() => null);
  throw new Error(detalhe?.erro || 'Não foi possível falar com o servidor.');
}

async function funcionarios() {
  const lista = await ok(sb.from('perfis').select('*').neq('cargo', 'cliente').order('nome'));
  const cargos = Object.fromEntries(Object.entries(CARGOS).filter(([k]) => k !== 'cliente'));
  const linha = (f) => {
    const proprio = f.id === eu.id;
    return h('li', {},
      h('span', {}, f.nome || f.email, ' ', h('span', { class: 'suave' }, f.email), ' ', !f.ativo && h('span', { class: 'selo aviso' }, 'Desativado')),
      escolha('cargo', cargos, f.cargo, {
        disabled: proprio, 'aria-label': 'Cargo de ' + f.nome,
        onchange: (ev) => tenta(ev.target, async () => {
          try { await chama({ acao: 'cargo', id: f.id, cargo: ev.target.value }); } catch (e) { ev.target.value = f.cargo; throw e; }
          await funcionarios();
          avisa('Cargo alterado.');
        }),
      }),
      !proprio && botao(f.ativo ? 'Desativar' : 'Reativar', {
        type: 'button', class: 'bt bt2',
        onclick: (ev) => confirm(`${f.ativo ? 'Desativar' : 'Reativar'} o acesso de ${f.nome}?`) && tenta(ev.target, async () => {
          await chama({ acao: 'ativo', id: f.id, ativo: !f.ativo });
          await funcionarios();
        }),
      }));
  };
  mostra(h('h1', {}, 'Funcionários'),
    h('ul', { class: 'lista' }, lista.map(linha)),
    h('h2', {}, 'Convidar funcionário'),
    form(async (d) => {
      await chama({ acao: 'convidar', ...d });
      await funcionarios();
      avisa('Convite enviado para ' + d.email + '.');
    },
    h('div', { class: 'grade' },
      campo('Nome', entrada('nome', { required: true, maxlength: 80 })),
      campo('E-mail', entrada('email', { type: 'email', required: true, maxlength: 254 })),
      campo('Cargo', escolha('cargo', cargos, 'atendente'))),
    h('p', {}, botao('Enviar convite'))));
}

await listaOrdens();
})().catch((e) => P.avisa(e.message, true));
