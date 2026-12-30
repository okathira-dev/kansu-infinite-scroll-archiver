import type { ServiceConfig } from "@/lib/types";
import { createNotificationSettings } from "@/lib/types";

export const tutorialUrl = "https://okathira.github.io/kansu-infinite-scroll-archiver/tutorial/";
export const tutorialId = "kansu-tutorial-books";

export const createTutorialConfig = (): ServiceConfig => ({
  id: tutorialId,
  name: "体験用の本棚",
  urlPatterns: [tutorialUrl],
  observeRootSelector: "#books",
  itemSelector: ".volume",
  uniqueKeyField: "番号",
  fieldRules: [
    { name: "番号", selector: ".number", type: "text" },
    { name: "書名", selector: ".title", type: "text" },
    { name: "分類", selector: ".genre", type: "text" },
    { name: "表紙", selector: "img.cover", type: "imageUrl" },
  ],
  enabled: true,
  notificationSettings: createNotificationSettings(),
  updatedAt: new Date().toISOString(),
});
