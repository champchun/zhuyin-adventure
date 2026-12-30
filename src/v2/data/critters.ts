// 注音鍊金術彩蛋：24 個小動物／小物（不能解擋路者；做出來就出現在小鎮上，派對時集合跳舞）。
// 兔 ㄊㄨ 與主線「土 ㄊㄨ」同 key，已剔除。
export type CritterBehavior = 'walker' | 'prop' | 'floater';
export type CritterFx = 'heart' | 'splash' | 'petal' | 'leaf' | 'rain' | 'sparkle' | 'note' | 'bubble' | 'puff';
export interface CritterDef { key: string; word: string; behavior: CritterBehavior; say: string; fx: CritterFx; hint: string }

export const CRITTER_DEFS: CritterDef[] = [
  { key: 'ㄇㄠ', word: '貓', behavior: 'walker', say: '喵～', fx: 'heart', hint: '會喵喵叫的毛茸茸朋友' },
  { key: 'ㄍㄡ', word: '狗', behavior: 'walker', say: '汪！', fx: 'heart', hint: '會搖尾巴、汪汪叫的好朋友' },
  { key: 'ㄩ', word: '魚', behavior: 'walker', say: '噗～', fx: 'splash', hint: '住在水裡、會吐泡泡' },
  { key: 'ㄋㄧㄠ', word: '鳥', behavior: 'floater', say: '啾啾', fx: 'note', hint: '在天空飛的小歌手' },
  { key: 'ㄐㄧ', word: '雞', behavior: 'walker', say: '咕咕咕', fx: 'puff', hint: '早上喔喔叫、會啄地板' },
  { key: 'ㄧㄚ', word: '鴨', behavior: 'walker', say: '呱呱', fx: 'splash', hint: '搖搖擺擺走路、呱呱叫' },
  { key: 'ㄓㄨ', word: '豬', behavior: 'walker', say: '呼嚕', fx: 'bubble', hint: '愛打滾、鼻子圓圓的' },
  { key: 'ㄧㄤ', word: '羊', behavior: 'walker', say: '咩～', fx: 'puff', hint: '毛捲捲、愛吃草' },
  { key: 'ㄒㄩㄥ', word: '熊', behavior: 'walker', say: '哈～啊', fx: 'puff', hint: '大大的、愛吃蜂蜜' },
  { key: 'ㄨㄚ', word: '蛙', behavior: 'walker', say: '呱！', fx: 'splash', hint: '住在池塘、跳得遠' },
  { key: 'ㄔㄜ', word: '車', behavior: 'walker', say: '叭叭！', fx: 'note', hint: '有輪子，沿著路跑' },
  { key: 'ㄏㄨㄚ', word: '花', behavior: 'prop', say: '香香', fx: 'petal', hint: '長在草地、香香的' },
  { key: 'ㄕㄨ', word: '樹', behavior: 'prop', say: '沙沙', fx: 'leaf', hint: '高高的，會長葉子' },
  { key: 'ㄘㄠ', word: '草', behavior: 'prop', say: '沙沙', fx: 'leaf', hint: '綠綠的，地上一叢叢' },
  { key: 'ㄩㄣ', word: '雲', behavior: 'floater', say: '滴答', fx: 'rain', hint: '白白軟軟，飄在天上' },
  { key: 'ㄒㄧㄥ', word: '星', behavior: 'floater', say: '閃閃', fx: 'sparkle', hint: '夜晚在天上眨眼睛' },
  { key: 'ㄩㄝ', word: '月', behavior: 'floater', say: '晚安', fx: 'sparkle', hint: '晚上掛在天上，有時彎彎的' },
  { key: 'ㄔㄨㄢ', word: '船', behavior: 'prop', say: '嗚～', fx: 'splash', hint: '在水上漂的交通工具' },
  { key: 'ㄑㄧㄡ', word: '球', behavior: 'prop', say: '咚咚', fx: 'puff', hint: '圓滾滾，會彈跳' },
  { key: 'ㄓㄨㄥ', word: '鐘', behavior: 'prop', say: '叮咚～', fx: 'note', hint: '會敲出叮咚聲' },
  { key: 'ㄙㄢ', word: '傘', behavior: 'prop', say: '嘩啦', fx: 'rain', hint: '下雨時撐開擋雨' },
  { key: 'ㄉㄢ', word: '蛋', behavior: 'prop', say: '喀啦！', fx: 'sparkle', hint: '圓圓的，裡面也許有小生命' },
  { key: 'ㄍㄨㄚ', word: '瓜', behavior: 'prop', say: '啵！', fx: 'heart', hint: '圓滾滾的大水果' },
  { key: 'ㄊㄤ', word: '糖', behavior: 'prop', say: '甜甜', fx: 'sparkle', hint: '甜甜的、閃閃發光' },
];
