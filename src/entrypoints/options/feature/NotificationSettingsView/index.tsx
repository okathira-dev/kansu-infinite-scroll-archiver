import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import type { ServiceNotificationSettings } from "@/lib/types";

interface Props {
  value: ServiceNotificationSettings;
  onChange: (next: ServiceNotificationSettings) => void;
}

export function NotificationSettingsView({ value, onChange }: Props) {
  const { badge, toast } = value;
  return (
    <fieldset className="space-y-3">
      <legend className="text-sm font-medium">通知設定</legend>
      <div className="grid gap-3 sm:grid-cols-2">
        <div className="flex items-center gap-2">
          <Switch
            id="config-badge-monitoring"
            checked={badge.showMonitoringIndicator}
            onCheckedChange={(showMonitoringIndicator) =>
              onChange({ ...value, badge: { ...badge, showMonitoringIndicator } })
            }
          />
          <Label htmlFor="config-badge-monitoring">監視中はバッジに ON と表示する</Label>
        </div>
        <div className="flex items-center gap-2">
          <Switch
            id="config-badge-total"
            checked={badge.showTotalSavedCount}
            onCheckedChange={(showTotalSavedCount) =>
              onChange({ ...value, badge: { ...badge, showTotalSavedCount } })
            }
          />
          <Label htmlFor="config-badge-total">保存した合計件数をバッジに表示する</Label>
        </div>
        <div className="flex items-center gap-2">
          <Switch
            id="config-toast-enabled"
            checked={toast.enabled}
            onCheckedChange={(enabled) => onChange({ ...value, toast: { ...toast, enabled } })}
          />
          <Label htmlFor="config-toast-enabled">保存したときに通知を表示する</Label>
        </div>
        <div className="flex items-center gap-2">
          <Switch
            id="config-toast-increment"
            checked={toast.showIncrementCount}
            disabled={!toast.enabled}
            onCheckedChange={(showIncrementCount) =>
              onChange({ ...value, toast: { ...toast, showIncrementCount } })
            }
          />
          <Label htmlFor="config-toast-increment">通知に今回の内訳（新規・更新）を表示する</Label>
        </div>
      </div>
      <p className="text-xs text-muted-foreground">
        監視中の表示と合計件数を両方選ぶと、1 件以上保存した時点でバッジの表示が ON
        から合計件数に変わります。
      </p>
    </fieldset>
  );
}
