const MAX_CSV_BYTES = 8 * 1024 * 1024;
const ALLOWED_DELIMITERS = [",", ";", "\t", "|"];

function detectDelimiter(line) {
  let best = ",";
  let bestCount = -1;
  for (const delimiter of ALLOWED_DELIMITERS) {
    let quoted = false;
    let count = 0;
    for (let i = 0; i < line.length; i++) {
      if (line[i] === '"') {
        if (quoted && line[i + 1] === '"') i++;
        else quoted = !quoted;
      } else if (!quoted && line[i] === delimiter) count++;
    }
    if (count > bestCount) { best = delimiter; bestCount = count; }
  }
  return best;
}

function parseDelimitedRows(input, delimiter) {
  if (typeof input !== "string") throw new TypeError("CSV precisa ser texto.");
  if (new TextEncoder().encode(input).byteLength > MAX_CSV_BYTES) throw new Error("CSV excede o limite seguro de 8 MB.");
  const text = input.replace(/^\uFEFF/, "");
  const firstLine = text.split(/\r?\n/, 1)[0] || "";
  const separator = delimiter || detectDelimiter(firstLine);
  if (!ALLOWED_DELIMITERS.includes(separator)) throw new Error("Separador CSV não permitido.");
  const rows = [];
  let row = [], field = "", quoted = false;
  for (let i = 0; i < text.length; i++) {
    const char = text[i];
    if (quoted) {
      if (char === '"' && text[i + 1] === '"') { field += '"'; i++; }
      else if (char === '"') quoted = false;
      else field += char;
    } else if (char === '"' && field.length === 0) quoted = true;
    else if (char === separator) { row.push(field); field = ""; }
    else if (char === "\n" || char === "\r") {
      if (char === "\r" && text[i + 1] === "\n") i++;
      row.push(field); field = "";
      if (row.some(value => value.trim() !== "")) rows.push(row);
      row = [];
    } else field += char;
  }
  if (quoted) throw new Error("CSV inválido: campo entre aspas não foi fechado.");
  row.push(field);
  if (row.some(value => value.trim() !== "")) rows.push(row);
  return rows;
}

export function parseDelimitedText(input, delimiter) {
  const rows = parseDelimitedRows(input, delimiter);
  if (!rows.length) return [];
  const headers = rows.shift().map(value => value.trim().toLowerCase().replace(/^\uFEFF/, ""));
  if (!headers.some(Boolean) || new Set(headers).size !== headers.length) throw new Error("CSV inválido: cabeçalhos vazios ou duplicados.");
  return rows.map(values => Object.fromEntries(headers.map((header, index) => [header, (values[index] ?? "").trim()])));
}

export function normalizeAwinFeedList(input) {
  const matrix = parseDelimitedRows(input);
  if (!matrix.length) return [];
  const first = matrix[0].map(value => value.trim().toLowerCase().replace(/^\uFEFF/, ""));
  const hasHeader = first.some(value => ["advertiser id", "advertiser_id", "advertiserid"].includes(value));
  let rows;
  if (hasHeader) {
    const headers = first;
    if (!headers.some(Boolean) || new Set(headers).size !== headers.length) throw new Error("Lista de feeds Awin contém cabeçalhos inválidos.");
    rows = matrix.slice(1).map(values => Object.fromEntries(headers.map((header, index) => [header, (values[index] ?? "").trim()])));
  } else {
    // Layout posicional documentado pela Awin: ID, nome, região, status,
    // formato, feed ID, nome do feed, idioma, vertical, última importação,
    // última verificação, quantidade de produtos e URL.
    rows = matrix.map(values => ({
      "advertiser id": values[0] ?? "",
      "advertiser name": values[1] ?? "",
      "primary region": values[2] ?? "",
      "membership status": values[3] ?? "",
      "datafeed format": values[4] ?? "",
      "feed id": values[5] ?? "",
      "feed name": values[6] ?? "",
      language: values[7] ?? "",
      vertical: values[8] ?? "",
      "last imported": values[9] ?? "",
      "last checked": values[10] ?? "",
      "no of products": values[11] ?? "",
      url: values[12] ?? ""
    }));
  }
  return rows.map(row => ({
    advertiserId: row["advertiser id"] || row.advertiser_id || row.advertiserid || "",
    advertiserName: row["advertiser name"] || row.advertiser_name || "",
    membershipStatus: (row["membership status"] || row.membership_status || "").toLowerCase(),
    format: (row["datafeed format"] || row.datafeed_format || "").toLowerCase(),
    feedId: row["feed id"] || row.feed_id || "",
    language: row.language || "",
    lastImported: row["last imported"] || row.last_imported || "",
    productCount: Number(row["no of products"] || row["no. of products"] || row.product_count || 0),
    downloadUrl: row.url || row["download url"] || row.download_url || ""
  })).filter(row => /^\d+$/.test(row.advertiserId) && row.downloadUrl.startsWith("https://"));
}

export function normalizeAwinProductRows(input) {
  const rows = parseDelimitedText(input);
  const value = (row, ...keys) => {
    for (const key of keys) {
      const found = row[key];
      if (typeof found === "string" && found.trim()) return found.trim();
    }
    return "";
  };
  return rows.map(row => {
    const rawPrice = value(row, "search_price", "price", "display_price");
    const normalizedPrice = rawPrice.replace(/[^0-9,.-]/g, "");
    const parsedPrice = !normalizedPrice ? Number.NaN : normalizedPrice.includes(",") && normalizedPrice.includes(".")
      ? Number(normalizedPrice.lastIndexOf(",") > normalizedPrice.lastIndexOf(".") ? normalizedPrice.replace(/\./g, "").replace(",", ".") : normalizedPrice.replace(/,/g, ""))
      : Number(normalizedPrice.replace(",", "."));
    return {
      productId: value(row, "product_id", "aw_product_id", "pid", "merchant_product_id"),
      title: value(row, "product_name", "name", "title").slice(0, 160),
      description: value(row, "description", "product_short_description").slice(0, 5000),
      productUrl: value(row, "merchant_deep_link", "product_url", "product_link", "purl"),
      affiliateUrl: value(row, "aw_deep_link", "awin_deep_link", "affiliate_url"),
      imageUrl: value(row, "merchant_image_url", "image_url", "imgurl"),
      price: Number.isFinite(parsedPrice) ? parsedPrice : null,
      currency: value(row, "currency", "deal_currency").toUpperCase() || null,
      brand: value(row, "brand_name", "brand").slice(0, 100) || null,
      category: value(row, "merchant_category", "category", "merchant_product_category_path").slice(0, 240) || null,
      availability: value(row, "in_stock", "instock", "number_available").slice(0, 40) || null,
      gtin: value(row, "ean", "gtin", "upc", "isbn", "mpn").slice(0, 32) || null
    };
  }).filter(product => {
    if (!/^\d+$/.test(product.productId) || !product.title || !/^https:\/\//i.test(product.productUrl)) return false;
    try {
      const affiliate = new URL(product.affiliateUrl);
      return affiliate.protocol === "https:" && ["awin1.com", "www.awin1.com", "awin.com", "www.awin.com"].includes(affiliate.hostname.toLowerCase());
    } catch { return false; }
  });
}

export function buildAwinFeedListUrl(publisherId, dataFeedKey) {
  const publisher = String(publisherId || "");
  const key = String(dataFeedKey || "");
  if (!/^\d+$/.test(publisher) || !/^[A-Za-z0-9_-]{8,256}$/.test(key)) {
    throw new Error("Publisher ID ou Data Feed key inválido.");
  }
  return "https://ui.awin.com/productdata-darwin-download/publisher/" +
    encodeURIComponent(publisher) + "/" + encodeURIComponent(key) + "/1/feedList";
}

export function isTrustedAwinProductFeedUrl(value) {
  try {
    const url = new URL(String(value || ""));
    return url.protocol === "https:" &&
      url.hostname === "productdata.awin.com" &&
      url.pathname.startsWith("/datafeed/download/apikey/") &&
      url.username === "" && url.password === "";
  } catch {
    return false;
  }
}
