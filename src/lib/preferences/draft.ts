import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useCallback, useMemo } from "react";
import { toast } from "sonner";
import { api, isAuthError } from "@/api/client";
import { authState, preferencesQuery } from "@/api/queries";
import { m } from "@/paraglide/messages.js";
import { createMemoryStore } from "../store";
import { type Changes, changeField, problemsOf, withoutSent, withPartners } from "./changes";

/**
 * Unsaved changes to app/preferences, kept while moving between the settings sections and
 * saved together. Only changed fields are sent, with the ones qBittorrent reads together with
 * them (changes.ts); it leaves the others alone.
 */
const draftStore = createMemoryStore<Changes>({});

export function usePreferencesDraft() {
  const queryClient = useQueryClient();
  const query = useQuery(preferencesQuery);
  const changes = draftStore.use();

  const value = useCallback(
    (key: string): unknown => (key in changes ? changes[key] : query.data?.[key]),
    [changes, query.data],
  );

  /** An older qBittorrent does not have every option; the password is never sent. */
  const known = useCallback(
    (key: string) => !query.data || key in query.data || key === "web_ui_password",
    [query.data],
  );

  const set = useCallback(
    (key: string, next: unknown) => draftStore.set((prev) => changeField(prev, query.data, key, next)),
    [query.data],
  );

  const problems = useMemo(() => problemsOf(changes), [changes]);

  const discard = useCallback(() => draftStore.set({}), []);

  const save = useCallback(async () => {
    const pending = draftStore.get();
    if (!Object.keys(pending).length || problemsOf(pending).size) return;
    try {
      await api.setPreferences(
        withPartners(pending, queryClient.getQueryData<Record<string, unknown>>(preferencesQuery.queryKey)),
      );
      draftStore.set((now) => withoutSent(now, pending));
      toast.success(m.toast_prefs_saved());
    } catch (error) {
      if (isAuthError(error)) authState.set(true);
      else toast.error(m.error_action(), { description: error instanceof Error ? error.message : String(error) });
    } finally {
      await queryClient.invalidateQueries({ queryKey: ["preferences"] });
    }
  }, [queryClient]);

  return { query, changes, problems, count: Object.keys(changes).length, value, known, set, discard, save };
}
