// 已經由使用者「逐個聽過、確認就是這個音」的整音節錄音。
// 檔案放在 public/audio/syllables/<file>.mp3 與 <file>_slow.mp3（用 npm run gen:syllables 產生）。
// 沒列在這裡的音節，戰鬥時降級為看符號（不會拿沒驗證的聲音當標準音）。
export const VERIFIED_SYLLABLES: string[] = [];
