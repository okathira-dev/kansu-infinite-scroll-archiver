import { readFile } from "node:fs/promises";
import { chromium } from "playwright";

const svg = await readFile("site/mark.svg", "base64");
const browser = await chromium.launch();
try {
  // 128 px の中央に 96 px の巻物を配置し、四辺を 16 px ずつ透過させる。
  const page = await browser.newPage({ viewport: { width: 128, height: 128 } });
  await page.setContent(`
    <style>body { margin: 16px; }</style>
    <img src="data:image/svg+xml;base64,${svg}" width="96" height="96" alt="">
  `);
  await page.locator("img").evaluate((image) => image.decode());
  await page.screenshot({ path: "store/shopicon.png", omitBackground: true });
} finally {
  await browser.close();
}
