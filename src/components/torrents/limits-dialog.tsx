import { type FormEvent, useEffect, useId, useState } from "react";
import { api } from "@/api/client";
import { useRunAction } from "@/api/queries";
import type { ShareLimitAction, ShareLimitsMode, Torrent } from "@/api/schemas";
import { ShareLimitsFields } from "@/components/share-limits-fields";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Separator } from "@/components/ui/separator";
import { formatMbps, parseMbps } from "@/lib/limits";
import { common, type ShareForm, shareFormFrom, shareFormValid, shareLimitsFrom } from "@/lib/share-limits";
import { m } from "@/paraglide/messages.js";

/** A speed limit of the form: `before` is undefined when the torrents have different ones. */
interface SpeedField {
  text: string;
  before: string | undefined;
}

const speedField = (bytes: number | undefined): SpeedField => {
  const before = bytes === undefined ? undefined : formatMbps(bytes);
  return { text: before ?? "", before };
};

/** Changed by the user; an untouched field of torrents with different limits is not. */
const changed = (f: SpeedField) => (f.before === undefined ? f.text.trim() !== "" : f.text !== f.before);

function LimitField({
  label,
  value,
  onChange,
}: {
  label: string;
  value: SpeedField;
  onChange: (v: SpeedField) => void;
}) {
  const id = useId();
  return (
    <div className="flex flex-col gap-2">
      <Label htmlFor={id}>{label}</Label>
      <div className="relative">
        <Input
          id={id}
          inputMode="decimal"
          value={value.text}
          onChange={(e) => onChange({ ...value, text: e.target.value })}
          placeholder={value.before === undefined ? m.limits_mixed() : m.limit_unlimited()}
          className="pr-14"
        />
        <span className="pointer-events-none absolute top-1/2 right-3 -translate-y-1/2 text-muted-foreground text-sm">
          MB/s
        </span>
      </div>
    </div>
  );
}

const shareLimitsOf = (t: Torrent) => ({
  ratioLimit: t.ratio_limit,
  seedingTimeLimit: t.seeding_time_limit,
  inactiveSeedingTimeLimit: t.inactive_seeding_time_limit,
  shareLimitAction: t.share_limit_action as ShareLimitAction,
  shareLimitsMode: t.share_limits_mode as ShareLimitsMode,
});

/**
 * "Limits …" for one or more torrents: speed limits (torrents/setDownloadLimit,
 * setUploadLimit) and when to stop sharing (torrents/setShareLimits, as shareratio.html of
 * the stock WebUI: global, none or custom ratio / seeding time / inactive time). Only what was
 * changed is sent, so torrents with different limits keep the rest.
 */
export function LimitsDialog({ torrents, open, onClose }: { torrents: Torrent[]; open: boolean; onClose: () => void }) {
  const run = useRunAction();
  const first = torrents[0];
  const [dl, setDl] = useState<SpeedField>(speedField(0));
  const [up, setUp] = useState<SpeedField>(speedField(0));
  const [share, setShare] = useState<ShareForm>();
  const [mixed, setMixed] = useState(false);
  const [shareTouched, setShareTouched] = useState(false);

  // biome-ignore lint/correctness/useExhaustiveDependencies: fill the form when it opens
  useEffect(() => {
    if (!open || !first) return;
    setDl(speedField(common(torrents, (t) => t.dl_limit)));
    setUp(speedField(common(torrents, (t) => t.up_limit)));
    setShare(shareFormFrom(shareLimitsOf(first)));
    setMixed(common(torrents, shareLimitsOf) === undefined);
    setShareTouched(false);
  }, [open]);

  if (!share) return null;
  const hashes = torrents.map((t) => t.hash);
  const invalid =
    (shareTouched && !shareFormValid(share)) || Number.isNaN(parseMbps(dl.text)) || Number.isNaN(parseMbps(up.text));

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    if (invalid) return;
    onClose();
    if (!changed(dl) && !changed(up) && !shareTouched) return;
    await run(
      () =>
        Promise.all([
          changed(dl) && api.setDownloadLimit(hashes, parseMbps(dl.text)),
          changed(up) && api.setUploadLimit(hashes, parseMbps(up.text)),
          shareTouched && api.setShareLimits(hashes, shareLimitsFrom(share)),
        ]),
      { success: m.toast_limits_saved() },
    );
  };

  return (
    <Dialog open={open} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-h-[calc(100svh-2rem)] overflow-y-auto sm:max-w-md">
        <form onSubmit={submit} className="flex flex-col gap-5">
          <DialogHeader>
            <DialogTitle>{m.limits_title()}</DialogTitle>
            <DialogDescription className="break-all">
              {torrents.length === 1 ? first?.name : m.n_torrents({ n: torrents.length })}
            </DialogDescription>
          </DialogHeader>

          <div className="grid grid-cols-2 gap-4">
            <LimitField label={m.limits_download()} value={dl} onChange={setDl} />
            <LimitField label={m.limits_upload()} value={up} onChange={setUp} />
          </div>
          <p className="-mt-2 text-muted-foreground text-sm">
            {dl.before === undefined || up.before === undefined ? m.limits_speed_mixed() : m.limits_speed_hint()}
          </p>

          <Separator />

          <fieldset className="flex flex-col gap-3">
            <legend className="mb-1 font-medium text-sm" title="Share ratio limit">
              {m.limits_share_title()}
            </legend>
            <p className="mb-1 text-muted-foreground text-sm">
              {mixed && !shareTouched ? m.limits_share_mixed() : m.limits_share_text()}
            </p>
            <ShareLimitsFields
              form={share}
              mode={mixed && !shareTouched ? undefined : share.mode}
              onChange={(next) => {
                setShare(next);
                setShareTouched(true);
              }}
            />
          </fieldset>

          <DialogFooter>
            <Button type="button" variant="outline" onClick={onClose}>
              {m.cancel()}
            </Button>
            <Button type="submit" disabled={invalid}>
              {m.save()}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
