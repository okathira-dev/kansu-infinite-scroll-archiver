import { createNotificationSettings, type ServiceConfig } from "../src/lib/types/domain";

export const createFeedConfig = (id: string, name: string): ServiceConfig => ({
  id,
  name,
  urlPatterns: ["https://example.com/kansu-e2e/*"],
  observeRootSelector: "#feed",
  itemSelector: ".item",
  uniqueKeyField: "link",
  fieldRules: [
    { name: "link", selector: ".link", type: "linkUrl" },
    { name: "title", selector: ".title", type: "text" },
    { name: "thumbnail", selector: ".thumb", type: "imageUrl" },
    { name: "digits", selector: ".title", type: "regex", regex: "(\\d+)" },
  ],
  enabled: true,
  notificationSettings: createNotificationSettings(),
  updatedAt: new Date().toISOString(),
});
