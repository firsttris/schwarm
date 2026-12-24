import { useId } from "react";
import { type ShareLimitAction, shareLimitActions } from "@/api/schemas";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useFeatures } from "@/lib/features";
import type { ShareForm, ShareMode } from "@/lib/share-limits";
import { m } from "@/paraglide/messages.js";

export function shareActionLabel(action: ShareLimitAction): string {
  switch (action) {
    case "Stop":
      return m.share_action_stop();
    case "Remove":
      return m.share_action_remove();
    case "RemoveWithContent":
      return m.share_action_remove_files();
    case "EnableSuperSeeding":
      return m.share_action_super_seeding();
    default:
      return m.share_action_default();
  }
}

function OptionalNumber({
  label,
  value,
  onChange,
  unit,
}: {
  label: string;
  value: ShareForm["ratio"];
  onChange: (v: ShareForm["ratio"]) => void;
  unit: string;
}) {
  const id = useId();
  return (
    <div className="grid grid-cols-[1fr_140px] items-center gap-3">
      <div className="flex items-center gap-2">
        <Checkbox id={id} checked={value.on} onCheckedChange={(v) => onChange({ ...value, on: v === true })} />
        <Label htmlFor={id} className="font-normal">
          {label}
        </Label>
      </div>
      <div className="relative">
        <Input
          aria-label={label}
          inputMode="decimal"
          value={value.text}
          disabled={!value.on}
          onChange={(e) => onChange({ ...value, text: e.target.value })}
          className="bg-background pr-12"
        />
        <span className="pointer-events-none absolute top-1/2 right-3 -translate-y-1/2 text-muted-foreground text-sm">
          {unit}
        </span>
      </div>
    </div>
  );
}

/**
 * When to stop sharing, for torrents (torrents/setShareLimits) and categories. `mode` is
 * undefined while several torrents with different limits are selected and nothing was chosen.
 */
export function ShareLimitsFields({
  form,
  mode,
  onChange,
}: {
  form: ShareForm;
  mode: ShareMode | undefined;
  onChange: (form: ShareForm) => void;
}) {
  const id = useId();
  const has = useFeatures();
  return (
    <>
      <RadioGroup
        value={mode ?? ""}
        onValueChange={(v) => onChange({ ...form, mode: v as ShareMode })}
        className="gap-3"
      >
        {(
          [
            ["global", m.limits_share_global()],
            ["none", m.limits_share_none()],
            ["custom", m.limits_share_custom()],
          ] as const
        ).map(([value, label]) => (
          <div key={value} className="flex items-center gap-2.5">
            <RadioGroupItem id={`${id}-${value}`} value={value} />
            <Label htmlFor={`${id}-${value}`} className="font-normal">
              {label}
            </Label>
          </div>
        ))}
      </RadioGroup>
      {mode === "custom" && (
        <div className="mt-1 flex flex-col gap-3 rounded-lg border p-3">
          <OptionalNumber
            label={m.limits_ratio()}
            value={form.ratio}
            onChange={(ratio) => onChange({ ...form, ratio })}
            unit=""
          />
          <OptionalNumber
            label={m.limits_seeding_time()}
            value={form.time}
            onChange={(time) => onChange({ ...form, time })}
            unit="Min"
          />
          <OptionalNumber
            label={m.limits_inactive_time()}
            value={form.inactive}
            onChange={(inactive) => onChange({ ...form, inactive })}
            unit="Min"
          />
          {has("shareMode") && (
            <div className="flex items-center gap-2">
              <Checkbox
                id={`${id}-match`}
                checked={form.matchAll}
                onCheckedChange={(v) => onChange({ ...form, matchAll: v === true })}
              />
              <Label htmlFor={`${id}-match`} className="font-normal">
                {m.limits_match_all()}
              </Label>
            </div>
          )}
          {has("shareAction") && (
            <div className="flex flex-col gap-2">
              <Label htmlFor={`${id}-action`}>{m.limits_then()}</Label>
              <Select value={form.action} onValueChange={(v) => onChange({ ...form, action: v as ShareLimitAction })}>
                <SelectTrigger id={`${id}-action`} className="w-full bg-background">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {shareLimitActions.map((a) => (
                    <SelectItem key={a} value={a}>
                      {shareActionLabel(a)}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          )}
        </div>
      )}
    </>
  );
}
