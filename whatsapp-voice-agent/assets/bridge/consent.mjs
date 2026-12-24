// When the agent may call a lead: only after we offered a call on WhatsApp in the last
// 24 hours and the lead's latest reply is a plain yes. Never cold calls.

// Whole words only; \b does not see accented letters as part of a word, so use Unicode lookarounds.
const words = (list) => new RegExp(`(?<!\\p{L})(${list})(?!\\p{L})`, "iu");
const OFFER = words("ligar|ligo|ligue|ligação|ligacao|chamada|minutinhos");
const YES = words("pode|sim|claro|bora|liga|ok|beleza|blz|manda|fechado|agora|vamos|quero");
const NO = words("não|nao|depois|amanhã|amanha|tarde|outra hora|ocupado|ocupada|noite|semana");
const DAY = 24 * 60 * 60 * 1000;

/** Orkesio messages (any order) -> true when the lead accepted our call offer. */
export function wantsCall(messages, now = Date.now()) {
  const sorted = [...messages].sort((a, b) => Date.parse(a.sent_at) - Date.parse(b.sent_at));
  const offerAt = sorted.findLastIndex((x) => x.direction === "out" && OFFER.test(x.text ?? ""));
  if (offerAt < 0 || now - Date.parse(sorted[offerAt].sent_at) > DAY) return false;
  const reply = sorted.slice(offerAt + 1).findLast((x) => x.direction === "in" && x.text);
  return !!reply && YES.test(reply.text) && !NO.test(reply.text);
}

/** 9h to 19h, Monday to Saturday, in the given time zone. */
export function callingHours(date = new Date(), timeZone = "America/Sao_Paulo") {
  const local = new Intl.DateTimeFormat("en-US", { timeZone, weekday: "short", hour: "numeric", hourCycle: "h23" });
  const parts = Object.fromEntries(local.formatToParts(date).map((p) => [p.type, p.value]));
  return parts.weekday !== "Sun" && Number(parts.hour) >= 9 && Number(parts.hour) < 19;
}
