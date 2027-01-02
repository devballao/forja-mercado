import A from 'node:assert'; import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path';
import { resumir as unicos, rodar as ninja } from './ninja.mjs';
import { precificar, rodar, firme } from './coletor.mjs';
const P = 'Metadata/Items/', EX = 'Currency/CurrencyAddModToRare', DV = 'Currency/CurrencyModValues', CH = 'Currency/CurrencyRerollRare', X = 'SoulCores/RuneWardSpecial2';
const m = (a, qa, b, qb, league = 'Liga') => ({ league, market_id: P + a + '|' + P + b, market_pair: [P + a, P + b], volume_traded: { [P + a]: qa, [P + b]: qb } });
let r = precificar([m(DV, 10, EX, 4000), m(CH, 100, DV, 5), m(X, 3, CH, 1), m(X, 2, DV, 0)]);
A.equal(r.ex[DV], 400); A.equal(r.ex[CH], 20); A.deepEqual(r.it[X], [0, 0, 0, 0, 3, 20]);
A.equal(precificar([], { [DV]: 7 }).ex[DV], 7); // sem troca na hora, mantém a última cotação
// troca absurda: 30 unidades a 28.000 não podem puxar o preço de 170 unidades a 6
{ const f = firme([[6.6, 1148], [28220, 874900]]); A(Math.abs(f.p - 6.6) < .01 && f.v === 1148); A.equal(firme([[0, 0]]), null); }
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'fm')), T0 = 1798250400, J = n => JSON.parse(fs.readFileSync(path.join(dir, n)));
const pega = async id => ({ next_change_id: id >= pega.fim ? id : id === T0 - 36000 ? id + 7200 : id + 3600, markets: [m(DV, 10, EX, 4000), m(X, 10, EX, id > T0 - 14400 ? 200 : 100), m(X, 1, EX, 9, 'Amigos (PL123)'), m(DV, 1, EX, 300, 'HC Liga')] });
pega.fim = T0; let o = await rodar(dir, { agora: T0 + 100, pega, pausa: 0 }); A.equal(o.n, 167);
let g = J('agora.json'), i = g.ligas.Liga.it[X]; A.deepEqual(Object.keys(g.ligas), ['Liga', 'HC Liga']); A.equal(g.ligas.Liga.dv, 400);
A.equal(i.x, 20); A.equal(i.d, 100); A.equal(i.s, 100); A.equal(i.p, 'Runa de Salvaguarda da Proteção'); A.equal(i.g.length, 12); A.equal(i.w.length, 14);
let h = J('hist-liga.json'); A.equal(h.p[X].length, 168); A.equal(h.p[X].filter(x => x == null).length, 1); A(Object.keys(h.d[X]).length >= 6);
o = await rodar(dir, { agora: T0 + 200, pega, pausa: 0 }); A.equal(o.n, 0);
pega.fim = T0 + 7200; o = await rodar(dir, { agora: T0 + 7300, pega, pausa: 0 }); A.equal(o.n, 2); h = J('hist-liga.json'); A.equal(h.p[X].length, 168); A.equal(J('agora.json').em, T0 + 3600);
console.log('ok', fs.readdirSync(dir).map(f => f + ' ' + fs.statSync(path.join(dir, f)).size));
{ const core = { primary: 'divine', rates: { exalted: 300, chaos: 15 } }, linha = { name: 'Mageblood', baseType: 'Utility Belt', primaryValue: 2, listingCount: 40, levelRequired: 55, sparkLine: { totalChange: 40.91, data: [0, 1, null] }, explicitModifiers: [{ text: '+(17-23)% to [Resistances|Chaos Resistance]' }, { text: 'x', optional: true }] };
  A.deepEqual(unicos([[2, { core, lines: [linha] }]], true).it[0].m, ['+(17-23)% to Chaos Resistance']); A.equal(unicos([[2, { core, lines: [linha] }]]).it[0].m, undefined);
  const u = unicos([[2, { core, lines: [linha, { name: 'x', primaryValue: 0 }] }], [3, null], [4, { core: { primary: 'chaos', rates: {} }, lines: [linha] }]]); A.equal(u.it.length, 1); A.deepEqual([u.dv, u.ch, u.it[0].x, u.it[0].s, u.it[0].q], [300, 20, 600, 40.91, 40]);
  const d2 = fs.mkdtempSync(path.join(os.tmpdir(), 'fn')); let n = 0; const busca = async q => { n++; return q === 'leagues' ? [{ id: 'A' }, { id: 'HC A' }, { id: 'Standard' }, { id: 'Velha' }] : { core, lines: [linha] }; };
  await ninja(d2, { busca, pausa: 0, agora: 1e6 }); A.equal(n, 28); await ninja(d2, { busca, pausa: 0, agora: 1e6 + 1200 }); A.equal(n, 28); A.equal(Object.keys(JSON.parse(fs.readFileSync(path.join(d2, 'unicos.json'))).ligas).length, 3); await A.rejects(ninja(d2, { busca: async q => q === 'leagues' ? [{ id: 'A' }] : null, pausa: 0, agora: 2e6 })); }
console.log('ninja ok');
