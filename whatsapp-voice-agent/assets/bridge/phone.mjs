// WhatsApp may report a Brazilian mobile with or without the extra 9 after the area code.
// Compare numbers by one common form so the allow list works either way.
export const digits = (v) => String(v ?? "").replace(/\D/g, "");

export function phoneKey(v) {
  const d = digits(v);
  return /^55\d{2}9\d{8}$/.test(d) ? d.slice(0, 4) + d.slice(5) : d;
}

export const phoneSet = (list) => new Set(String(list ?? "").split(",").map(phoneKey).filter(Boolean));
