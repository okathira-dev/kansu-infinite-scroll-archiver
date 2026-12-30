const stream = document.querySelector("#stream");
const progress = document.querySelector("#progress");
const play = document.querySelector("#play");
const next = document.querySelector("#next");
const people = ["汐里", "カイ", "青葉", "ナギ", "みなと", "小麦"];
const comments = [
  "一曲目は「月明かり」だね。",
  "今日は波の音が近いなあ。",
  "ピアノの低音、好きです。",
  "港のライトが点きましたね。",
  "拍手が船まで届きそう！",
  "次は何の曲かな。",
  "鳥の声も録れてる。",
  "ここから二重奏だ！",
  "いい風が吹いてきた。",
  "最後の一音まで聴きたい。",
  "またこの港で演奏してほしい。",
  "すてきな夜をありがとう！",
];
const posts = [
  "夜明けの灯台まで歩いた。光が消えるころ、空が薄い桃色に。",
  "朝市で大きなレモンを買った。今日はこれでシロップを作る。",
  "始発の船が帰ってきた。桟橋で待っていた猫が一匹。",
  "パン屋の裏口から焼きたての香り。開店まであと少し。",
  "海沿いのベンチを塗り直しました。乾くまでお待ちください。",
  "堤防から小さな魚の群れが見える。銀色の帯みたい。",
  "坂の上の古本屋で、この港の古い絵はがきを見つけた。",
  "青い自転車で一周。坂道を下ると潮の香りがした。",
  "灯台の階段は百段以上。上から見る海はいつもと違う。",
  "白い帆を数えながら朝ごはん。今朝は七つ。",
  "窓際の席が空いた。コーヒーと読みかけの本でひと休み。",
  "船の汽笛が鳴ると、広場の鳩が一斉に飛び立った。",
  "路地の奥に小さなギャラリーができていた。今日は版画展。",
  "小さな入り江で拾った貝殻をスケッチした。",
  "駅前の花屋でひまわりを一本。紙に包んでもらって帰る。",
  "散歩の終わりに振り返ると、遠くの島までくっきり見えた。",
];
const messages = play ? comments : posts;
let count = 0;
function append() {
  const index = count++;
  const entry = document.createElement("article");
  entry.className = "entry";
  const author = people[index % people.length];
  const time = new Date(Date.UTC(2026, 0, 1, play ? 20 : 6, index * (play ? 1 : 8)));
  for (const [name, text] of [
    ["avatar", author[0]],
    ["author", author],
    ["clock", time.toISOString().slice(11, 16)],
    ["serial", String(count).padStart(3, "0")],
    ["message", messages[index]],
  ]) {
    const el = document.createElement(name === "clock" ? "time" : "span");
    el.className = name;
    el.textContent = text;
    if (name === "avatar") el.setAttribute("aria-hidden", "true");
    entry.append(el);
  }
  stream.append(entry);
  if (play && stream.childElementCount > 5) stream.firstElementChild.remove();
  progress.textContent = play
    ? `配信済み ${count} / ${comments.length} 件　・　最新5件を表示`
    : `${count} 件の投稿`;
}

if (play) {
  for (let i = 0; i < 5; i++) append();
  let timer;
  play.onclick = () => {
    if (timer) {
      clearInterval(timer);
      timer = undefined;
      play.textContent = "再開";
      return;
    }
    play.textContent = "一時停止";
    timer = setInterval(() => {
      append();
      if (count === comments.length) {
        clearInterval(timer);
        play.disabled = true;
        play.textContent = "終了";
      }
    }, 2400);
  };
} else {
  const observer = new IntersectionObserver((entries) => {
    if (entries.some((entry) => entry.isIntersecting)) load();
  });
  function load() {
    for (let i = 0; i < 8 && count < posts.length; i++) append();
    next.hidden = count === posts.length;
    if (next.hidden) observer.disconnect();
  }
  load();
  next.onclick = load;
  observer.observe(next);
}
