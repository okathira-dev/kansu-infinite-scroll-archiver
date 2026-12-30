import type { Meta, StoryObj } from "@storybook/react-vite";
import type { ComponentProps } from "react";
import { useArgs } from "storybook/preview-api";
import { expect } from "storybook/test";
import { tutorials } from "@/lib/tutorial";
import { PopupAppView } from "./PopupAppView";

type PopupAppViewStoryArgs = ComponentProps<typeof PopupAppView>;

const meta = {
  component: PopupAppView,
  parameters: {
    layout: "centered",
    controls: {
      exclude: /^on[A-Z].*/,
    },
  },
  args: {
    status: "待機中",
    isSubmitting: false,
    onToggleMainUi: () => undefined,
    onTutorial: () => undefined,
    onOpenOptions: () => undefined,
    onBrowse: () => undefined,
    onOpenWindow: () => undefined,
  },
} satisfies Meta<typeof PopupAppView>;

export default meta;
type Story = StoryObj<typeof meta>;

/** Popup の表示を Controls で確認する。 */
export const Default: Story = {
  render: () => {
    const [args, updateArgs] = useArgs<PopupAppViewStoryArgs>();
    return (
      <PopupAppView
        onBrowse={() => updateArgs({ status: "保存データを表示" })}
        onOpenWindow={() => updateArgs({ status: "ウィンドウを表示" })}
        status={args.status}
        isSubmitting={args.isSubmitting}
        onToggleMainUi={() => {
          if (args.isSubmitting) {
            return;
          }
          updateArgs({ status: "タブにメインUIの切り替えを依頼しました" });
        }}
        onTutorial={(kind) =>
          updateArgs({ status: `体験用の${tutorials[kind].label}を開きました` })
        }
        onOpenOptions={() => {
          updateArgs({ status: "設定画面を開きました" });
        }}
      />
    );
  },
};

export const Submitting: Story = {
  play: async ({ canvas }) => {
    await expect(canvas.getByRole("button", { name: "メインUIを切り替える" })).toBeDisabled();
    await expect(canvas.getByRole("button", { name: "設定を開く" })).toBeEnabled();
  },
  args: {
    isSubmitting: true,
    status: "メインUIの切り替えを依頼しています…",
  },
};
