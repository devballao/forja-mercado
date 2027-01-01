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
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const L = await pega('leagues'); console.log('LIGAS', JSON.stringify(L));
  const liga = L[0].id;
  for (const t of TIPOS) { const d = await pega(`stash/current/item/overview?league=${encodeURIComponent(liga)}&type=${t}`); console.log('TIPO', t, d && Object.keys(d), d?.lines?.length, 'CORE', JSON.stringify(d?.core)?.slice(0, 700)); for (const l of (d?.lines || []).slice(0, t === 'PrecursorTablets' ? 6 : 2)) console.log('  LINHA', JSON.stringify(l).slice(0, 1500)); await espera(1500); }
}
