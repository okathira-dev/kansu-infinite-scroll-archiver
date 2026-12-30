import type { ServiceConfig } from "@/lib/types";
import { createNotificationSettings } from "@/lib/types";

const root = "https://okathira.github.io/kansu-infinite-scroll-archiver/";
export const tutorials = {
  books: { label: "本棚", url: `${root}tutorial/` },
  chat: { label: "配信のコメント欄", url: `${root}chat/` },
  timeline: { label: "タイムライン", url: `${root}timeline/` },
} as const;
export type Tutorial = keyof typeof tutorials;
export const isTutorial = (value: unknown): value is Tutorial =>
  typeof value === "string" && Object.hasOwn(tutorials, value);

/** 体験ページの固定 URL だけで、他の広い URL パターンより専用設定を優先する。 */
export const findTutorialConfig = (url: string, configs: ServiceConfig[]) => {
  const kind = Object.keys(tutorials).find((key) => isTutorial(key) && tutorials[key].url === url);
  if (!kind) return undefined;
  return configs.find(
    (config) =>
      config.enabled &&
      config.id === `kansu-tutorial-${kind}` &&
      config.urlPatterns.length === 1 &&
      config.urlPatterns[0] === url,
  );
};

export const createTutorialConfig = (kind: Tutorial): ServiceConfig => ({
  id: `kansu-tutorial-${kind}`,
  name: `体験用の${tutorials[kind].label}`,
  urlPatterns: [tutorials[kind].url],
  observeRootSelector: kind === "books" ? "#books" : "#stream",
  itemSelector: kind === "books" ? ".volume" : ".entry",
  uniqueKeyField: "番号",
  fieldRules:
    kind === "books"
      ? [
          { name: "番号", selector: ".number", type: "text" },
          { name: "書名", selector: ".title", type: "text" },
          { name: "分類", selector: ".genre", type: "text" },
          { name: "表紙", selector: "img.cover", type: "imageUrl" },
        ]
      : [
          { name: "番号", selector: ".serial", type: "text" },
          { name: "投稿者", selector: ".author", type: "text" },
          { name: "本文", selector: ".message", type: "text" },
          { name: "時刻", selector: "time", type: "text" },
        ],
  enabled: true,
  notificationSettings: createNotificationSettings(),
  updatedAt: new Date().toISOString(),
});
