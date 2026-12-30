// 換圖的純邏輯（不依賴 Phaser）：門表查詢與回頭抵達點。
import { MAPS, doorAt } from '../data/maps';
import type { MapId, Pt } from '../data/maps';

/** 走到這格會換到哪張圖（只看門表）；不是門格回 null。 */
export function nextMapFor(mapId: MapId, x: number, y: number): { to: MapId; arrive: Pt } | null {
  const d = doorAt(mapId, x, y);
  return d ? { to: d.to, arrive: { ...d.arrive } } : null;
}

/** 進入某張圖時的抵達格：從 from 那張圖的門進來＝該門指定的抵達點；沒給或沒有門相連＝出生點。 */
export function arriveFor(mapId: MapId, from?: MapId): Pt {
  const d = from && from !== mapId ? MAPS[from].doors.find((x) => x.to === mapId) : undefined;
  return { ...(d ? d.arrive : MAPS[mapId].start) };
}
