// 二代音節播放。整音節錄音只認 VERIFIED_SYLLABLES；沒有時回傳 false，讓畫面降級成看符號。
import { ZHUYIN_AUDIO } from '../../data/audioMap';
import { SYLLABLES } from '../data/syllables';
import { VERIFIED_SYLLABLES } from '../data/syllableAudio';

export function syllableFile(key: string, slow = false): string | undefined {
  const d = SYLLABLES[key];
  return d ? `audio/syllables/${d.file}${slow ? '_slow' : ''}.mp3` : undefined;
}
export const hasSyllableAudio = (key: string): boolean => VERIFIED_SYLLABLES.includes(key);
/** 開發用：網址加 ?stitch=1 時，沒有整音節錄音就把單音檔接起來播（聽起來不像真的音節，不是正式功能） */
export const stitchEnabled = (): boolean => typeof location !== 'undefined' && new URLSearchParams(location.search).get('stitch') === '1';
/** 二代頁面在 /v2/ 底下，音檔在站台根目錄的 audio/ */
export const assetUrl = (path: string): string => new URL('../' + path, document.baseURI).href;

let ctx: AudioContext | null = null;
const bufs = new Map<string, AudioBuffer | null>();
function ac(): AudioContext {
  if (!ctx) ctx = new (window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext)();
  if (ctx.state === 'suspended') void ctx.resume();
  return ctx;
}
async function loadUrl(path: string): Promise<AudioBuffer | null> {
  if (bufs.has(path)) return bufs.get(path) ?? null;
  try {
    const r = await fetch(assetUrl(path));
    const b = await ac().decodeAudioData(await r.arrayBuffer());
    bufs.set(path, b);
    return b;
  } catch { bufs.set(path, null); return null; }
}
function start(b: AudioBuffer, delay: number) {
  const c = ac();
  const s = c.createBufferSource();
  s.buffer = b;
  s.connect(c.destination);
  s.start(c.currentTime + delay);
}

/** 點卡牌時的單一符號音（一代已驗證的音檔） */
export async function playSymbol(sym: string): Promise<void> {
  const p = ZHUYIN_AUDIO[sym];
  if (!p) return;
  const b = await loadUrl(p);
  if (b) start(b, 0);
}

/** 播整個音節；真的播出聲音才回傳 true。 */
export async function playSyllable(key: string, slow = false): Promise<boolean> {
  if (hasSyllableAudio(key)) {
    const f = syllableFile(key, slow);
    const b = f ? await loadUrl(f) : null;
    if (b) { start(b, 0); return true; }
    return false;
  }
  if (stitchEnabled()) {
    const bs = await Promise.all([...key].map((s) => (ZHUYIN_AUDIO[s] ? loadUrl(ZHUYIN_AUDIO[s]) : Promise.resolve(null))));
    bs.forEach((b, i) => { if (b) start(b, i * 0.22); });
    return bs.some(Boolean);
  }
  return false;
}
