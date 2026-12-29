import type { Meta, StoryObj } from "@storybook/react-vite";
import { Badge } from "./index";

const meta = {
  component: Badge,
  parameters: {
    layout: "centered",
  },
  args: {
    children: "default",
  },
} satisfies Meta<typeof Badge>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};

export const Variants: Story = {
  render: () => (
    <div className="flex flex-wrap items-center gap-2">
      <Badge variant="default">default</Badge>
      <Badge variant="secondary">secondary</Badge>
      <Badge variant="destructive">destructive</Badge>
      <Badge variant="outline">outline</Badge>
      <Badge variant="ghost">ghost</Badge>
      <Badge asChild variant="link">
        {/* biome-ignore lint/a11y/useValidAnchor: Storybook 上のプレースホルダ。実装では遷移先の実 URL を入れる */}
        <a href="#">バッジの使用例</a>
      </Badge>
    </div>
  ),
};
