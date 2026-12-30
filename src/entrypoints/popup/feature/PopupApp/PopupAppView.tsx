import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";

export interface PopupAppViewProps {
  status: string;
  isSubmitting: boolean;
  onToggleMainUi: () => void;
  onTutorial: () => void;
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
          <Button
            type="button"
            variant="outline"
            className="w-full"
            disabled={isSubmitting}
            onClick={onTutorial}
          >
            チュートリアルを試す
          </Button>
          <p className="text-xs text-muted-foreground">
            公式サイトの本棚を開きます。初回は体験用の設定を追加します。
          </p>
          <p id="popup-status" className="text-xs text-muted-foreground" aria-live="polite">
            {status}
          </p>
        </CardContent>
      </Card>
    </main>
  );
}
