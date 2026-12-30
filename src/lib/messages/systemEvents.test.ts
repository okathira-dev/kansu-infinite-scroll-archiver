import { describe, expect, it } from "vitest";
import { createNotificationSettings } from "@/lib/types";
import {
  isMonitoringStateMessage,
  isSaveSummaryEventDetail,
  MONITORING_STATE_MESSAGE_TYPE,
} from "./systemEvents";

const summary = {
  serviceId: "svc",
  serviceName: "本棚",
  processed: 5,
  created: 2,
  updated: 3,
  totalSaved: 24,
  notificationSettings: createNotificationSettings(),
};

describe("監視と保存の通知", () => {
  it.each([
    [createNotificationSettings(), true],
    [undefined, false],
    [{}, false],
    [
      { ...createNotificationSettings(), toast: { enabled: "yes", showIncrementCount: true } },
      false,
    ],
  ] as const)("両方の受信側で同じ通知設定を検証する（%j）", (notificationSettings, valid) => {
    expect(
      isMonitoringStateMessage({
        type: MONITORING_STATE_MESSAGE_TYPE,
        payload: { active: true, serviceId: summary.serviceId, notificationSettings },
      }),
    ).toBe(valid);
    expect(isSaveSummaryEventDetail({ ...summary, notificationSettings })).toBe(valid);
  });

  it.each([{ updated: undefined }, { created: -1 }, { totalSaved: Infinity }])(
    "保存件数の欠落・負数・非有限値を拒否する（%j）",
    (change) => {
      expect(isSaveSummaryEventDetail({ ...summary, ...change })).toBe(false);
    },
  );
});
