// Preços de itens únicos e tábuas de Path of Exile 2.
// Fonte: API pública de economia do poe.ninja (https://poe.ninja/docs/api). Só os endereços de economia são usados.
// Eles pedem: identificar o programa, não repetir pedidos à toa e não chamar direto do computador de cada pessoa. Por isso roda aqui, uma vez por hora.
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

export const BASE = 'https://poe.ninja/poe2/api/economy/';
const UA = 'forja-mercado/1.1 (contact: https://github.com/devballao/forja-mercado)';
export const TIPOS = ['UniqueWeapons', 'UniqueArmours', 'UniqueAccessories', 'UniqueFlasks', 'UniqueCharms', 'UniqueJewels', 'UniqueSanctumRelics', 'UniqueTablets', 'PrecursorTablets'];
const espera = ms => new Promise(r => setTimeout(r, ms));
export async function pega(u) {
  for (let t = 0; ; t++) {
    let r, e; try { r = await fetch(BASE + u, { headers: { 'User-Agent': UA, Accept: 'application/json' }, signal: AbortSignal.timeout(30000) }); if (r.ok) return await r.json(); if (r.status === 404) return null; e = 'HTTP ' + r.status; } catch (x) { e = x.message; }
    if (t === 2 || r && [401, 403].includes(r.status)) throw Error(`poe.ninja ${u}: ${e}`); await espera(Math.max((+r?.headers.get('retry-after') || 0) * 1000, 4000 * 2 ** t));
  }
}
const num = x => x == null || !isFinite(x) ? null : +x.toPrecision(4);
// Junta as respostas de uma liga. x = preço em Orbes Exaltados, s = variação na semana em %, g = curva da semana, q = quantas ofertas.
export function resumir(partes, mods) {
  const it = []; let dv = null, ch = null;
  for (const [t, d] of partes) {
    const r = d?.core?.rates; if (!d?.lines?.length || d.core.primary !== 'divine' || !(r?.exalted > 0)) continue; dv ??= num(r.exalted); ch ??= r.chaos > 0 ? num(r.exalted / r.chaos) : null;
    for (const l of d.lines) { if (!l.name || !(l.primaryValue > 0)) continue; const k = l.sparkLine || {}, o = { n: l.name, b: l.baseType || '', t, x: num(l.primaryValue * r.exalted), s: num(k.totalChange), q: l.listingCount || 0 }; if (Array.isArray(k.data) && k.data.some(v => v)) o.g = k.data.map(num); if (l.variant) o.v = l.variant; if (l.corrupted) o.c = 1; if (l.levelRequired) o.l = l.levelRequired;
      // Modificadores, para a Forja saber quais combinam com cada build. "[Resistances|Chaos Resistance]" vira "Chaos Resistance".
      if (mods && t < 6) { const m = [...(l.implicitModifiers || []), ...(l.explicitModifiers || [])].filter(x => !x.optional && x.text).map(x => x.text.replace(/\[([^\]|]*)\|([^\]]*)\]/g, '$2').replace(/\[([^\]]*)\]/g, '$1')); if (m.length) o.m = m; } it.push(o); }
  }
  return it.length ? { dv, ch, it } : null;
}
export async function rodar(dir, { busca = pega, pausa = 1200, agora = Date.now() / 1000 } = {}) {
  const f = path.join(dir, 'unicos.json'); let antes = {}; try { antes = JSON.parse(fs.readFileSync(f, 'utf8')); } catch {}
  if (agora - (antes.em || 0) < 3000) return { n: 0 };
  // A liga atual, a versão Hardcore dela e a Standard.
  const L = (await busca('leagues')).slice(0, 3).map(l => l.id), ligas = {};
  for (const l of L) { const p = []; for (const t of TIPOS) { p.push([TIPOS.indexOf(t), await busca(`stash/current/item/overview?league=${encodeURIComponent(l)}&type=${t}`)]); if (pausa) await espera(pausa); } const r = resumir(p, l === L[0]); if (r) ligas[l] = r; }
  if (!Object.keys(ligas).length) throw Error('O poe.ninja respondeu sem preços.');
  fs.writeFileSync(f, JSON.stringify({ v: 1, em: Math.round(agora), tipos: TIPOS, ligas })); return { n: Object.keys(ligas).length, ligas };
}
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const r = await rodar(process.argv[2] || 'dados'); console.log(r.n ? Object.entries(r.ligas).map(([l, x]) => `${l}: ${x.it.length} preços, 1 divino = ${x.dv} exaltados`).join('\n') : 'Ainda não faz uma hora. Nada a buscar.');
}
