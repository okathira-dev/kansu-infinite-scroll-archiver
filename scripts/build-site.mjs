import assert from "node:assert/strict";
import { copyFile, mkdir, readFile, writeFile } from "node:fs/promises";
import { JSDOM } from "jsdom";
import MarkdownIt from "markdown-it";

const root = "https://okathira.github.io/kansu-infinite-scroll-archiver/";
const storeUrl =
  "https://chromewebstore.google.com/detail/kansu-infinite-scroll-arc/ijpabdofmbhcfkbkglfghnfejopoaggl";
const output = "site-dist";
const pages = new Map([
  ["", "Kansu（巻子）｜スクロールしたページを保存・検索"],
  ["guide/", "使い方"],
  ["tutorial/", "体験用の本棚"],
  ["support/", "サポート"],
  ["privacy/", "プライバシーポリシー"],
]);
const template = await readFile("site/layout.html", "utf8");
const privacy = new MarkdownIt({ html: false }).render(
  await readFile("store/privacy-policy.md", "utf8"),
);
const covers = Array.from(
  { length: 24 },
  (_, i) => `covers/${String(i + 1).padStart(2, "0")}.webp`,
);
const assets = ["style.css", "mark.svg", "tutorial.js", ...covers];
await mkdir(`${output}/covers`, { recursive: true });
for (const file of assets) await copyFile(`site/${file}`, `${output}/${file}`);

for (const [path, title] of pages) {
  const content = path === "privacy/" ? privacy : await readFile(`site/${path}index.html`, "utf8");
  const html = template
    .replace("{{content}}", () => content)
    .replaceAll("{{root}}", path ? "../" : "./")
    .replaceAll("{{store}}", storeUrl)
    .replace("{{url}}", root + path)
    .replace("{{title}}", path ? `${title}｜Kansu（巻子）` : title)
    .replace(`href="${path ? "../" : "./"}${path}" class="nav-link"`, '$& aria-current="page"');

  const page = new JSDOM(html);
  const { document } = page.window;
  assert.equal(document.querySelectorAll("h1").length, 1, path);
  const storeLinks = document.querySelectorAll(`a[href="${storeUrl}"]`);
  if (path === "" || path === "guide/") {
    assert.ok(storeLinks.length > 0, `${path || "/"} にストアへのリンクがありません`);
  }
  // 検査用の DOM から正規のストアリンクの URL だけを除き、元の HTML を出力する。
  for (const link of storeLinks) link.removeAttribute("href");
  assert.doesNotMatch(
    page.serialize(),
    /{{|chrome(?:webstore)?\.google\.com|chrome-extension:|\b[a-p]{32}\b|okathira-dev/i,
  );
  for (const name of ["href", "src"]) {
    for (const element of document.querySelectorAll(`[${name}]`)) {
      const link = element.getAttribute(name);
      const url = new URL(link, root + path);
      if (url.origin === "https://github.com") continue;
      assert.ok(url.href.startsWith(root), link);
      const resource = url.href.slice(root.length).split("#")[0];
      assert.ok(pages.has(resource) || assets.includes(resource), link);
    }
  }
  await mkdir(`${output}/${path}`, { recursive: true });
  await writeFile(`${output}/${path}index.html`, html);
}
