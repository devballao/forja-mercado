// Coletor de preços do Path of Exile 2.
// Fonte: API oficial e pública de câmbio da Grinding Gear Games, um resumo por hora.
// https://www.pathofexile.com/developer/docs/reference#currencyexchange
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

export const API = 'https://web.poecdn.com/api/currency-exchange/poe2/';
const UA = 'forja-mercado/1.0 (contact: https://github.com/devballao/forja-mercado)';
const HORA = 3600, HORAS = 168, DIAS = 120, RECENTES = 6;
const PRE = 'Metadata/Items/', EX = 'Currency/CurrencyAddModToRare', DV = 'Currency/CurrencyModValues', CH = 'Currency/CurrencyRerollRare', BASES = [EX, DV, CH];
const num = x => x == null || !isFinite(x) ? null : +x.toPrecision(4);
export const slug = l => l.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

// Transforma os mercados de uma hora em preço por item, tudo medido em Orbes Exaltados.
// Só entram trocas que aconteceram de verdade: preço = total pago / total recebido.
export function precificar(mercados, antes = {}) {
  const par = new Map();
  for (const m of mercados) {
    const [a, b] = m.market_pair, qa = m.volume_traded?.[a] || 0, qb = m.volume_traded?.[b] || 0; if (!(qa > 0 && qb > 0)) continue;
    const A = a.replace(PRE, ''), B = b.replace(PRE, ''); par.set(A + '|' + B, [qa, qb]); par.set(B + '|' + A, [qb, qa]);
  }
  const taxa = (i, j) => { const p = par.get(i + '|' + j); return p ? p[1] / p[0] : null; };
  const ex = { [EX]: 1 }; ex[DV] = taxa(DV, EX) ?? antes[DV] ?? null; ex[CH] = taxa(CH, EX) ?? (taxa(CH, DV) && ex[DV] ? taxa(CH, DV) * ex[DV] : antes[CH] ?? null);
  const it = {};
  for (const [k, [q, qb]] of par) {
    const [i, b] = k.split('|'), n = BASES.indexOf(b); if (n < 0 || ex[b] == null) continue;
    const x = it[i] ||= [0, 0, 0, 0, 0, 0]; x[n * 2] += q; x[n * 2 + 1] += qb * ex[b];
  }
  return { ex, it };
}

// Resiste a trocas absurdas (alguém passando divinos a um amigo por um item barato, por exemplo).
// Acha o preço em que metade das unidades trocou de mãos e descarta o que ficou a mais de 3x dele.
export function firme(obs, ref) {
  const o = obs.filter(([p, v]) => p > 0 && v > 0).sort((a, b) => a[0] - b[0]); if (!o.length) return null;
  let m = ref; if (!m) { const t = o.reduce((s, [p, v]) => s + v / p, 0) / 2; let a = 0; for (const [p, v] of o) { a += v / p; if (a >= t) { m = p; break; } } }
  const b = o.filter(([p]) => p <= m * 3 && p >= m / 3); if (!b.length) return null; const v = b.reduce((s, x) => s + x[1], 0);
  return { p: v / b.reduce((s, [p, w]) => s + w / p, 0), v };
}

const nova = () => ({ dia: null, ex: {}, p: {}, v: {}, d: {}, rec: [] });
// Junta uma hora ao estado. p = preço por hora, v = volume por hora em exaltados, d = fechamento por dia.
export function juntar(est, id, mercados) {
  const porLiga = new Map();
  for (const m of mercados) { if (/\(PL\d+\)/.test(m.league)) continue; if (!porLiga.has(m.league)) porLiga.set(m.league, []); porLiga.get(m.league).push(m); }
  for (const l of new Set([...Object.keys(est.ligas), ...porLiga.keys()])) {
    const L = est.ligas[l] ||= nova(), r = precificar(porLiga.get(l) || [], L.ex), n = est.horas; L.ex = r.ex;
    const dia = Math.floor(id / 86400), vira = L.dia !== null && dia !== L.dia; if (L.dia === null) L.dia = dia;
    if (vira) { for (const i in L.p) { const u = L.p[i].slice(-24).filter(x => x != null); (L.d[i] ||= {})[L.dia] = u.length ? u[u.length - 1] : null; for (const k in L.d[i]) if (L.d[i][k] == null || +k < dia - DIAS) delete L.d[i][k]; } L.dia = dia; }
    for (const i of new Set([...Object.keys(L.p), ...Object.keys(r.it)])) {
      const x = r.it[i], f = x && firme([0, 2, 4].map(j => [x[j + 1] / x[j], x[j + 1]])), v = f ? f.v : 0;
      const P = L.p[i] ||= Array(Math.min(n, HORAS)).fill(null), V = L.v[i] ||= Array(Math.min(n, HORAS)).fill(0);
      P.push(num(BASES.includes(i) ? (x ? r.ex[i] : null) : f ? f.p : null)); V.push(num(v)); if (P.length > HORAS) { P.shift(); V.shift(); }
      if (!P.some(y => y != null)) { delete L.p[i]; delete L.v[i]; }
    }
    L.rec.push(Object.fromEntries(Object.entries(r.it).map(([k, a]) => [k, a.map(num)]))); if (L.rec.length > RECENTES) L.rec.shift();
  }
  est.horas++; est.ultima = id;
  return est;
}

// Preço de uma janela: média ponderada pelo volume, para uma troca isolada não distorcer.
function janela(P, V, de, ate, ref) { const o = []; for (let i = Math.max(0, de); i < ate; i++) if (P[i] != null) o.push([P[i], V[i]]); return firme(o, ref)?.p ?? null; }
export function resumir(est, nomes) {
  const ligas = {};
  for (const [l, L] of Object.entries(est.ligas)) {
    const it = {}; let tot = 0;
    for (const i in L.p) {
      const P = L.p[i], V = L.v[i], n = P.length, m24 = janela(P, V, n - 24, n), v24 = firme(P.slice(-24).map((p, j) => [p, V.slice(-24)[j]]))?.v || 0; let agora = janela(P, V, n - 3, n, m24), k = n - 3;
      while (agora == null && k > 0) { k -= 3; agora = janela(P, V, k, k + 3, m24); } if (agora == null) continue; if (i === EX) agora = 1;
      const a1 = janela(P, V, n - 27, n - 21), a7 = janela(P, V, n - 168, n - 156), var_ = a => a && i !== EX && k >= n - 6 ? +((agora / a - 1) * 100).toFixed(1) : null;
      // Preço em cada moeda nas últimas horas, para comparar por onde compensa trocar.
            const b = [0, 1, 2].map(j => { const f = firme(L.rec.filter(r => r[i]?.[j * 2]).map(r => [r[i][j * 2 + 1] / r[i][j * 2], r[i][j * 2 + 1]]), agora); return f ? [num(f.p), num(f.v)] : 0; }), nm = nomes[i] || [bonito(i), bonito(i), 'Outros'];
      const g = []; for (let h = n - 48; h < n; h += 4) g.push(num(janela(P, V, h, h + 4)));
      const w = []; for (let h = n - 168; h < n; h += 12) w.push(num(janela(P, V, h, h + 12)));
      tot += v24; it[i] = { n: nm[0], p: nm[1], c: nm[2], x: num(agora), v: num(v24), q: num(v24 / agora), d: var_(a1), s: var_(a7), h: n - 1 - ultimo(P), b, g, w };
    }
    if (tot > 0) ligas[l] = { a: slug(l), dv: num(it[DV]?.x ?? L.ex[DV]), ch: num(it[CH]?.x ?? L.ex[CH]), v: num(tot), it };
  }
  return { v: 1, em: est.ultima, ligas: Object.fromEntries(Object.entries(ligas).sort((a, b) => b[1].v - a[1].v)) };
}
const ultimo = P => { let i = P.length - 1; while (i >= 0 && P[i] == null) i--; return i; };
const bonito = i => i.split('/').pop().replace(/([a-z])([A-Z0-9])/g, '$1 $2');
export const historico = (est, l) => ({ v: 1, em: est.ultima, p: est.ligas[l].p, d: est.ligas[l].d });

const espera = ms => new Promise(r => setTimeout(r, ms));
async function baixar(id) {
  for (let t = 0; ; t++) {
    let r, erro; try { r = await fetch(API + id, { headers: { 'User-Agent': UA, Accept: 'application/json' }, signal: AbortSignal.timeout(60000) }); if (r.ok) return await r.json(); if (r.status === 404) return null; erro = 'HTTP ' + r.status; } catch (e) { erro = e.message; }
    if (t === 4) throw Error(`Falha ao baixar ${id}: ${erro}`);
    await espera(Math.max((+r?.headers.get('retry-after') || 0) * 1000, 3000 * 2 ** t));
  }
}

export async function rodar(dir, { agora = Date.now() / 1000, pega = baixar, pausa = 1000, sempre = false } = {}) {
  fs.mkdirSync(dir, { recursive: true }); const f = n => path.join(dir, n), atual = Math.floor(agora / HORA) * HORA;
  let est; try { est = JSON.parse(fs.readFileSync(f('estado.json'), 'utf8')); if (est.v !== 2) est = null; } catch { est = null; }
  est ||= { v: 2, horas: 0, ultima: null, proxima: atual - HORAS * HORA, ligas: {} };
  // Se ficou muito tempo parado, recomeça a janela em vez de baixar semanas de dados.
  if (atual - est.proxima > HORAS * HORA) est.proxima = atual - HORAS * HORA;
  let n = 0;
  while (est.proxima < atual) {
    const id = est.proxima, d = await pega(id); if (!d || d.next_change_id === id) break;
    juntar(est, id, d.markets || []); n++; est.proxima = Math.max(id + HORA, d.next_change_id || 0);
    // Horas puladas pela API entram vazias, para o gráfico não encurtar.
    for (let h = id + HORA; h < est.proxima && h < atual; h += HORA) juntar(est, h, []);
    if (pausa) await espera(pausa);
  }
  if (n || sempre && est.ultima) {
    const nomes = JSON.parse(fs.readFileSync(new URL('./nomes.json', import.meta.url), 'utf8')), r = resumir(est, nomes), w = (a, o) => fs.writeFileSync(f(a), JSON.stringify(o));
    for (const l of Object.keys(est.ligas)) if (!r.ligas[l]) delete est.ligas[l];
    w('agora.json', r); for (const l in r.ligas) w(`hist-${r.ligas[l].a}.json`, historico(est, l)); w('estado.json', est);
  }
  return { n, est };
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const { n, est } = await rodar(process.argv[2] || 'dados');
  console.log(`${n} hora(s) nova(s). Última: ${est.ultima ? new Date(est.ultima * 1000).toISOString() : 'nenhuma'}.`);
  if (n) { const r = JSON.parse(fs.readFileSync(path.join(process.argv[2] || 'dados', 'agora.json'))); for (const [l, x] of Object.entries(r.ligas)) console.log(`${l}: ${Object.keys(x.it).length} itens, 1 divino = ${x.dv} exaltados, sem nome: ${Object.values(x.it).filter(i => i.c === 'Outros').length}`); }
  if (process.env.GITHUB_OUTPUT) fs.appendFileSync(process.env.GITHUB_OUTPUT, `novas=${n}\n`);
}
