import { useState } from "react";
import { ArchiveBrowser } from "@/components/archive/ArchiveBrowser";
import { Button } from "@/components/ui/button";
import { Toaster } from "@/components/ui/Toaster";
import type { ResponseMessage } from "@/lib/messages";
import { type Tutorial, tutorials } from "@/lib/tutorial";
import { PopupAppView } from "./PopupAppView";

const TOGGLE_MAIN_UI_MESSAGE = {
  type: "kansu/toggleMainUi",
} as const;

/** Popup の統合（ブラウザ API・状態）。 */
export function PopupApp() {
  const [browsing, setBrowsing] = useState(false);
  const openArchive = async () => {
    try {
      await browser.windows.create({
        url: browser.runtime.getURL("/archive.html"),
        type: "popup",
        width: 960,
        height: 760,
      });
    } catch {
      setStatus("アーカイブのウィンドウを開けませんでした");
    }
  };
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

  const handleTutorial = async (kind: Tutorial) => {
    setIsSubmitting(true);
    try {
      const reply: ResponseMessage = await browser.runtime.sendMessage({
        type: "configs/prepareTutorial",
        payload: kind,
      });
      if (!reply.ok) {
        setStatus(reply.error.message);
        return;
      }
      await browser.tabs.create({ url: tutorials[kind].url });
      setStatus(`体験用の${tutorials[kind].label}を開きました`);
    } catch {
      setStatus("体験ページを開けませんでした。設定を確認してください。");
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

  if (browsing)
    return (
      <main
        className="w-[480px] max-h-[580px] overflow-auto p-3 bg-background"
        data-archive-scroll=""
      >
        <Toaster />
        <div className="flex items-center justify-between gap-2 mb-3">
          <h1 className="text-base font-semibold">保存データ</h1>
          <Button type="button" variant="outline" size="sm" onClick={() => setBrowsing(false)}>
            メニューに戻る
          </Button>
        </div>
        <ArchiveBrowser compact />
      </main>
    );
  return (
    <PopupAppView
      onBrowse={() => setBrowsing(true)}
      onOpenWindow={() => void openArchive()}
      status={status}
      isSubmitting={isSubmitting}
      onToggleMainUi={() => {
        void handleToggleMainUi();
      }}
      onTutorial={(kind) => {
        void handleTutorial(kind);
      }}
      onOpenOptions={() => {
        void handleOpenOptions();
      }}
    />
  );
}
