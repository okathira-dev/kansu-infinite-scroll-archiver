import { useState } from "react";
import type { ResponseMessage } from "@/lib/messages";
import { tutorialUrl } from "@/lib/tutorial";
import { PopupAppView } from "./PopupAppView";

const TOGGLE_MAIN_UI_MESSAGE = {
  type: "kansu/toggleMainUi",
} as const;

/** Popup の統合（ブラウザ API・状態）。 */
export function PopupApp() {
  const [status, setStatus] = useState<string>("待機中");
  const [isSubmitting, setIsSubmitting] = useState(false);

  const resolveCandidateTabIds = async (): Promise<number[]> => {
    const [activeTab] = await browser.tabs.query({ active: true, currentWindow: true });
    const tabs = await browser.tabs.query({ currentWindow: true });
    const ids = new Set<number>();
    if (typeof activeTab?.id === "number") {
      ids.add(activeTab.id);
    }
    for (const tab of tabs) {
      if (typeof tab.id === "number") {
        ids.add(tab.id);
      }
    }
    return [...ids];
  };

  const handleToggleMainUi = async () => {
    setIsSubmitting(true);
    setStatus("メインUIの切替を送信中...");
    try {
      const targetTabIds = await resolveCandidateTabIds();
      if (targetTabIds.length === 0) {
        setStatus("現在のタブを取得できませんでした");
        return;
      }

      let sent = false;
      for (const targetTabId of targetTabIds) {
        try {
          await browser.tabs.sendMessage(targetTabId, TOGGLE_MAIN_UI_MESSAGE);
          sent = true;
          break;
        } catch {
          // コンテントスクリプト未注入タブでは送信エラーになるため、次候補へフォールバックする。
        }
      }

      if (!sent) {
        setStatus("メインUI切替の送信先タブが見つかりませんでした");
        return;
      }

      setStatus("メインUIの表示切替を送信しました");
    } catch (error) {
      setStatus(
        error instanceof Error
          ? `送信に失敗しました: ${error.message}`
          : "送信に失敗しました: unknown error",
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleTutorial = async () => {
    setIsSubmitting(true);
    try {
      const reply: ResponseMessage = await browser.runtime.sendMessage({
        type: "configs/prepareTutorial",
      });
      if (!reply.ok) {
        setStatus(reply.error.message);
        return;
      }
      await browser.tabs.create({ url: tutorialUrl });
      setStatus("体験用の本棚を開きました");
    } catch {
      setStatus("体験用の本棚を開けませんでした。設定を確認してください。");
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleOpenOptions = async () => {
    try {
      await browser.runtime.openOptionsPage();
      setStatus("Optionsページを開きました");
    } catch (error) {
      setStatus(
        error instanceof Error
          ? `Optionsページを開けませんでした: ${error.message}`
          : "Optionsページを開けませんでした: unknown error",
      );
    }
  };

  return (
    <PopupAppView
      status={status}
      isSubmitting={isSubmitting}
      onToggleMainUi={() => {
        void handleToggleMainUi();
      }}
      onTutorial={() => {
        void handleTutorial();
      }}
      onOpenOptions={() => {
        void handleOpenOptions();
      }}
    />
  );
}
