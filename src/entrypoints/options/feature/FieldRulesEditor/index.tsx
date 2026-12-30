import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import type { FieldRule, FieldType } from "@/lib/types";

export interface EditableFieldRule extends FieldRule {
  uid: string;
}

const types = {
  text: { label: "テキスト", help: "選択した要素の文字を保存します。", example: ".title" },
  linkUrl: {
    label: "リンク URL",
    help: "リンクの href を絶対 URL に変換して保存します。",
    example: "a.detail",
  },
  imageUrl: {
    label: "画像 URL",
    help: "画像の src を絶対 URL に変換して保存します。画像そのものは保存しません。",
    example: "img.thumbnail",
  },
  regex: {
    label: "正規表現",
    help: "要素の文字列のうち、正規表現に最初に一致した部分を保存します。最初のキャプチャグループに一致する文字列があれば、その部分だけを保存します。",
    example: ".price",
  },
} satisfies Record<FieldType, { label: string; help: string; example: string }>;
const items = Object.entries(types).map(([value, { label }]) => ({ value, label }));

interface Props {
  rules: EditableFieldRule[];
  onChange: (rules: EditableFieldRule[]) => void;
  onAdd: () => void;
}

export function FieldRulesEditor({ rules, onChange, onAdd }: Props) {
  return (
    <section className="space-y-3" aria-label="抽出フィールド">
      <h3 className="text-sm font-semibold">抽出フィールド</h3>
      <p className="text-sm text-muted-foreground">
        一覧の各項目から何を保存するかを指定します。フィールド名は検索結果の列名になります。
      </p>
      {rules.map((rule, index) => {
        const id = `rule-${rule.uid}`;
        const update = (patch: Partial<FieldRule>) =>
          onChange(rules.map((r) => (r.uid === rule.uid ? { ...r, ...patch } : r)));
        return (
          <fieldset key={rule.uid} className="grid min-w-0 gap-3 rounded-lg border p-4">
            <legend className="px-1 text-sm font-medium">フィールド {index + 1}</legend>
            <div className="grid gap-3 sm:grid-cols-3">
              <div className="grid gap-2">
                <Label htmlFor={`${id}-name`}>フィールド名</Label>
                <Input
                  id={`${id}-name`}
                  placeholder="例：タイトル"
                  value={rule.name}
                  onChange={(event) => update({ name: event.target.value })}
                />
              </div>
              <div className="grid gap-2">
                <Label htmlFor={`${id}-selector`}>CSS セレクター</Label>
                <Input
                  id={`${id}-selector`}
                  placeholder={`例：${types[rule.type].example}`}
                  value={rule.selector}
                  onChange={(event) => update({ selector: event.target.value })}
                />
              </div>
              <div className="grid gap-2">
                <Label htmlFor={`${id}-type`}>抽出方法</Label>
                <Select
                  items={items}
                  value={rule.type}
                  onValueChange={(value) => {
                    if (!Object.hasOwn(types, value)) return;
                    update({
                      type: value as FieldType,
                      regex: value === "regex" ? (rule.regex ?? "") : undefined,
                    });
                  }}
                >
                  <SelectTrigger
                    id={`${id}-type`}
                    className="w-full"
                    aria-describedby={`${id}-help`}
                  >
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {items.map(({ value, label }) => (
                      <SelectItem key={value} value={value}>
                        {label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>
            <p id={`${id}-help`} className="text-sm text-muted-foreground" aria-live="polite">
              {types[rule.type].help}
            </p>
            {rule.type === "regex" && (
              <div className="grid gap-2">
                <Label htmlFor={`${id}-regex`}>正規表現パターン</Label>
                <Input
                  id={`${id}-regex`}
                  placeholder="例：([0-9]+)円"
                  value={rule.regex ?? ""}
                  onChange={(event) => update({ regex: event.target.value })}
                />
              </div>
            )}
            <Button
              className="justify-self-end"
              size="sm"
              type="button"
              variant="outline"
              onClick={() => onChange(rules.filter((r) => r.uid !== rule.uid))}
              disabled={rules.length <= 1}
            >
              このフィールドを削除
            </Button>
          </fieldset>
        );
      })}
      <Button type="button" variant="outline" onClick={onAdd}>
        フィールドを追加
      </Button>
    </section>
  );
}
