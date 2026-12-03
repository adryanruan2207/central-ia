const TIME_ZONE = "America/Sao_Paulo";

const CONTENT_SLOTS = Object.freeze({
  instagram: Object.freeze(["09:00", "14:00", "20:00"]),
  tiktok: Object.freeze(["10:00", "16:00", "21:00"]),
  youtube_shorts: Object.freeze(["11:00", "17:00", "19:00"])
});

const formatter = new Intl.DateTimeFormat("en-CA", {
  timeZone: TIME_ZONE,
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
  hour: "2-digit",
  minute: "2-digit",
  hourCycle: "h23"
});

function zonedParts(date) {
  const parts = Object.fromEntries(formatter.formatToParts(date).map(part => [part.type, part.value]));
  return {
    year: Number(parts.year),
    month: Number(parts.month),
    day: Number(parts.day),
    hour: Number(parts.hour),
    minute: Number(parts.minute)
  };
}

export function getBrazilianContentDateKey(date = new Date()) {
  const current = date instanceof Date ? date : new Date(date);
  if (!Number.isFinite(current.getTime())) throw new TypeError("Data de referência inválida.");
  return localDateKey(zonedParts(current));
}

function localDateKey(parts) {
  return [parts.year, String(parts.month).padStart(2, "0"), String(parts.day).padStart(2, "0")].join("-");
}

function localDateAfter(parts, days) {
  const date = new Date(Date.UTC(parts.year, parts.month - 1, parts.day + days));
  return { year: date.getUTCFullYear(), month: date.getUTCMonth() + 1, day: date.getUTCDate() };
}

function localTimeToUtc(dateParts, time) {
  const [hour, minute] = time.split(":").map(Number);
  const target = Date.UTC(dateParts.year, dateParts.month - 1, dateParts.day, hour, minute);
  let guess = target;
  // Resolve the São Paulo offset using Intl rather than assuming a fixed UTC offset.
  for (let attempt = 0; attempt < 4; attempt++) {
    const observed = zonedParts(new Date(guess));
    const observedAsUtc = Date.UTC(observed.year, observed.month - 1, observed.day, observed.hour, observed.minute);
    const adjustment = target - observedAsUtc;
    guess += adjustment;
    if (adjustment === 0) break;
  }
  return new Date(guess);
}

export function getNextContentSlot(platform, variationIndex, now = new Date()) {
  const slots = CONTENT_SLOTS[platform];
  if (!slots || !Number.isInteger(variationIndex) || variationIndex < 1 || variationIndex > 3) {
    throw new TypeError("Plataforma ou variação de conteúdo inválida.");
  }
  const current = now instanceof Date ? now : new Date(now);
  if (!Number.isFinite(current.getTime())) throw new TypeError("Data de referência inválida.");
  const localToday = zonedParts(current);
  let scheduled = localTimeToUtc(localToday, slots[variationIndex - 1]);
  if (scheduled.getTime() <= current.getTime()) {
    scheduled = localTimeToUtc(localDateAfter(localToday, 1), slots[variationIndex - 1]);
  }
  return scheduled.toISOString();
}

export function getBrazilianContentSlots() {
  return Object.fromEntries(Object.entries(CONTENT_SLOTS).map(([platform, slots]) => [platform, [...slots]]));
}
