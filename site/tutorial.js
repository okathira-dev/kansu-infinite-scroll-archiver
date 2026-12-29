const books = [
  ["夜明けの海辺", "旅の記録"],
  ["島をつなぐ海路", "紀行"],
  ["深海の色を集める", "自然科学"],
  ["月の満ち欠け", "天文"],
  ["雨の植物園", "植物"],
  ["山の上の郵便局", "物語"],
  ["小さな灯台の日々", "随筆"],
  ["路地裏の地図", "街歩き"],
  ["野鳥の足あと", "自然科学"],
  ["夏の星座をたどる", "天文"],
  ["青い車窓", "旅の記録"],
  ["木の器と食卓", "暮らし"],
  ["海鳥の声を聴く", "自然科学"],
  ["珈琲と朝の散歩", "暮らし"],
  ["森を抜ける鉄道", "紀行"],
  ["街角の水彩画", "美術"],
  ["海風と手紙", "物語"],
  ["秋の図書室", "随筆"],
  ["小舟でめぐる運河", "紀行"],
  ["光を編む", "工芸"],
  ["彗星と暮らす", "天文"],
  ["夜行列車の記憶", "随筆"],
  ["海と雲のあいだ", "写真"],
  ["春を待つ庭", "植物"],
];
const feed = document.querySelector("#books");
const total = document.querySelector("#total");
const more = document.querySelector("#more");
let count = 0;

function addBatch() {
  const fragment = document.createDocumentFragment();
  for (let i = 0; i < 12; i++) {
    const index = count % books.length;
    const [title, genre] = books[index];
    const volume = Math.floor(count / books.length) + 1;
    const article = document.createElement("article");
    article.className = "volume";
    const cover = document.createElement("img");
    cover.className = "cover";
    cover.width = 250;
    cover.height = 250;
    cover.alt = `『${title}』の表紙`;
    cover.src = `../covers/${String(index + 1).padStart(2, "0")}.webp`;
    article.append(cover);
    for (const [tag, name, value] of [
      ["span", "number", String(count + 1).padStart(3, "0")],
      ["h3", "title", volume === 1 ? title : `${title} 第${volume}巻`],
      ["span", "genre", genre],
    ]) {
      const element = document.createElement(tag);
      element.className = name;
      element.textContent = value;
      article.append(element);
    }
    fragment.append(article);
    count++;
  }
  feed.append(fragment);
  total.textContent = `${count}冊を表示中`;
}

addBatch();
more.hidden = false;
more.addEventListener("click", addBatch);
const observer = new IntersectionObserver((entries) => {
  if (entries.some((entry) => entry.isIntersecting)) addBatch();
});
observer.observe(more);
