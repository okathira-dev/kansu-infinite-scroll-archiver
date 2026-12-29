import { createRoot } from "react-dom/client";
import { ArchiveBrowser } from "@/components/archive/ArchiveBrowser";
import { Toaster } from "@/components/ui/Toaster";
import "@/assets/tailwind.css";

const root = document.getElementById("root");
if (root)
  createRoot(root).render(
    <main className="h-dvh overflow-auto bg-background" data-archive-scroll="">
      <div className="mx-auto max-w-6xl space-y-4 p-4 sm:p-6">
        <h1 className="text-xl font-semibold">Kansu アーカイブ検索</h1>
        <ArchiveBrowser />
        <Toaster />
      </div>
    </main>,
  );
