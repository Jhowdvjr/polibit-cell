// Área do cliente
(async () => {
const { sb, ligado, STATUS, MARCAS, $, h, campo, entrada, escolha, form, ok, tenta, avisa, perfil, sair, dinheiro, data, quando } = P;
if (!ligado) return location.replace('entrar.html');
let p = await perfil();
if (!p) return location.replace('entrar.html');
if (p.cargo !== 'cliente') return location.replace('painel.html');
$('#sair').hidden = false;
$('#sair').onclick = sair;

async function desenha() {
  $('#quem').textContent = p.nome;
  const [cliente] = await ok(sb.from('clientes').select('id').eq('usuario_id', p.id));
  const [aparelhos, ordens] = await Promise.all([
    ok(sb.from('aparelhos').select('*').order('criado_em')),
    ok(sb.from('ordens').select('*, aparelhos(marca, modelo)').order('numero', { ascending: false })),
  ]);

  const cartaoOrdem = (o) => {
    const hist = h('ul', { class: 'lista' });
    return h('article', { class: 'cartao' },
      h('h3', {}, `Ordem ${o.numero}: ${o.aparelhos?.marca} ${o.aparelhos?.modelo}`),
      h('p', {}, h('span', { class: 'selo' }, STATUS[o.status])),
      h('p', {}, o.defeito),
      h('p', { class: 'suave' }, `Valor: ${dinheiro(o.valor)}. Prazo: ${data(o.prazo)}.`),
      h('details', {
        ontoggle: (ev) => ev.target.open && tenta(null, async () => {
          const linhas = await ok(sb.rpc('historico_do_cliente', { ordem: o.id }));
          hist.replaceChildren(...linhas.map((l) => h('li', {}, h('span', {}, STATUS[l.status]), h('span', { class: 'suave' }, quando(l.quando)))));
        }),
      }, h('summary', {}, 'Histórico'), hist));
  };

  const item = (a) => h('li', {},
    h('span', {}, `${a.marca} ${a.modelo}`),
    h('a', { class: 'bt', href: `index.html?aparelho=${a.id}#pedido` }, 'Pedir orçamento'),
    h('button', {
      type: 'button', class: 'bt bt2',
      onclick: (ev) => confirm(`Remover ${a.modelo}?`) && tenta(ev.target, async () => { await ok(sb.from('aparelhos').delete().eq('id', a.id)); await desenha(); }),
    }, 'Remover'));

  $('#tela').replaceChildren(
    h('h1', {}, 'Minhas ordens de serviço'),
    ...(ordens.length ? ordens.map(cartaoOrdem) : [h('p', { class: 'suave' }, 'Você ainda não tem ordens de serviço.')]),
    h('h2', {}, 'Meus aparelhos'),
    h('ul', { class: 'lista' }, aparelhos.map(item)),
    form(async (d) => {
      if (!cliente) throw new Error('Seu cadastro ainda não está completo. Fale com a loja.');
      await ok(sb.from('aparelhos').insert({ cliente_id: cliente.id, marca: d.marca, modelo: d.modelo.trim() }));
      await desenha();
    },
    h('div', { class: 'grade' },
      campo('Marca', escolha('marca', Object.fromEntries(MARCAS.map((m) => [m, m])), MARCAS[0])),
      campo('Modelo', entrada('modelo', { required: true, maxlength: 60, placeholder: 'Ex.: Galaxy A15' }))),
    h('p', {}, h('button', { class: 'bt' }, 'Adicionar aparelho'))),
    h('h2', {}, 'Meus dados'),
    form(async (d) => {
      await ok(sb.rpc('atualizar_meus_dados', { novo_nome: d.nome, novo_telefone: d.telefone }));
      p = await perfil();
      await desenha();
      avisa('Dados salvos.');
    },
    h('div', { class: 'grade' },
      campo('Nome', entrada('nome', { required: true, maxlength: 80, value: p.nome })),
      campo('Telefone', entrada('telefone', { type: 'tel', required: true, maxlength: 20, value: p.telefone }))),
    h('p', { class: 'suave' }, 'E-mail: ' + p.email),
    h('p', {}, h('button', { class: 'bt' }, 'Salvar'))));
}
await desenha();
})().catch((e) => P.avisa(e.message, true));
