// Builds what the voice agent knows before a call: the WhatsApp history with this number.
import { orkesioHeaders } from "./config.mjs";

/** Orkesio messages (any order) -> "dd/mm hh:mm Lead|Eu: text", oldest first, last `budget` chars. */
export function formatHistory(messages, budget = 3000, timeZone = "America/Sao_Paulo") {
  const stamp = new Intl.DateTimeFormat("pt-BR", { timeZone, day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" });
  const lines = [...messages]
    .sort((a, b) => Date.parse(a.sent_at) - Date.parse(b.sent_at))
    .map((m) => {
      const text = (m.text || m.display_text || "").replace(/\s+/g, " ").trim();
      return text && `${stamp.format(new Date(m.sent_at)).replace(",", "")} ${m.direction === "out" ? "Eu" : "Lead"}: ${text}`;
    })
    .filter(Boolean);
  const kept = [];
  let size = 0;
  for (let i = lines.length - 1; i >= 0; i--) {
    size += lines[i].length + 1;
    if (size > budget) break;
    kept.unshift(lines[i]);
  }
  return kept.join("\n");
}

const GREETING = "Opa{name}! Aqui é o assistente de voz de {owner}, tudo bem?";

/** The Cartesia session body for one call. */
export function buildSession({ direction, name, history, owner, greeting }) {
  return {
    dynamic_variables: {
      lead_name: name || "não informado",
      lead_context: history ? `Conversa no WhatsApp até agora (mais antiga primeiro):\n${history}` : "Nenhuma conversa anterior no WhatsApp com este número.",
      call_direction: direction === "out" ? "você ligou para a pessoa" : "a pessoa ligou para você",
    },
    config_overrides: {
      initial_message: (greeting || GREETING).replaceAll("{name}", () => (name ? `, ${name}` : "")).replaceAll("{owner}", () => owner),
    },
  };
}

export function orkesio(env) {
  const get = async (path) => {
    const res = await fetch(env.ORKESIO_SERVER + path, { headers: orkesioHeaders(env) });
    if (!res.ok) throw new Error(`Orkesio ${path.split("?")[0]} ${res.status}`);
    return res.json();
  };
  return {
    history: async (phone) => (await get(`/messages?chat_id=${encodeURIComponent(phone)}&category=conversation&limit=60`)).messages ?? [],
    chatName: async (phone) => (await get(`/chats/${encodeURIComponent(phone)}`).catch(() => ({}))).name ?? "",
  };
}
