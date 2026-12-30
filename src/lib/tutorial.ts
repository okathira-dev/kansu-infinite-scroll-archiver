import type { ServiceConfig } from "@/lib/types";
import { createNotificationSettings } from "@/lib/types";

const root = "https://okathira.github.io/kansu-infinite-scroll-archiver/";
export const tutorials = {
  books: { label: "本棚", url: `${root}tutorial/` },
  chat: { label: "ライブチャット", url: `${root}chat/` },
  timeline: { label: "タイムライン", url: `${root}timeline/` },
} as const;
export type Tutorial = keyof typeof tutorials;
export const isTutorial = (value: unknown): value is Tutorial =>
  typeof value === "string" && Object.hasOwn(tutorials, value);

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
