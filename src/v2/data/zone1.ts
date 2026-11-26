// 第一區：農莊鎮。五個區由淺入深：村口（教學）→ 馬廄 → 菜園 → 晾衣場 → 農舍（頭目）。
// 手牌＝這一區玩家拿得到的卡；locked＝預先放好、不能換的格子（這時該層的 hand 要是空的）。
// 怪物的外型（像素圖）在 src/v2/gfx/monsterArt2.ts。
import type { MonsterDef } from '../core/battle';

export interface ZoneDef {
  id: string;
  name: string;
  intro: string;
  hand: { c: string[]; m: string[]; v: string[] };
  locked?: { c?: string; m?: string; v?: string };
  monsters: MonsterDef[];
  boss?: boolean;
}

const mon = (id: string, name: string, pic: string, syllable: string): MonsterDef => ({ id, name, pic, syllable });

export const FARM_ZONES: ZoneDef[] = [
  {
    id: 'gate', name: '村口', intro: '迷霧蓋住了農莊鎮，連村口的馬都沒有名字了。韻母 ㄚ 已經放好，只要選對聲母！',
    hand: { c: ['ㄇ', 'ㄅ', 'ㄈ'], m: [], v: [] }, locked: { v: 'ㄚ' },
    monsters: [mon('horse1', '馬', '🐴', 'ㄇㄚ')],
  },
  {
    id: 'stable', name: '馬廄', intro: '馬廄裡灰灰的。這次聲母和韻母都要自己選。',
    hand: { c: ['ㄇ', 'ㄅ'], m: [], v: ['ㄚ', 'ㄛ'] },
    monsters: [mon('mom1', '媽', '👩', 'ㄇㄚ'), mon('horse2', '馬', '🐴', 'ㄇㄚ')],
  },
  {
    id: 'garden', name: '菜園', intro: '菜園的蘿蔔和小雞都失去了名字。多試幾個組合，看看會發現什麼音！',
    hand: { c: ['ㄇ', 'ㄅ', 'ㄆ'], m: [], v: ['ㄚ', 'ㄛ', 'ㄧ'] },
    monsters: [mon('dad1', '爸', '👨', 'ㄅㄚ'), mon('eight1', '八', '8️⃣', 'ㄅㄚ'), mon('pull1', '拔', '🥕', 'ㄅㄚ')],
  },
  {
    id: 'laundry', name: '晾衣場', intro: '晾衣繩上的東西都變灰了。四個聲母都要用上！',
    hand: { c: ['ㄅ', 'ㄆ', 'ㄇ', 'ㄈ'], m: [], v: ['ㄚ', 'ㄛ', 'ㄧ', 'ㄨ'] },
    monsters: [mon('scarf1', '帕', '🧣', 'ㄆㄚ'), mon('crawl1', '爬', '🐛', 'ㄆㄚ'), mon('hair1', '髮', '💇', 'ㄈㄚ')],
  },
  {
    id: 'house', name: '農舍', intro: '迷霧偷走了牆上的全家福！頭目身上鎖著四個名字，要一個一個拼回來。',
    hand: { c: ['ㄅ', 'ㄆ', 'ㄇ', 'ㄈ'], m: [], v: ['ㄚ', 'ㄛ', 'ㄧ', 'ㄨ'] }, boss: true,
    monsters: [mon('boss_dad', '爸', '🌫️', 'ㄅㄚ'), mon('boss_mom', '媽', '🌫️', 'ㄇㄚ'), mon('boss_scarf', '帕', '🌫️', 'ㄆㄚ'), mon('boss_hair', '髮', '🌫️', 'ㄈㄚ')],
  },
];
