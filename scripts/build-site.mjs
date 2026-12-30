import assert from "node:assert/strict";
import { copyFile, mkdir, readFile, writeFile } from "node:fs/promises";
import MarkdownIt from "markdown-it";

const root = "https://okathira.github.io/kansu-infinite-scroll-archiver/";
const offline = process.argv.includes("--offline");
const output = offline ? "site-preview" : "site-dist";
const pages = new Map([
  ["", "Kansu（巻子）｜スクロールしたページを保存・検索"],
  ["guide/", "使い方"],
  ["tutorial/", "体験用の本棚"],
  ["chat/", "配信のコメント欄"],
  ["timeline/", "タイムライン"],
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
const assets = ["style.css", "mark.svg", "tutorial.js", "stream.js", ...covers];
await mkdir(`${output}/covers`, { recursive: true });
for (const file of assets) await copyFile(`site/${file}`, `${output}/${file}`);

for (const [path, title] of pages) {
  const content = path === "privacy/" ? privacy : await readFile(`site/${path}index.html`, "utf8");
  const html = template
    .replace("{{content}}", () => content)
    .replaceAll("{{root}}", path ? "../" : "./")
    .replace("{{url}}", root + path)
    .replace("{{title}}", path ? `${title}｜Kansu（巻子）` : title)
    .replace(`href="${path ? "../" : "./"}${path}" class="nav-link"`, '$& aria-current="page"');

  assert.equal(html.match(/<h1\b/g)?.length, 1, path);
  assert.doesNotMatch(
    html,
    /{{|chrome(?:webstore)?\.google\.com|chrome-extension:|\b[a-p]{32}\b|okathira-dev/i,
  );
  for (const [, link] of html.matchAll(/<[^>]+?\s(?:href|src)="([^"]+)"/g)) {
    const url = new URL(link, root + path);
    if (url.origin === "https://github.com") continue;
    assert.ok(url.href.startsWith(root), link);
    const resource = url.href.slice(root.length).split("#")[0];
    assert.ok(pages.has(resource) || assets.includes(resource), link);
  }
  await mkdir(`${output}/${path}`, { recursive: true });
  // file: ではディレクトリの既定ページも外部モジュールも読み込めない。
  const preview = offline
    ? html
        .replace(/href="([.\w/-]+\/)(#[^"]*)?"/g, 'href="$1index.html$2"')
        .replaceAll('<script type="module" src=', "<script defer src=")
    : html;
  await writeFile(`${output}/${path}index.html`, preview);
}
