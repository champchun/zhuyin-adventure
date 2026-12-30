import { describe, expect, it } from 'vitest';
import { NPC_ART, PARTNER_ART, QMARK_ART, TABLE_ART, npcTextureKey, PLAYER_FRAMES, PLAYER_PAL, fitRows } from '../../src/v2/gfx/characterArt';
import { parsePixels } from '../../src/v2/gfx/pixelArt';

describe('角色像素圖', () => {
  it('玩家 6 張都是 16×24，且字元都在調色盤內', () => {
    expect(Object.keys(PLAYER_FRAMES).sort()).toEqual(['down_0', 'down_1', 'side_0', 'side_1', 'up_0', 'up_1']);
    for (const rows of Object.values(PLAYER_FRAMES)) {
      expect(rows.length).toBe(24);
      const px = parsePixels(rows, PLAYER_PAL);
      expect(px[0].length).toBe(16);
    }
  });
  it('夥伴整理後是 16×16，且字元都在調色盤內', () => {
    expect(Object.keys(PARTNER_ART).sort()).toEqual(['bobo', 'momo', 'popo']);
    for (const a of Object.values(PARTNER_ART)) {
      const rows = fitRows(a.rows, 16);
      expect(rows.length).toBe(16);
      expect(parsePixels(rows, a.pal)[0].length).toBe(16);
    }
  });
  it('不用純黑', () => {
    const all = [PLAYER_PAL, ...Object.values(PARTNER_ART).map((a) => a.pal)];
    for (const p of all) for (const c of Object.values(p)) expect(c.toLowerCase()).not.toBe('#000000');
  });
  it('NPC 三位：key 規則、16×24、至少 3 色、字元在調色盤內', () => {
    expect(npcTextureKey('doctor')).toBe('v2_npc_doctor');
    expect(npcTextureKey('granny')).toBe('v2_npc_granny');
    expect(npcTextureKey('grandpa')).toBe('v2_npc_grandpa');
    expect(Object.keys(NPC_ART).sort()).toEqual(['doctor', 'grandpa', 'granny', 'huhu']);
    for (const [id, a] of Object.entries(NPC_ART)) {
      expect(a.rows.length, id).toBe(24);
      expect(parsePixels(a.rows, a.pal)[0].length, id).toBe(16);
      expect(new Set(a.rows.join('').split('').filter((c) => c !== '.')).size, id).toBeGreaterThanOrEqual(3);
      for (const c of Object.values(a.pal)) expect(c.toLowerCase()).not.toBe('#000000');
    }
  });
  it('呼呼怪：key 規則、16×24、至少 4 色、不用純黑、灰白版 key', () => {
    expect(npcTextureKey('huhu')).toBe('v2_npc_huhu');
    expect(`${npcTextureKey('huhu')}_g`).toBe('v2_npc_huhu_g');
    const a = NPC_ART.huhu;
    expect(a.rows).toHaveLength(24);
    expect(parsePixels(a.rows, a.pal)[0].length).toBe(16);
    expect(new Set(a.rows.join('').split('').filter((c) => c !== '.')).size).toBeGreaterThanOrEqual(4);
    for (const r of a.rows) expect(r.length).toBe(16);
  });
  it('合成台 16 寬、問號氣泡 ≤10×10，且各自不用純黑、至少 3 色', () => {
    for (const [name, a, maxW, maxH] of [['table', TABLE_ART, 16, 20], ['qmark', QMARK_ART, 10, 10]] as const) {
      expect(a.rows.length, name).toBeLessThanOrEqual(maxH);
      const px = parsePixels(a.rows, a.pal);
      expect(px[0].length, name).toBeLessThanOrEqual(maxW);
      expect(new Set(a.rows.join('').split('').filter((c) => c !== '.')).size, name).toBeGreaterThanOrEqual(3);
      for (const c of Object.values(a.pal)) expect(c.toLowerCase()).not.toBe('#000000');
    }
    expect(TABLE_ART.rows[0].length).toBe(16);
  });
});
