import { useVirtualizer } from "@tanstack/react-virtual";
import { type ReactNode, useLayoutEffect, useRef, useState } from "react";
import type { FileNode } from "@/lib/file-tree";
import { cn } from "@/lib/utils";
import { rangeWith } from "@/lib/virtual";

/** What scrolls the list: the details panel, the phone's full screen or the box of the picker. */
function scrollParent(element: HTMLElement | null): HTMLElement | null {
  for (let e = element?.parentElement; e; e = e.parentElement) {
    if (/auto|scroll/.test(getComputedStyle(e).overflowY)) return e;
  }
  return document.documentElement;
}

/**
 * The rows of a file tree. A torrent can have thousands of files, so only those in sight are
 * rendered; the row with the focus or an open menu stays, and screen readers get the full count.
 */
export function FileRows({
  nodes,
  label,
  className,
  children,
}: {
  nodes: FileNode[];
  label: string;
  className: string;
  children: (node: FileNode) => ReactNode;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const [pinned, setPinned] = useState<string | null>(null);
  /** Where the list starts inside what scrolls; it moves with the content above. */
  const [margin, setMargin] = useState(0);
  // With every render, because the content above can change with each
  useLayoutEffect(() => {
    const parent = scrollParent(ref.current);
    if (!parent || !ref.current) return;
    const top = ref.current.getBoundingClientRect().top - parent.getBoundingClientRect().top + parent.scrollTop;
    setMargin(Math.round(top));
  });
  const virtualizer = useVirtualizer({
    count: nodes.length,
    getScrollElement: () => scrollParent(ref.current),
    estimateSize: () => 44,
    getItemKey: (i) => nodes[i]?.path ?? i,
    overscan: 10,
    scrollMargin: margin,
    rangeExtractor: (range) => rangeWith(range, pinned ? nodes.findIndex((n) => n.path === pinned) : -1),
  });
  return (
    // biome-ignore lint/a11y/useSemanticElements: the rows are placed absolutely, a ul gains nothing
    <div ref={ref} role="list" aria-label={label} className="relative" style={{ height: virtualizer.getTotalSize() }}>
      {virtualizer.getVirtualItems().map((item) => {
        const node = nodes[item.index]!;
        return (
          // biome-ignore lint/a11y/useSemanticElements: see above
          <div
            key={node.path}
            ref={virtualizer.measureElement}
            data-index={item.index}
            role="listitem"
            aria-setsize={nodes.length}
            aria-posinset={item.index + 1}
            onFocus={() => setPinned(node.path)}
            className={cn(
              "absolute inset-x-0 top-0 grid grid-cols-[16px_minmax(0,1fr)_64px_96px] items-center gap-3 px-2",
              item.index < nodes.length - 1 && "border-b",
              className,
            )}
            style={{ transform: `translateY(${item.start - margin}px)` }}
          >
            {children(node)}
          </div>
        );
      })}
    </div>
  );
}
