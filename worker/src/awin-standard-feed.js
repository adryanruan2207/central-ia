import { normalizeAwinFeedList, isTrustedAwinProductFeedUrl } from "./awin-csv.js";

function normalizeLocale(value) {
  const normalized = String(value || "").trim().replace("-", "_").toLowerCase();
  if (["portuguese", "português", "pt"].includes(normalized)) return "pt_br";
  return normalized;
}

export function selectAwinStandardFeed(feedRows, activeAdvertiserIds, locale = "pt_BR") {
  const active = new Set((activeAdvertiserIds || []).map(value => String(value)));
  const wantedLocale = normalizeLocale(locale);
  const eligible = (feedRows || []).filter(feed => {
    const feedLocale = normalizeLocale(feed.language);
    const format = String(feed.format || "").trim().toLowerCase();
    return active.has(String(feed.advertiserId)) &&
      feedLocale === wantedLocale &&
      ["awin", "csv", "standard", "awin csv"].includes(format) &&
      Number(feed.productCount) > 0 &&
      isTrustedAwinProductFeedUrl(feed.downloadUrl);
  });
  eligible.sort((a, b) => {
    const aDate = Date.parse(a.lastImported || "") || 0;
    const bDate = Date.parse(b.lastImported || "") || 0;
    return aDate - bDate || String(a.advertiserName).localeCompare(String(b.advertiserName));
  });
  return eligible[0] || null;
}

export function parseAwinFeedListCsv(input) {
  return normalizeAwinFeedList(input).filter(feed => isTrustedAwinProductFeedUrl(feed.downloadUrl));
}
