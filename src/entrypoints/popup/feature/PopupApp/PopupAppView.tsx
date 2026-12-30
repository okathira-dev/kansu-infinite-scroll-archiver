import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { isTutorial, type Tutorial, tutorials } from "@/lib/tutorial";

export interface PopupAppViewProps {
  status: string;
  isSubmitting: boolean;
  onToggleMainUi: () => void;
  onTutorial: (kind: Tutorial) => void;
  onOpenOptions: () => void;
  onBrowse: () => void;
  onOpenWindow: () => void;
}

/** Popup の表示を担う View モジュール。 */
export function PopupAppView({
  status,
  isSubmitting,
  onToggleMainUi,
  onTutorial,
  onOpenOptions,
  onBrowse,
  onOpenWindow,
}: PopupAppViewProps) {
  const [kind, setKind] = useState<Tutorial>("books");
  return (
    <main className="w-72 p-3 bg-background">
      <Card>
        <CardHeader className="space-y-1">
          <CardTitle className="text-base">Kansu</CardTitle>
          <CardDescription>保存データを検索する場所を選べます。</CardDescription>
        </CardHeader>
        <CardContent className="space-y-2">
          <Button
            id="toggle-main-ui"
            className="w-full"
            type="button"
            onClick={onToggleMainUi}
            disabled={isSubmitting}
          >
            メインUIを切り替える
          </Button>
          <Button type="button" className="w-full" variant="secondary" onClick={onBrowse}>
            ここで検索
          </Button>
          <Button type="button" className="w-full" variant="secondary" onClick={onOpenWindow}>
            別ウィンドウで検索
          </Button>
          <Button
            id="open-options"
            className="w-full"
            type="button"
            variant="outline"
            onClick={onOpenOptions}
          >
            設定を開く
          </Button>
          <label className="block text-xs font-medium">
            体験するページ
            <select
              className="mt-1 w-full rounded-md border bg-background p-2 text-sm"
              value={kind}
              disabled={isSubmitting}
              onChange={(event) => {
                const value = event.target.value;
                if (isTutorial(value)) setKind(value);
              }}
            >
              {Object.entries(tutorials).map(([id, example]) => (
                <option key={id} value={id}>
                  {example.label}
                </option>
              ))}
            </select>
          </label>
          <Button
            type="button"
            variant="outline"
            className="w-full"
            disabled={isSubmitting}
            onClick={() => onTutorial(kind)}
          >
            チュートリアルを試す
          </Button>
          <p className="text-xs text-muted-foreground">
            選んだページを開きます。初回は専用の設定を追加します。
          </p>
          <p id="popup-status" className="text-xs text-muted-foreground" aria-live="polite">
            {status}
          </p>
        </CardContent>
      </Card>
    </main>
  );
}
