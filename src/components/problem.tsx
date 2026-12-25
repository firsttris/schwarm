import { TriangleAlertIcon } from "lucide-react";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { reloadIfUpdated } from "@/lib/update";
import { m } from "@/paraglide/messages.js";

type Kind = Awaited<ReturnType<typeof reloadIfUpdated>>;

const texts = {
  updated: () => [m.updated_title(), m.updated_text()] as const,
  stuck: () => [m.load_failed_title(), m.load_stuck_text()] as const,
  failed: () => [m.load_failed_title(), m.load_failed_text()] as const,
  broken: () => [m.broken_title(), m.broken_text()] as const,
};

const reload = () => window.location.reload();

/** A message for a dialog that could not be shown; what is typed elsewhere stays. */
export async function reportProblem(error: unknown, kind: Promise<Kind>) {
  const what = await kind;
  if (what === "reloading") return;
  const [title, description] = texts[what]();
  if (what === "broken") console.error(error);
  toast.error(title, {
    id: "problem",
    description,
    ...(what === "failed"
      ? {}
      : { duration: Number.POSITIVE_INFINITY, action: { label: m.stopped_reload(), onClick: reload } }),
  });
}

/** In place of a page or a part of it that could not be loaded or shown. */
export function Problem({ error, onRetry }: { error: unknown; onRetry: () => void }) {
  const [kind, setKind] = useState<Kind>();
  useEffect(() => {
    let current = true;
    void reloadIfUpdated(error).then((k) => current && setKind(k));
    return () => {
      current = false;
    };
  }, [error]);
  if (!kind || kind === "reloading") return null;
  const [title, text] = texts[kind]();
  return (
    <div role="alert" className="flex flex-col items-center gap-4 px-4 py-16 text-center" data-testid="problem">
      <TriangleAlertIcon className="size-6 text-muted-foreground" aria-hidden />
      <div className="flex max-w-sm flex-col gap-1">
        <h2 className="font-semibold">{title}</h2>
        <p className="text-muted-foreground text-sm">{text}</p>
      </div>
      <div className="flex flex-wrap justify-center gap-2">
        {kind !== "updated" && kind !== "stuck" && (
          <Button variant="outline" className="h-11 md:h-9" onClick={onRetry}>
            {m.problem_retry()}
          </Button>
        )}
        <Button className="h-11 md:h-9" onClick={reload}>
          {m.stopped_reload()}
        </Button>
      </div>
    </div>
  );
}
