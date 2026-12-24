import { useQuery } from "@tanstack/react-query";
import { api } from "@/api/client";

/**
 * What came after qBittorrent 5.0 (WebAPI 2.11.2), with the WebAPI version that brought it
 * (WebAPI_Changelog.md, and the controllers at release-5.0.0, 5.1.0, 5.2.0 and 5.3.0).
 */
const since = {
  /** 5.1 */
  webSeeds: [2, 11, 4],
  cookies: [2, 11, 4],
  trackerUrlsDecoded: [2, 11, 4],
  /** 5.2 */
  subcategoriesAlways: [2, 15, 0],
  trackersOfMany: [2, 11, 9],
  metadata: [2, 11, 9],
  shareAction: [2, 12, 0],
  comment: [2, 12, 1],
  clientData: [2, 13, 1],
  apiKey: [2, 14, 1],
  feedInterval: [2, 15, 1],
  pieceAvailability: [2, 15, 1],
  processInfo: [2, 15, 1],
  /** 5.3 */
  freeSpace: [2, 15, 2],
  shareMode: [2, 15, 3],
  downloadFile: [2, 16, 0],
  pauseSession: [2, 16, 2],
  categoryLimits: [2, 16, 2],
  anySignInFolders: [2, 16, 2],
} satisfies Record<string, [number, number, number]>;

export type Feature = keyof typeof since;

/** Whether a WebAPI version ("2.11.4") has a feature. */
export function supports(version: string, feature: Feature): boolean {
  const have = version.split(".").map(Number);
  for (const [i, need] of since[feature].entries()) {
    const part = have[i] ?? 0;
    if (part !== need) return part > need;
  }
  return true;
}

export const webapiQuery = {
  queryKey: ["webapiVersion"],
  queryFn: api.webapiVersion,
  staleTime: Number.POSITIVE_INFINITY,
} as const;

/** What this qBittorrent can do; everything until its version is known. */
export function useFeatures(): (feature: Feature) => boolean {
  const { data } = useQuery(webapiQuery);
  return (feature) => data === undefined || supports(data, feature);
}
