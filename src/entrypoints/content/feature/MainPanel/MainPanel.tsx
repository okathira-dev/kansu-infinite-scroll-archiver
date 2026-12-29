import { ArchiveBrowser } from "@/components/archive/ArchiveBrowser";
import type { ServiceConfig } from "@/lib/types";
import { FloatingPanel } from "../../ui/FloatingPanel";
import { matchesAnyUrlPattern } from "../../urlPatternMatcher";

const preferCurrentPage = (config: ServiceConfig) =>
  config.enabled && matchesAnyUrlPattern(config.urlPatterns, window.location.href);

export function MainPanel({ onRequestClose }: { onRequestClose: () => void }) {
  return (
    <FloatingPanel onClose={onRequestClose}>
      <ArchiveBrowser prefer={preferCurrentPage} />
    </FloatingPanel>
  );
}
