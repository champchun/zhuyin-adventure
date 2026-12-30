// 二代 M2 的劇情台詞：嘟嘟博士（開場、提示）、星星婆婆與金幣爺爺（派對後閒聊）、結局派對。
// 口吻同一代 ENDING_LINES：短句、溫暖、小朋友聽得懂。擋路者不是壞人，只是忘了自己需要什麼。
import { OBSTACLES } from './obstacles';

export interface Line { who: string; text: string }

export const DOCTOR_NAME = '嘟嘟博士';

/** 第一次進場：無聲大霧、合成台、先拼 ㄅ＋ㄨ。 */
export const DOCTOR_INTRO: string[] = [
  '歡迎來到農莊鎮！我是嘟嘟博士。',
  '前幾天，一陣「無聲大霧」飄過小鎮，把拼在一起的聲音都拆散了。小鎮也跟著變成灰白色。',
  '路上的大家不是壞人喔，他們只是忘了自己需要什麼。',
  '看，這是合成台！把注音符號放進去，就能把聲音拼回來，做出東西。',
  '先試試看：把 ㄅ 和 ㄨ 放進去，會做出什麼呢？',
];

/** 依「下一位還沒通過的擋路者」給提示，順序同 OBSTACLES（七位）。 */
export const DOCTOR_HINTS: string[] = [
  '東邊有個小孩出石頭擋著路。石頭怕什麼呢？去合成台拼 ㄅ＋ㄨ 看看！',
  '東邊的小徑堆滿了落葉。輕輕的落葉，什麼能把它吹走呢？',
  '再往東，有一道乾乾的木柵欄。什麼東西能把乾乾的木頭燒掉呢？',
  '南邊有一顆乾枯的種子，它好渴。什麼能讓它喝飽呢？',
  '西南邊有團亂糟糟的繩結。什麼東西能把它喀嚓剪開呢？',
  '西邊的小溪上，木橋斷了一塊。硬硬的、圓圓的，什麼能墊在上面呢？',
  '北邊有個空空的花盆。想讓小芽長出來，要放進什麼呢？',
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

export const PARTY_LINES: Line[] = [
  { who: DOCTOR_NAME, text: '花盆長出小芽了！七個地方的聲音，全部拼回來了！' },
  { who: '夥伴', text: '我們做到了！小鎮又有好多好多顏色，我好開心！' },
  { who: '星星婆婆', text: '孩子，你拼出來的每個聲音，都像星星一樣閃閃發光呢！' },
  { who: '金幣爺爺', text: '哈哈，今天的金幣不用數了，我請大家吃糖！' },
  { who: '小動物們', text: '喵～汪！啾啾！呱呱！謝謝你，大家一起跳舞吧！' },
  { who: DOCTOR_NAME, text: '無聲大霧散開了。以後想玩，就來合成台，拼拼看新的聲音吧！' },
  { who: '旁白', text: '恭喜你把小鎮的聲音都拼回來了，真的好厲害！' },
];
