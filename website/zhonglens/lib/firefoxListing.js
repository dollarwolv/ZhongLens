import { unstable_cache } from "next/cache";

// Mozilla reserves the URL before publishing. Check anonymously on the server
// so visitors don't contact Mozilla until they click the install link.
export const isFirefoxPublished = unstable_cache(
  async () => {
    try {
      const response = await fetch(
        "https://addons.mozilla.org/api/v5/addons/addon/zhonglens/",
        { signal: AbortSignal.timeout(2500) },
      );
      if (!response.ok) return false;
      const listing = await response.json();
      return listing.slug === "zhonglens" && listing.status === "public";
    } catch {
      // A store outage should never prevent the homepage from loading.
      return false;
    }
  },
  ["zhonglens-firefox-listing"],
  { revalidate: 900 },
);
