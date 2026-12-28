const json = (d, s = 200, h = {}) => Response.json(d, { status: s, headers: { 'Cache-Control': 'no-store', ...h } });
const b64 = (b) => btoa(String.fromCharCode(...new Uint8Array(b)));
const bytes = (s) => Uint8Array.from(atob(s), c => c.charCodeAt(0));
const sha = async (t) => b64(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(t)));
let pronto = false;

async function preparar(env, url) {
  if (pronto) return;
  await env.DB.batch([
    'CREATE TABLE IF NOT EXISTS produtos (id INTEGER PRIMARY KEY, status TEXT NOT NULL, dados TEXT NOT NULL)',
    'CREATE TABLE IF NOT EXISTS imagens (id TEXT PRIMARY KEY, tipo TEXT, conteudo TEXT)',
    'CREATE TABLE IF NOT EXISTS sessoes (token TEXT PRIMARY KEY, expira INTEGER)',
    'CREATE TABLE IF NOT EXISTS tentativas (ip TEXT, quando INTEGER)',
    'CREATE TABLE IF NOT EXISTS controle (chave TEXT PRIMARY KEY)'
  ].map(q => env.DB.prepare(q)));
  // Migra o catálogo antigo uma única vez
  if (!await env.DB.prepare("SELECT 1 FROM controle WHERE chave='migrado'").first()) {
    const r = await env.ASSETS.fetch(new URL('/data/produtos.json', url));
    const antigos = r.ok ? await r.json() : [];
    await env.DB.batch([
      env.DB.prepare("INSERT INTO controle VALUES ('migrado')"),
      ...antigos.map(p => env.DB.prepare('INSERT INTO produtos (status, dados) VALUES (?, ?)')
        .bind(p.nome.startsWith('Exemplo:') ? 'inativo' : 'ativo', JSON.stringify(p)))
    ]);
  }
  pronto = true;
}

async function listar(env, todos) {
  const { results } = await env.DB.prepare(`SELECT * FROM produtos ${todos ? '' : "WHERE status='ativo'"} ORDER BY id`).all();
  return results.map(r => ({ ...JSON.parse(r.dados), id: r.id, status: r.status }));
}

function validar(p) {
  const texto = (v, n) => String(v ?? '').trim().slice(0, n);
  const lista = (v) => Array.isArray(v) ? v.slice(0, 20).map(x => texto(x, 30)).filter(Boolean) : [];
  const d = {
    nome: texto(p.nome, 120), descricao: texto(p.descricao, 500), imagem: texto(p.imagem, 500), link: texto(p.link, 2000),
    preco: Number(p.preco), precoAnterior: Number(p.precoAnterior) || null,
    publico: ['masculino', 'feminino', 'unissex'].includes(p.publico) ? p.publico : 'unissex',
    para: lista(p.para), gostos: lista(p.gostos), ocasioes: lista(p.ocasioes), tags: lista(p.tags), destaque: !!p.destaque
  };
  if (!d.nome || !(d.preco > 0) || !d.link.startsWith('https://') || !d.para.length || !d.gostos.length) return null;
  if (d.imagem && !/^(https:\/\/|\/img\/|assets\/)/.test(d.imagem)) return null;
  return d;
}

async function api(req, env, url) {
  const rota = url.pathname, metodo = req.method;
  if (metodo !== 'GET' && req.headers.get('Origin') !== url.origin) return json({ erro: 'Origem inválida' }, 403);
  const token = (req.headers.get('Cookie') || '').match(/(?:^|; )__Host-sessao=([^;]+)/)?.[1];
  const agora = Date.now();

  if (rota === '/api/login' && metodo === 'POST') {
    if (!env.ADMIN_USER || !env.ADMIN_HASH) return json({ erro: 'Configure os segredos do administrador' }, 500);
    const ip = req.headers.get('CF-Connecting-IP') || '?';
    await env.DB.prepare('DELETE FROM tentativas WHERE quando < ?').bind(agora - 10000).run();
    const n = await env.DB.prepare('SELECT COUNT(*) AS n FROM tentativas WHERE ip = ?').bind(ip).first('n');
    if (n >= 5) return json({ erro: 'Muitas tentativas. Aguarde 10 segundos.' }, 429);
    await env.DB.prepare('INSERT INTO tentativas VALUES (?, ?)').bind(ip, agora).run();
    const { usuario = '', senha = '' } = await req.json();
    const [sal, hash] = env.ADMIN_HASH.trim().split(':');
    const chave = await crypto.subtle.importKey('raw', new TextEncoder().encode(String(senha).slice(0, 200)), 'PBKDF2', false, ['deriveBits']);
    const calc = b64(await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt: bytes(sal), iterations: 100000 }, chave, 256));
    if (await sha(calc) !== await sha(hash) || usuario !== env.ADMIN_USER) return json({ erro: 'Usuário ou senha incorretos' }, 401);
    const novo = crypto.randomUUID() + crypto.randomUUID();
    await env.DB.batch([
      env.DB.prepare('DELETE FROM tentativas WHERE ip = ?').bind(ip),
      env.DB.prepare('DELETE FROM sessoes WHERE expira < ?').bind(agora),
      env.DB.prepare('INSERT INTO sessoes VALUES (?, ?)').bind(await sha(novo), agora + 28800000)
    ]);
    return json({ ok: true }, 200, { 'Set-Cookie': `__Host-sessao=${novo}; Path=/; HttpOnly; Secure; SameSite=Strict; Max-Age=28800` });
  }

  // Daqui para baixo, só administrador
  if (!token || !await env.DB.prepare('SELECT 1 FROM sessoes WHERE token = ? AND expira > ?').bind(await sha(token), agora).first())
    return json({ erro: 'Faça login' }, 401);

  if (rota === '/api/logout' && metodo === 'POST') {
    await env.DB.prepare('DELETE FROM sessoes WHERE token = ?').bind(await sha(token)).run();
    return json({ ok: true });
  }
  if (rota === '/api/imagens' && metodo === 'POST') {
    const { tipo, conteudo } = await req.json();
    if (tipo !== 'image/jpeg' || typeof conteudo !== 'string' || conteudo.length > 900000) return json({ erro: 'Imagem inválida ou grande demais' }, 400);
    const id = crypto.randomUUID();
    await env.DB.prepare('INSERT INTO imagens VALUES (?, ?, ?)').bind(id, tipo, conteudo).run();
    return json({ url: `/img/${id}` });
  }
  if (rota === '/api/produtos' && metodo === 'GET') return json(await listar(env, true));

  const id = Number(rota.match(/^\/api\/produtos\/(\d+)$/)?.[1]);
  if (id && metodo === 'DELETE') {
    await env.DB.prepare('DELETE FROM produtos WHERE id = ?').bind(id).run();
    return json({ ok: true });
  }
  if ((rota === '/api/produtos' && metodo === 'POST') || (id && metodo === 'PUT')) {
    const corpo = await req.json();
    const d = validar(corpo);
    if (!d) return json({ erro: 'Confira nome, preço, link https, "para quem" e categoria' }, 400);
    const status = ['ativo', 'inativo', 'arquivado'].includes(corpo.status) ? corpo.status : 'ativo';
    const q = id
      ? env.DB.prepare('UPDATE produtos SET status = ?, dados = ? WHERE id = ?').bind(status, JSON.stringify(d), id)
      : env.DB.prepare('INSERT INTO produtos (status, dados) VALUES (?, ?)').bind(status, JSON.stringify(d));
    await q.run();
    return json({ ok: true });
  }
  return json({ erro: 'Não encontrado' }, 404);
}

async function pagina(req, env, url) {
  const res = await env.ASSETS.fetch(req);
  const perfil = String(env.INSTAGRAM || '').replace(/[^\w.]/g, '');
  const titulo = 'Achei — o presente perfeito';
  const desc = 'Responda 3 perguntas e receba ideias de presente.';
  const metas = Object.entries({ 'og:type': 'website', 'og:title': titulo, 'og:description': desc, 'og:url': url.origin + '/', 'og:image': url.origin + '/assets/imagens/og.png', 'twitter:card': 'summary_large_image' })
    .map(([k, v]) => `<meta property="${k}" content="${v}">`).join('');
  const insta = `<p>Achei — uma iniciativa do <a style="color:inherit" href="https://instagram.com/${perfil}" target="_blank" rel="noopener">@${perfil}</a></p>
<p><a style="display:inline-block;padding:12px 20px;border-radius:999px;background:#a84b2a;color:#fff;text-decoration:none" href="https://instagram.com/${perfil}" target="_blank" rel="noopener">Acompanhe no Instagram</a></p>`;
  return new HTMLRewriter()
    .on('head', { element: e => { e.append(metas + `<meta name="description" content="${desc}">`, { html: true }); } })
    .on('footer', { element: e => { if (perfil && perfil !== 'SEU_INSTAGRAM') e.append(insta, { html: true }); } })
    .on('body', { element: e => { e.append('<script src="/js/extras.js"></script>', { html: true }); } })
    .transform(res);
}

export default {
  async fetch(req, env) {
    const url = new URL(req.url), rota = url.pathname;
    try {
      if (rota === '/' || rota === '/index.html') return await pagina(req, env, url);
      if (!/^\/(api|img|data)\//.test(rota)) return env.ASSETS.fetch(req);
      await preparar(env, url);
      if (rota === '/data/produtos.json') {
        const lista = await listar(env, false);
        // destaques no fim: a página inicial mostra a lista de trás para frente
        lista.sort((a, b) => !!a.destaque - !!b.destaque);
        return json(lista);
      }
      if (rota.startsWith('/img/')) {
        const i = await env.DB.prepare('SELECT * FROM imagens WHERE id = ?').bind(rota.slice(5)).first();
        return i ? new Response(bytes(i.conteudo), { headers: { 'Content-Type': i.tipo, 'Cache-Control': 'public, max-age=31536000', 'X-Content-Type-Options': 'nosniff' } }) : new Response('', { status: 404 });
      }
      if (rota.startsWith('/api/')) return await api(req, env, url);
      return env.ASSETS.fetch(req);
    } catch (e) {
      console.error(e);
      return json({ erro: 'Erro no servidor' }, 500);
    }
  }
};
