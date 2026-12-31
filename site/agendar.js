// Registra no painel o horário pedido no site. O WhatsApp abre como sempre (pagina.js); isto vem depois.
// Só liga com o banco e a chave do CAPTCHA no config.js. Carregue depois de config.js.
(() => {
const cfg = window.POLIBIT_BANCO || {};
if (!(cfg.url && cfg.chave && cfg.captcha)) return;
const cria = (tag, props) => Object.assign(document.createElement(tag), props);

const caixaTel = cria('div', { className: 'campo', id: 'cx-tel', hidden: true });
caixaTel.append(cria('label', { className: 't', htmlFor: 'tel', textContent: 'Telefone com DDD (para registrar o horário)' }),
  cria('input', { id: 'tel', type: 'tel', maxLength: 20, autocomplete: 'tel' }));
$('#nome').closest('.campo').after(caixaTel);

const caixaProva = cria('div', { id: 'ag-captcha', hidden: true });
$('#env').before(caixaProva);
const aviso = cria('p', { id: 'ag-status' });
$('#pronto').prepend(aviso);

let prova = '', quadro, carregando = false;
function carrega() {
  if (carregando) return;
  carregando = true;
  const s = cria('script', { src: 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit' });
  s.onload = () => {
    quadro = window.turnstile.render(caixaProva, { sitekey: cfg.captcha, theme: 'dark', language: 'pt-br', size: 'flexible', callback: (v) => { prova = v; }, 'expired-callback': () => { prova = ''; } });
  };
  s.onerror = () => { carregando = false; };
  document.head.append(s);
}
function mostra() {
  const agenda = modo === 'age';
  caixaTel.hidden = caixaProva.hidden = !agenda;
  if (agenda) carrega();
}
document.addEventListener('pinta', mostra);
mostra();

$('#form').addEventListener('submit', async () => {
  // o pagina.js só mostra o "pronto" quando o pedido está completo
  if (modo !== 'age' || $('#pronto').hidden) return;
  const telefone = $('#tel').value.trim(), digitos = telefone.replace(/\D/g, '');
  const fora = (motivo) => { aviso.textContent = `${motivo} Envie a mensagem pelo WhatsApp para a loja confirmar.`; };
  if (digitos.length < 10 || digitos.length > 13) return fora('Sem o telefone com DDD, o horário não foi registrado.');
  if (!prova) return fora('A verificação de segurança não terminou, e o horário não foi registrado.');
  const captcha = prova;
  prova = '';
  aviso.textContent = 'Registrando o horário…';
  const dados = {
    nome: $('#nome').value.trim(), telefone, marca: $('#marca').value, modelo: $('#modelo').value.trim(),
    defeito: pecas().join(', '), observacao: $('#obs').value.trim(), dia: val('dia'), hora: String(parseInt(val('hora'), 10)),
  };
  try {
    const r = await fetch(`${cfg.url}/functions/v1/agendar`, {
      method: 'POST', headers: { 'Content-Type': 'application/json', apikey: cfg.chave }, body: JSON.stringify({ captcha, dados }),
    });
    if (r.ok) aviso.textContent = 'Horário registrado. A loja confirma pelo WhatsApp.';
    else fora((await r.json().catch(() => ({}))).erro || 'O horário não foi registrado.');
  } catch { fora('O horário não foi registrado.'); }
  if (quadro !== undefined) window.turnstile.reset(quadro);
});
})();
