// Funções comuns das páginas de acesso. Carregue depois de config.js e da biblioteca do Supabase.
(() => {
const cfg = window.POLIBIT_BANCO || {};
const ligado = !!(cfg.url && cfg.chave && window.supabase);

// guardado antes de o Supabase limpar o endereço: convite, recuperação de senha ou erro do link
const volta = new URLSearchParams(location.hash.slice(1) || location.search);
const sb = ligado ? window.supabase.createClient(cfg.url, cfg.chave) : null;

const STATUS = {
  recebido: 'Recebido', em_analise: 'Em análise', aguardando_aprovacao: 'Aguardando aprovação',
  aguardando_peca: 'Aguardando peça', em_conserto: 'Em conserto', pronto: 'Pronto',
  entregue: 'Entregue', cancelado: 'Cancelado',
};
const CARGOS = { cliente: 'Cliente', atendente: 'Atendente', tecnico: 'Técnico', gerente: 'Gerente', administrador: 'Administrador' };
const MARCAS = ['Samsung', 'Apple (iPhone)', 'Motorola', 'Xiaomi', 'Outra'];

const $ = (s) => document.querySelector(s);
// cria elementos sem innerHTML, para texto digitado nunca virar código
function h(tag, props = {}, ...filhos) {
  const e = document.createElement(tag);
  for (const [k, v] of Object.entries(props)) {
    if (v === null || v === undefined || v === false) continue;
    if (k.startsWith('on')) e.addEventListener(k.slice(2), v);
    else if (k === 'class') e.className = v;
    else if (k === 'value') continue;
    else e.setAttribute(k, v === true ? '' : v);
  }
  e.append(...filhos.flat().filter((f) => f !== null && f !== undefined && f !== false));
  if ('value' in props && props.value !== null && props.value !== undefined) e.value = props.value;
  return e;
}
const campo = (rotulo, el) => h('label', { class: 'campo' }, h('span', {}, rotulo), el);
const entrada = (name, props = {}) => h('input', { name, ...props });
const escolha = (name, opcoes, value, props = {}) =>
  h('select', { name, value: value ?? '', ...props }, Object.entries(opcoes).map(([v, t]) => h('option', { value: v }, t)));

function avisa(texto, erro) {
  const m = $('#msg');
  m.textContent = texto;
  m.classList.toggle('erro', !!erro);
  if (texto) m.scrollIntoView({ block: 'nearest' });
}

const ERROS = [
  [/captcha/i, 'A verificação de segurança falhou. Tente de novo.'],
  [/invalid login/i, 'E-mail ou senha incorretos.'],
  [/email not confirmed/i, 'Confirme seu e-mail antes de entrar.'],
  [/banned/i, 'Este acesso foi desativado.'],
  [/rate limit/i, 'Muitas tentativas. Espere alguns minutos.'],
  [/password should|weak password/i, 'Senha fraca. Use pelo menos 8 caracteres, com letras e números.'],
  [/different from the old/i, 'A nova senha precisa ser diferente da anterior.'],
  [/duplicate key.*clientes_email/i, 'Já existe um cliente com esse e-mail.'],
  [/violates foreign key/i, 'Esse registro está em uma ordem de serviço e não pode ser apagado.'],
  [/row-level security|permission denied/i, 'Seu cargo não permite essa ação.'],
];
const traduz = (e) => ERROS.find(([re]) => re.test(e.message))?.[1] || e.message;

// devolve os dados ou lança o erro já traduzido
async function ok(consulta) {
  const { data, error } = await consulta;
  if (error) throw new Error(traduz(error));
  return data;
}

// envolve envio de formulário e clique: trava o botão e mostra o erro
async function tenta(botao, f) {
  if (botao) botao.disabled = true;
  avisa('');
  try { await f(); } catch (e) { avisa(traduz(e), true); }
  if (botao) botao.disabled = false;
}
const form = (aoEnviar, ...filhos) => h('form', {
  onsubmit: (ev) => {
    ev.preventDefault();
    const dados = Object.fromEntries(new FormData(ev.target));
    tenta(ev.submitter, () => aoEnviar(dados, ev.target));
  },
}, ...filhos);

// perfil de quem está logado; null se não houver sessão válida
async function perfil() {
  const { data } = await sb.auth.getSession();
  if (!data.session) return null;
  const p = await ok(sb.from('perfis').select('*').eq('id', data.session.user.id).maybeSingle());
  if (!p || !p.ativo) { await sb.auth.signOut(); return null; }
  return p;
}
const destino = (p) => (p.cargo === 'cliente' ? 'conta.html' : 'painel.html');
async function sair() { await sb.auth.signOut(); location.href = 'index.html'; }

const dinheiro = (v) => (v === null || v === undefined ? 'A definir' : Number(v).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' }));
const data = (d) => (d ? new Date(d.length === 10 ? d + 'T12:00' : d).toLocaleDateString('pt-BR') : 'Sem prazo');
const quando = (d) => new Date(d).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' });

window.P = { sb, ligado, volta, STATUS, CARGOS, MARCAS, $, h, campo, entrada, escolha, form, avisa, ok, tenta, perfil, destino, sair, dinheiro, data, quando };
})();
