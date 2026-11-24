// 以 Azure AI Speech 預先產生二代的「整個音節」錄音（一般與慢速各一個 mp3）。
//   npm run gen:syllables -- --dry          只列出要產生的音節與預估字元數，不呼叫 Azure
//   npm run gen:syllables                   產生缺少的音節
//   npm run gen:syllables -- --only ㄇㄚ    只產生指定音節（試聽用）
//   npm run gen:syllables -- --force        已存在也重新產生
// 環境變數：AZURE_SPEECH_KEY、AZURE_SPEECH_REGION（必填）；AZURE_SPEECH_VOICE（預設 zh-TW-HsiaoChenNeural）、
// AZURE_SPEECH_RATE（一般速度，預設 -10%）、AZURE_SPEECH_SLOW_RATE（慢速，預設 -40%）。金鑰只放環境變數，不要寫進檔案或 commit。
// 產生後請逐個聽過，確認「就是這個音」，再把音節加進 src/v2/data/syllableAudio.ts 的 VERIFIED_SYLLABLES。
// 注意：念的是例字（如「媽」），所以聲音帶有那個字的聲調；本版不教聲調。
import fs from 'node:fs';
import path from 'node:path';
import { SYLLABLES } from '../src/v2/data/syllables';

const args = process.argv.slice(2);
const has = (f: string) => args.includes(f);
const only = has('--only') ? args[args.indexOf('--only') + 1] : '';
const VOICE = process.env.AZURE_SPEECH_VOICE ?? 'zh-TW-HsiaoChenNeural';
const RATE = process.env.AZURE_SPEECH_RATE ?? '-10%';
const SLOW = process.env.AZURE_SPEECH_SLOW_RATE ?? '-40%';
const KEY = process.env.AZURE_SPEECH_KEY;
const REGION = process.env.AZURE_SPEECH_REGION;
const OUT = path.resolve('public/audio/syllables');
const FORMAT = 'audio-24khz-48kbitrate-mono-mp3';

const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const ssml = (text: string, rate: string) =>
  `<speak version="1.0" xmlns="http://www.w3.org/2001/10/synthesis" xml:lang="zh-TW"><voice name="${VOICE}"><prosody rate="${rate}">${esc(text)}</prosody></voice></speak>`;

async function synth(text: string, rate: string): Promise<Buffer> {
  const res = await fetch(`https://${REGION}.tts.speech.microsoft.com/cognitiveservices/v1`, {
    method: 'POST',
    headers: {
      'Ocp-Apim-Subscription-Key': KEY!,
      'Content-Type': 'application/ssml+xml',
      'X-Microsoft-OutputFormat': FORMAT,
      'User-Agent': 'zhuyin-adventure-syllable-gen',
    },
    body: ssml(text, rate),
  });
  if (!res.ok) throw new Error(`Azure ${res.status} ${res.statusText}: ${(await res.text()).slice(0, 300)}`);
  return Buffer.from(await res.arrayBuffer());
}

const entries = Object.entries(SYLLABLES).filter(([k]) => !only || k === only);
if (only && !entries.length) { console.error(`字典裡沒有音節 ${only}`); process.exit(1); }
const jobs = entries.flatMap(([k, d]) => [
  { key: k, text: d.word, rate: RATE, file: path.join(OUT, `${d.file}.mp3`) },
  { key: k, text: d.word, rate: SLOW, file: path.join(OUT, `${d.file}_slow.mp3`) },
]);
const todo = jobs.filter((j) => has('--force') || !fs.existsSync(j.file));
// Azure 中文每字以 2 個字元計費；這裡只是粗估
const chars = todo.reduce((a, j) => a + j.text.length * 2, 0);
console.log(`音節 ${entries.length} 個，要產生 ${todo.length} 個檔案，預估計費字元約 ${chars}。`);
for (const j of todo) console.log(`  ${j.key}　${j.text}　${path.basename(j.file)}`);
if (has('--dry') || !todo.length) process.exit(0);
if (!KEY || !REGION) { console.error('請設定環境變數 AZURE_SPEECH_KEY 與 AZURE_SPEECH_REGION'); process.exit(1); }

fs.mkdirSync(OUT, { recursive: true });
for (const j of todo) {
  fs.writeFileSync(j.file, await synth(j.text, j.rate));
  console.log(`已產生 ${path.basename(j.file)}`);
}
console.log('完成。請逐個聽過，確認沒問題再加進 src/v2/data/syllableAudio.ts 的 VERIFIED_SYLLABLES。');
