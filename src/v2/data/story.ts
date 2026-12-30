// 二代 M2 的劇情台詞：嘟嘟博士（開場、提示）、星星婆婆與金幣爺爺（派對後閒聊）、結局派對。
// 口吻同一代 ENDING_LINES：短句、溫暖、小朋友聽得懂。擋路者不是壞人，只是忘了自己需要什麼。
import { OBSTACLES } from './obstacles';

export interface Line { who: string; text: string }

export const DOCTOR_NAME = '嘟嘟博士';

/** 第一次進場：無聲大霧、霧從山坡來、合成台、先拼 ㄅ＋ㄨ。 */
export const DOCTOR_INTRO: string[] = [
  '歡迎來到農莊小鎮！我是嘟嘟博士。',
  '前幾天，一陣「無聲大霧」飄過小鎮，把拼在一起的聲音都拆散了，小鎮也變成灰白色。',
  '霧好像是從山坡那邊吹來的。路上的大家不是壞人，他們只是被大風弄得忘了自己需要什麼。',
  '看，右下角的 ⚒ 就是合成台！把注音符號放進去，就能把聲音拼回來，做出東西。',
  '先看看路邊的石碑，那句話怪怪的。再去東邊找小孩，把 ㄅ 和 ㄨ 拖進空格，會拼出什麼呢？',
];

/** 依「下一位還沒通過的擋路者」給提示，順序同 OBSTACLES（七位）。 */
export const DOCTOR_HINTS: string[] = [
  '東邊有個小孩一直出石頭擋著路。石頭怕什麼呢？走過去，把注音拖進空格，拼出 ㄅ＋ㄨ 看看！',
  '再往東，小徑被落葉堆住了。輕輕的落葉，什麼能把它吹走呢？',
  '走進營地，有一道乾乾的木柵欄擋在路中間。什麼東西能把乾乾的木頭燒掉呢？旁邊水窪裡的注音，好像可以借一個來用！',
  '營地南邊有一顆乾枯的種子，它好渴。什麼能讓它喝飽呢？',
  '往山坡的路上，有隻小羊被繩結纏住了。什麼東西能把繩子喀嚓剪開呢？',
  '營地東邊的小溪上，木橋斷了一塊。硬硬的、圓圓的，什麼能墊在上面呢？',
  '山坡上有個空空的花盆，後面好像有人躲著。想讓小芽長出來，要放進什麼呢？',
];
export const DOCTOR_ALL_DONE = '大家都想起來了！小鎮又有顏色了。';

/** 全部通過後，博士的閒聊（還沒看過派對時不會用到）。 */
export const DOCTOR_FREE_TALK = '你還可以用合成台玩玩看喔！試試拼出貓、狗、花、星星……小動物會跑出來陪你。';

export const GRANNY_LINES: string[] = ['孩子，你拼出來的每個聲音，都像星星一樣閃閃發光呢！'];
export const GRANDPA_LINES: string[] = ['哈哈，今天的金幣不用數了，我請大家吃糖！'];

/** 下一句博士提示：第一位沒通過的擋路者；全過了給收尾句。 */
export function doctorHint(solved: string[]): string {
  const i = OBSTACLES.findIndex((o) => !solved.includes(o.id));
  return i < 0 ? DOCTOR_ALL_DONE : DOCTOR_HINTS[i];
}

/** 轉場旁白：第一次進營地／山坡（說話者固定，台詞是一句一句的字串）。 */
export const CAMP_ARRIVE_WHO = '旁白';
export const CAMP_ARRIVE: string[] = [
  '這裡是營地和小溪邊。奇怪，營火冷冷的，一個人也沒有。',
  '大風好像在這裡也亂吹過……我們來看看吧！',
];
export const HILL_ARRIVE_WHO = '夥伴';
export const HILL_ARRIVE: string[] = [
  '山坡上的風好大！可是……風裡好像有人在嘆氣。',
  '花盆後面有個圓圓的影子，我們過去看看吧。',
];

/** 呼呼怪在營地的背景自言自語（兩句，分兩個時機播）。 */
export const OVERHEARD_WHO = '遠處的聲音';
export const OVERHEARD: [string, string] = [
  '呼……我只是想說話……可是一張嘴，只有風跑出來……',
  '大家都聽不見我……那我是不是不該待在這裡呢……',
];

export const HUHU_NAME = '呼呼怪';
/** 花盆還沒解開時點呼呼怪（灰白、縮成一團）。 */
export const HUHU_IDLE = '（它縮成一團，不敢看你。）';
/** 結局後點呼呼怪。 */
export const HUHU_THANKS = '謝謝你聽見我！我現在不是一個人了。';

/** 結局第一段：呼呼怪變回彩色、道歉、和解。 */
export const HUHU_APOLOGY: Line[] = [
  { who: HUHU_NAME, text: '對不起……我只是想有人聽見我。' },
  { who: HUHU_NAME, text: '我一用力喊「呼——」，就吹出了大霧，還吹壞了你們的路……' },
  { who: '夥伴', text: '沒關係！我們聽見你的聲音了，你一點都不壞。' },
  { who: DOCTOR_NAME, text: '想說話的時候，把注音拼起來，聲音就會乖乖出來囉。來，我們一起拼拼看！' },
];

/** 結局第二段：復興派對（婆婆、爺爺登場、煙火、小動物跳舞）。 */
export const PARTY_LINES: Line[] = [
  { who: '星星婆婆', text: '哎呀，小鎮又有顏色了！孩子，你拼出來的每個聲音，都像星星一樣閃閃發光呢。' },
  { who: '金幣爺爺', text: '哈哈，今天的金幣不用數了，我請大家吃糖，辦一場復興派對！' },
  { who: '夥伴', text: '看，天空的煙火是用注音拼成的，好漂亮喔！' },
  { who: '小動物們', text: '喵～汪！啾啾！呱呱！大家一起跳舞吧！' },
  { who: HUHU_NAME, text: '我也想學拼音，下次，我想親口跟大家說「你好」。' },
  { who: DOCTOR_NAME, text: '無聲大霧散開了。以後想玩，就來合成台，拼拼看新的聲音吧！' },
  { who: '旁白', text: '恭喜你把小鎮的聲音都拼回來了，真的好厲害！' },
];
