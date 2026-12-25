import { useQuery } from "@tanstack/react-query";
import { ArrowDownIcon, ArrowUpIcon, ChevronDownIcon, GaugeIcon } from "lucide-react";
import { type FormEvent, useEffect, useId, useState } from "react";
import { api } from "@/api/client";
import { useMaindata, useRunAction } from "@/api/queries";
import type { SpeedPreferences } from "@/api/schemas";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuShortcut,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Separator } from "@/components/ui/separator";
import { Switch } from "@/components/ui/switch";
import { formatSpeed } from "@/lib/format";
import {
  formatLimitPair,
  formatMbps,
  formatSchedule,
  parseMbps,
  schedulerDays,
  schedulerDaysLabel,
} from "@/lib/limits";
import { cn } from "@/lib/utils";
import { m } from "@/paraglide/messages.js";

const speedKey = ["preferences", "speed"] as const;

export function useSpeedPreferences(enabled = true) {
  return useQuery({ queryKey: speedKey, queryFn: api.speedPreferences, enabled, staleTime: 10_000 });
}

/**
 * The speeds in the header open the speed menu (docs/mockup/Kontextmenue.dc.html): the
 * "Langsamer Modus" switch is qBittorrent's alternative speed limits
 * (transfer/toggleSpeedLimitsMode), the limits and the schedule are app/preferences.
 * On the phone the trigger is the line with the speeds below the title.
 */
export function SpeedMenu({ phone = false }: { phone?: boolean }) {
  const { data } = useMaindata();
  const run = useRunAction();
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState(false);
  const prefs = useSpeedPreferences(open || editing);
  const s = data?.serverState ?? {};
  const slow = s.use_alt_speed_limits ?? false;
  const p = prefs.data ?? {};

  return (
    <>
      <DropdownMenu open={open} onOpenChange={setOpen}>
        <DropdownMenuTrigger asChild>
          <Button
            variant={slow && !phone ? "outline" : "ghost"}
            size="sm"
            className={cn(
              "gap-3 tabular-nums",
              !slow && "text-muted-foreground",
              phone && "-ml-2.5 h-11 gap-2 px-2.5 font-normal text-[13px]",
            )}
            data-testid={phone ? "phone-speeds" : "global-speeds"}
            aria-label={m.speed_menu()}
          >
            {slow && (
              <span className="inline-flex items-center gap-1.5 text-foreground">
                <GaugeIcon aria-hidden />
                {m.slow_mode_short()}
              </span>
            )}
            <span className="inline-flex items-center gap-1">
              <ArrowDownIcon className="size-3.5" aria-label={m.download()} />
              {formatSpeed(s.dl_info_speed ?? 0)}
            </span>
            <span className="inline-flex items-center gap-1">
              <ArrowUpIcon className="size-3.5" aria-label={m.upload()} />
              {formatSpeed(s.up_info_speed ?? 0)}
            </span>
            <ChevronDownIcon className="text-muted-foreground" aria-hidden />
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align={phone ? "start" : "end"} className="w-[300px]">
          <DropdownMenuLabel className="text-muted-foreground text-xs">{m.speed()}</DropdownMenuLabel>
          <DropdownMenuSeparator />
          <DropdownMenuItem
            className="items-start gap-3 py-2"
            onSelect={(e) => {
              e.preventDefault();
              void run(() => api.toggleSpeedLimitsMode());
            }}
            title="Alternative speed limits"
          >
            <span className="flex flex-1 flex-col">
              <span className="font-medium">{m.slow_mode()}</span>
              <span className="text-[13px] text-muted-foreground">{m.slow_mode_hint()}</span>
            </span>
            <Switch checked={slow} aria-label={m.slow_mode()} className="pointer-events-none mt-0.5" tabIndex={-1} />
          </DropdownMenuItem>
          <DropdownMenuSeparator />
          <div className="flex h-8 items-center px-2 text-sm">
            {m.speed_normal()}
            <DropdownMenuShortcut className="tracking-normal">
              {formatLimitPair(p.dl_limit ?? 0, p.up_limit ?? 0)}
            </DropdownMenuShortcut>
          </div>
          <div className="flex h-8 items-center px-2 text-sm">
            {m.speed_slow()}
            <DropdownMenuShortcut className="tracking-normal">
              {formatLimitPair(p.alt_dl_limit ?? 0, p.alt_up_limit ?? 0)}
            </DropdownMenuShortcut>
          </div>
          <div className="flex h-8 items-center px-2 text-sm">
            {m.schedule()}
            <DropdownMenuShortcut className="tracking-normal">
              {p.scheduler_enabled ? formatSchedule(p) : m.off()}
            </DropdownMenuShortcut>
          </div>
          <DropdownMenuSeparator />
          <DropdownMenuItem onSelect={() => setEditing(true)}>{m.speed_edit()}</DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
      <SpeedLimitsDialog open={editing} prefs={prefs.data} onClose={() => setEditing(false)} />
    </>
  );
}

function MbpsInput({
  label,
  value,
  onChange,
  disabled,
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
  disabled: boolean;
}) {
  const id = useId();
  return (
    <div className="flex flex-col gap-2">
      <Label htmlFor={id}>{label}</Label>
      <div className="relative">
        <Input
          id={id}
          inputMode="decimal"
          value={value}
          onChange={(e) => onChange(e.target.value)}
          placeholder={disabled ? undefined : m.limit_unlimited()}
          disabled={disabled}
          className="pr-14"
        />
        <span className="pointer-events-none absolute top-1/2 right-3 -translate-y-1/2 text-muted-foreground text-sm">
          MB/s
        </span>
      </div>
    </div>
  );
}

const toTime = (h = 0, min = 0) => `${String(h).padStart(2, "0")}:${String(min).padStart(2, "0")}`;
const fromTime = (v: string) => {
  const [h = "0", min = "0"] = v.split(":");
  return { h: Number(h), min: Number(min) };
};

interface SpeedForm {
  dl: string;
  up: string;
  altDl: string;
  altUp: string;
  scheduled: boolean;
  from: string;
  to: string;
  days: string;
}

const speedForm = (p: SpeedPreferences): SpeedForm => ({
  dl: formatMbps(p.dl_limit ?? 0),
  up: formatMbps(p.up_limit ?? 0),
  altDl: formatMbps(p.alt_dl_limit ?? 0),
  altUp: formatMbps(p.alt_up_limit ?? 0),
  scheduled: p.scheduler_enabled ?? false,
  from: toTime(p.schedule_from_hour, p.schedule_from_min),
  to: toTime(p.schedule_to_hour, p.schedule_to_min),
  days: String(p.scheduler_days ?? 0),
});

/**
 * Only the fields that differ: the texts are rounded, so an untouched limit would change. The hour
 * and minute of a time count only together (setPreferencesAction in appcontroller.cpp).
 */
function speedChanges(before: SpeedForm, form: SpeedForm): SpeedPreferences {
  const differs = (key: keyof SpeedForm) => form[key] !== before[key];
  const from = fromTime(form.from);
  const to = fromTime(form.to);
  return {
    ...(differs("dl") && { dl_limit: parseMbps(form.dl) }),
    ...(differs("up") && { up_limit: parseMbps(form.up) }),
    ...(differs("altDl") && { alt_dl_limit: parseMbps(form.altDl) }),
    ...(differs("altUp") && { alt_up_limit: parseMbps(form.altUp) }),
    ...(differs("scheduled") && { scheduler_enabled: form.scheduled }),
    ...(differs("from") && form.from && { schedule_from_hour: from.h, schedule_from_min: from.min }),
    ...(differs("to") && form.to && { schedule_to_hour: to.h, schedule_to_min: to.min }),
    ...(differs("days") && { scheduler_days: Number(form.days) }),
  };
}

/** Normal and slow limits plus the schedule for the slow mode. */
function SpeedLimitsDialog({ open, prefs, onClose }: { open: boolean; prefs?: SpeedPreferences; onClose: () => void }) {
  const run = useRunAction();
  // Only what was touched; everything else shows what qBittorrent has, also when that arrives late
  const [edits, setEdits] = useState<Partial<SpeedForm>>({});
  useEffect(() => {
    if (open) setEdits({});
  }, [open]);
  const set = (patch: Partial<SpeedForm>) => setEdits((prev) => ({ ...prev, ...patch }));

  const before = speedForm(prefs ?? {});
  const form = { ...before, ...edits };
  const invalid =
    [form.dl, form.up, form.altDl, form.altUp].some((v) => Number.isNaN(parseMbps(v))) ||
    (form.scheduled && (!form.from || !form.to));

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    if (invalid || !prefs) return;
    onClose();
    const changes = speedChanges(before, form);
    if (!Object.keys(changes).length) return;
    await run(() => api.setPreferences(changes), {
      success: m.toast_limits_saved(),
      invalidate: [["preferences"]],
    });
  };

  return (
    <Dialog open={open} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="sm:max-w-md">
        <form onSubmit={submit} className="flex flex-col gap-5">
          <DialogHeader>
            <DialogTitle>{m.speed_edit_title()}</DialogTitle>
            <DialogDescription>{m.speed_edit_text()}</DialogDescription>
          </DialogHeader>
          <fieldset className="flex flex-col gap-3">
            <legend className="mb-3 font-medium text-sm">{m.speed_normal()}</legend>
            <div className="grid grid-cols-2 gap-4">
              <MbpsInput label={m.limits_download()} value={form.dl} onChange={(dl) => set({ dl })} disabled={!prefs} />
              <MbpsInput label={m.limits_upload()} value={form.up} onChange={(up) => set({ up })} disabled={!prefs} />
            </div>
          </fieldset>
          <fieldset className="flex flex-col gap-3">
            <legend className="mb-3 font-medium text-sm" title="Alternative speed limits">
              {m.slow_mode()}
            </legend>
            <div className="grid grid-cols-2 gap-4">
              <MbpsInput
                label={m.limits_download()}
                value={form.altDl}
                onChange={(altDl) => set({ altDl })}
                disabled={!prefs}
              />
              <MbpsInput
                label={m.limits_upload()}
                value={form.altUp}
                onChange={(altUp) => set({ altUp })}
                disabled={!prefs}
              />
            </div>
          </fieldset>
          <Separator />
          <div className="flex items-center justify-between gap-3">
            <Label htmlFor="schedule-switch" className="flex flex-col items-start gap-1">
              <span>{m.schedule_enable()}</span>
              <span className="font-normal text-muted-foreground text-sm">{m.schedule_hint()}</span>
            </Label>
            <Switch
              id="schedule-switch"
              checked={form.scheduled}
              onCheckedChange={(scheduled) => set({ scheduled })}
              disabled={!prefs}
            />
          </div>
          {form.scheduled && (
            <div className="grid grid-cols-3 gap-3">
              <div className="flex flex-col gap-2">
                <Label htmlFor="schedule-from">{m.schedule_from()}</Label>
                <Input
                  id="schedule-from"
                  type="time"
                  value={form.from}
                  onChange={(e) => set({ from: e.target.value })}
                />
              </div>
              <div className="flex flex-col gap-2">
                <Label htmlFor="schedule-to">{m.schedule_to()}</Label>
                <Input id="schedule-to" type="time" value={form.to} onChange={(e) => set({ to: e.target.value })} />
              </div>
              <div className="flex flex-col gap-2">
                <Label htmlFor="schedule-days">{m.schedule_days()}</Label>
                <Select value={form.days} onValueChange={(days) => set({ days })}>
                  <SelectTrigger id="schedule-days" className="w-full">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {schedulerDays.map((d) => (
                      <SelectItem key={d} value={String(d)}>
                        {schedulerDaysLabel(d)}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>
          )}
          <DialogFooter>
            <Button type="button" variant="outline" onClick={onClose}>
              {m.cancel()}
            </Button>
            <Button type="submit" disabled={invalid || !prefs}>
              {m.save()}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
