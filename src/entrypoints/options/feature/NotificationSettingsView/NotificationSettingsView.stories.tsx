import type { Meta, StoryObj } from "@storybook/react-vite";
import { useState } from "react";
import { expect, waitFor } from "storybook/test";
import { resolveServiceNotificationSettings } from "@/lib/types";
import { NotificationSettingsView } from "./index";

const meta = {
  component: NotificationSettingsView,
  args: { value: resolveServiceNotificationSettings(undefined), onChange: () => undefined },
  render: function Settings({ value: initial }) {
    const [value, setValue] = useState(initial);
    return <NotificationSettingsView value={value} onChange={setValue} />;
  },
  parameters: { controls: { disable: true } },
} satisfies Meta<typeof NotificationSettingsView>;
export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {
  play: async ({ canvas, userEvent }) => {
    const toggle = canvas.getByRole("switch", { name: "保存時トーストを表示" });
    const detail = canvas.getByRole("switch", { name: /今回の内訳/ });
    await userEvent.click(toggle);
    await waitFor(() => expect(detail).toBeDisabled());
    await expect(canvas.getByRole("switch", { name: "保存合計件数をバッジ表示" })).toBeChecked();
    await userEvent.click(toggle);
    await waitFor(() => expect(detail).toBeEnabled());
    await expect(detail).toBeChecked();
  },
};
