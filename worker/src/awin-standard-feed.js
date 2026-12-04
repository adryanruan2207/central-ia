import { normalizeAwinFeedList, isTrustedAwinProductFeedUrl } from "./awin-csv.js";

function normalizeLocale(value) {
  return String(value || "").trim().replace("-", "_").toLowerCase();
}

export function selectAwinStandardFeed(feedRows, activeAdvertiserIds, locale = "pt_BR") {
  const active = new Set((activeAdvertiserIds || []).map(value => String(value)));
  const wantedLocale = normalizeLocale(locale);
  const eligible = (feedRows || []).filter(feed => {
    const feedLocale = normalizeLocale(feed.language);
    const format = String(feed.format || "").trim().toLowerCase();
    const status = String(feed.membershipStatus || "").trim().toLowerCase();
    return active.has(String(feed.advertiserId)) &&
      ["active", "joined"].includes(status) &&
      (feedLocale === wantedLocale || (wantedLocale === "pt_br" && ["portuguese", "português", "pt"].includes(feedLocale))) &&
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
