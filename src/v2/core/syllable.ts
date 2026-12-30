// 音節的組成與無效提示。純邏輯，不依賴 DOM。
export interface Parts { c?: string; m?: string; v?: string }

export const keyOf = (p: Parts): string => (p.c ?? '') + (p.m ?? '') + (p.v ?? '');
export const partsLength = (key: string): number => [...key].length;
export function splitKey(key: string): Parts {
  const a = [...key];
  if (a.length === 3) return { c: a[0], m: a[1], v: a[2] };
  return a.length === 2 ? { c: a[0], v: a[1] } : { c: a[0] };
}

/** 拼出不存在的組合時給小朋友看的說明（不扣血）；有規律可講的就講規律。 */
export function invalidNote(p: Parts): string {
  const key = keyOf(p);
  const hasI = p.m === 'ㄧ' || p.v === 'ㄧ';
  if (p.c === undefined) return `「${key}」這個音不存在。`;
  if ((p.c === 'ㄐ' || p.c === 'ㄑ' || p.c === 'ㄒ') && !hasI) return `「${key}」不存在。${p.c} 只喜歡跟 ㄧ 一起玩！`;
  if ((p.c === 'ㄍ' || p.c === 'ㄎ' || p.c === 'ㄏ') && hasI) return `「${key}」不存在。${p.c} 不跟 ㄧ 玩。`;
  return `「${key}」這個音不存在。`;
}
