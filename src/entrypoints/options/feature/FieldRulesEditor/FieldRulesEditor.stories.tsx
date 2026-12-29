import type { Meta, StoryObj } from "@storybook/react-vite";
import { useState } from "react";
import { type EditableFieldRule, FieldRulesEditor } from "./index";

const meta = {
  component: FieldRulesEditor,
  args: {
    rules: [
      { uid: "1", name: "タイトル", selector: ".title", type: "text" },
      { uid: "2", name: "詳細", selector: "a.detail", type: "linkUrl" },
      { uid: "3", name: "サムネイル", selector: "img.thumbnail", type: "imageUrl" },
      { uid: "4", name: "価格", selector: ".price", type: "regex", regex: "([0-9]+)円" },
    ],
    onChange: () => undefined,
    onAdd: () => undefined,
  },
  parameters: { controls: { disable: true } },
  render: function Editor({ rules: initial }) {
    const [rules, setRules] = useState<EditableFieldRule[]>(initial);
    return (
      <FieldRulesEditor
        rules={rules}
        onChange={setRules}
        onAdd={() =>
          setRules([...rules, { uid: crypto.randomUUID(), name: "", selector: "", type: "text" }])
        }
      />
    );
  },
} satisfies Meta<typeof FieldRulesEditor>;
export default meta;
export const AllTypes: StoryObj<typeof meta> = {};
