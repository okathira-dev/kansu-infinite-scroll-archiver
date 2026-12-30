import { copyFile, readFile } from "node:fs/promises";
import { chromium } from "playwright";

const svg = await readFile("site/mark.svg", "base64");
const browser = await chromium.launch();
try {
  const page = await browser.newPage();
  for (const size of [16, 32, 48, 96, 128]) {
    // ショップと共用する 128 px 版には四辺に 16 px の透明な余白を取る。
    const margin = size === 128 ? 16 : 0;
    const width = size - margin * 2;
    await page.setViewportSize({ width: size, height: size });
    await page.setContent(`
      <style>body { margin: ${margin}px; }</style>
      <img src="data:image/svg+xml;base64,${svg}" width="${width}" height="${width}" alt="">
    `);
    await page.locator("img").evaluate((image) => image.decode());
    await page.screenshot({ path: `public/icon/${size}.png`, omitBackground: true });
  }
  await copyFile("public/icon/128.png", "store/shopicon.png");
} finally {
  await browser.close();
}
