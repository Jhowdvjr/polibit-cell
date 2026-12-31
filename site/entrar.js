(async () => {
const { sb, ligado, volta, $, h, campo, entrada, form, avisa, ok, perfil, destino, traduzir } = P;
const tela = $('#tela');
const aqui = location.origin + location.pathname;
const mostra = (...el) => { avisa(''); tela.replaceChildren(...el); };
if (!ligado) return mostra(h('h1', {}, 'Em breve'), h('p', {}, 'A área de acesso ainda não foi ligada.'), h('a', { href: 'index.html' }, 'Voltar ao site'));

const senhaNova = (nome = 'senha') => entrada(nome, { type: 'password', required: true, minlength: 8, autocomplete: 'new-password' });
const email = () => entrada('email', { type: 'email', required: true, maxlength: 254, autocomplete: 'email' });
const troca = (texto, f) => h('p', {}, h('button', { type: 'button', class: 'bt bt2', onclick: f }, texto));
const discreto = (texto, f) => h('button', { type: 'button', class: 'link', onclick: f }, texto);

// verificação contra robôs (Cloudflare Turnstile): vale para criar conta, entrar e recuperar a senha
const chaveCaptcha = window.POLIBIT_BANCO.captcha;
const turnstile = chaveCaptcha && new Promise((pronto, falhou) => document.head.append(h('script', {
  src: 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit',
  onload: () => pronto(window.turnstile),
  onerror: () => falhou(new Error('A verificação de segurança não carregou. Recarregue a página.')),
})));
function captcha() {
  const caixa = h('div', { class: 'campo' });
  let id, token = '';
  if (chaveCaptcha) turnstile.then((t) => {
    if (caixa.isConnected) id = t.render(caixa, { sitekey: chaveCaptcha, theme: 'dark', language: 'pt-br', size: 'flexible', callback: (v) => { token = v; }, 'expired-callback': () => { token = ''; } });
  }).catch((e) => avisa(e.message, true));
  return {
    caixa,
    // cada código vale um envio só: depois dele a verificação recomeça
    async usa(envio) {
      if (chaveCaptcha && !token) throw new Error('Espere a verificação de segurança terminar.');
      try { return await envio(token || undefined); }
      finally { token = ''; if (id !== undefined) window.turnstile.reset(id); }
    },
  };
}

function login() {
  const c = captcha();
  mostra(h('h1', {}, 'Acompanhar conserto'),
    form(async (d) => {
      await c.usa((captchaToken) => ok(sb.auth.signInWithPassword({ email: d.email, password: d.senha, options: { captchaToken } })));
      const p = await perfil();
      if (!p) throw new Error('Este acesso foi desativado.');
      location.href = destino(p);
    },
    campo('E-mail', email()),
    campo('Senha', entrada('senha', { type: 'password', required: true, autocomplete: 'current-password' })),
    c.caixa,
    h('p', {}, h('button', { class: 'bt' }, 'Entrar'))),
    h('p', { class: 'links' }, discreto('Criar conta', cadastro), discreto('Esqueci a senha', esqueci)),
    h('p', { class: 'links' }, h('a', { href: 'index.html' }, 'Voltar ao site')));
}

function cadastro() {
  const c = captcha();
  mostra(h('h1', {}, 'Criar conta'),
    form(async (d) => {
      await c.usa((captchaToken) => ok(sb.auth.signUp({ email: d.email, password: d.senha, options: { data: { nome: d.nome.trim(), telefone: d.telefone.trim() }, emailRedirectTo: aqui, captchaToken } })));
      mostra(h('h1', {}, 'Confirme seu e-mail'), h('p', {}, 'Enviamos um link para ' + d.email + '. Abra o link para ativar sua conta. Veja também a caixa de spam.'), troca('Voltar', login));
    },
    campo('Nome', entrada('nome', { required: true, maxlength: 80, autocomplete: 'name' })),
    campo('Telefone com DDD', entrada('telefone', { type: 'tel', required: true, maxlength: 20, autocomplete: 'tel' })),
    campo('E-mail', email()),
    campo('Senha (8 caracteres ou mais)', senhaNova()),
    h('p', { class: 'suave' }, 'Usamos esses dados só para atender você. ', h('a', { href: 'privacidade.html' }, 'Aviso de privacidade'), '.'),
    c.caixa,
    h('p', {}, h('button', { class: 'bt' }, 'Criar conta'))),
    troca('Já tenho conta', login));
}

function esqueci() {
  const c = captcha();
  mostra(h('h1', {}, 'Recuperar senha'),
    form(async (d) => {
      await c.usa((captchaToken) => ok(sb.auth.resetPasswordForEmail(d.email, { redirectTo: aqui, captchaToken })));
      mostra(h('h1', {}, 'Veja seu e-mail'), h('p', {}, 'Se houver uma conta com esse endereço, você receberá um link para criar outra senha.'), troca('Voltar', login));
    },
    campo('E-mail', email()),
    c.caixa,
    h('p', {}, h('button', { class: 'bt' }, 'Enviar link'))),
    troca('Voltar', login));
}

function definirSenha() {
  mostra(h('h1', {}, 'Crie sua senha'),
    form(async (d) => {
      if (d.senha !== d.repete) throw new Error('As senhas não são iguais.');
      await ok(sb.auth.updateUser({ password: d.senha }));
      location.href = destino(await perfil());
    },
    campo('Nova senha (8 caracteres ou mais)', senhaNova()),
    campo('Repita a senha', senhaNova('repete')),
    h('p', {}, h('button', { class: 'bt' }, 'Salvar senha'))));
}

const p = await perfil();
if (volta.get('error_description')) { login(); avisa('Esse link venceu ou já foi usado. Peça outro em "Esqueci a senha".', true); }
else if (p && ['invite', 'recovery'].includes(volta.get('type'))) definirSenha();
else if (p) location.href = destino(p);
else login();
})().catch((e) => P.avisa(e.message, true));
