// @vitest-environment jsdom
import "@testing-library/jest-dom/vitest";
import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { ExtractedRecord } from "@/lib/types";
import { RecordTable } from "./index";

afterEach(() => {
  cleanup();
});

const records: ExtractedRecord[] = [
  {
    serviceId: "service-1",
    uniqueKey: "r1",
    extractedAt: "2026-04-05T00:00:00.000Z",
    fieldValues: {
      title: { raw: "タイトル1", normalized: "たいとる1" },
      link: { raw: "https://example.com/1", normalized: "https://example.com/1" },
    },
  },
];

describe("RecordTable", () => {
  it("レコードがない場合は空状態を表示する", () => {
    render(
      <RecordTable
        records={[]}
        fieldNames={["title"]}
        sortBy="title"
        sortOrder="asc"
        onSortBy={vi.fn()}
      />,
    );
    expect(screen.getByText("検索結果がありません")).toBeInTheDocument();
  });

  it("ソート見出しクリックで callback を呼ぶ", async () => {
    const user = userEvent.setup();
    const onSortBy = vi.fn();

    render(
      <RecordTable
        records={records}
        fieldNames={["title", "link"]}
        sortBy="title"
        sortOrder="asc"
        onSortBy={onSortBy}
      />,
    );

    await user.click(screen.getByRole("button", { name: "title" }));
    expect(onSortBy).toHaveBeenCalledWith("title");
    expect(screen.getByText("タイトル1")).toBeInTheDocument();
  });
});

it("リンク列だけをリンクにし、危険なスキームや外部画像を自動で開かない", async () => {
  const user = userEvent.setup();
  const raw = "https://example.com/photo";
  const unsafe = "javascript:alert(1)";
  const values = { text: raw, photo: raw, bad: unsafe };
  render(
    <RecordTable
      records={[
        {
          serviceId: "service-1",
          uniqueKey: "urls",
          extractedAt: "2026-04-05T00:00:00.000Z",
          fieldValues: Object.fromEntries(
            Object.entries(values).map(([key, value]) => [key, { raw: value, normalized: value }]),
          ),
        },
      ]}
      fieldNames={["text", "photo", "bad"]}
      fieldRules={[
        { name: "text", selector: ".title", type: "text" },
        { name: "photo", selector: "img", type: "imageUrl" },
        { name: "bad", selector: "a", type: "linkUrl" },
      ]}
      sortBy="text"
      sortOrder="asc"
      onSortBy={vi.fn()}
    />,
  );
  expect(screen.getAllByRole("link")).toHaveLength(1);
  expect(screen.getByRole("link")).toHaveAttribute("rel", "noopener noreferrer");
  expect(screen.getByText(unsafe)).toBeInTheDocument();
  expect(screen.queryByRole("img")).not.toBeInTheDocument();
  await user.click(screen.getByText("列の並べ替え"));
  await user.click(screen.getByRole("button", { name: "photo を左へ" }));
  expect(screen.getAllByRole("columnheader")[0]).toHaveTextContent("photo");
  expect(screen.getAllByRole("columnheader")[1]).toHaveAttribute("aria-sort", "ascending");
});
