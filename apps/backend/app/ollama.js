import { cats } from "@byclothes/contract";

export async function recommendOllama(rows, { anchor, styles, prompt, occasion }, { ollamaUrl, ollamaModel }) {
  try {
    const response = await fetch(ollamaUrl.replace(/\/+$/, "") + "/api/chat", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      signal: AbortSignal.timeout(180000),
      body: JSON.stringify({
        model: ollamaModel || "byclothes-stylist",
        stream: false,
        format: "json",
        options: { temperature: 0, num_ctx: 4096, num_predict: 512 },
        messages: [{ role: "user", content: JSON.stringify({
          request: [occasion, prompt, styles.length ? "Предпочтения: " + styles.join(", ") : ""].filter(Boolean).join(". ") || "Подбери образ из моего гардероба",
          weather: null,
          required_item_ids: anchor ? [anchor.id] : [],
          excluded_item_ids: [],
          wardrobe: rows.map(({ id, name, category, color }) => ({
            id, description: [name, cats[category], color].filter(Boolean).join(", "),
          })),
        }) }],
      }),
    });
    if (!response.ok) throw new Error("Ollama HTTP " + response.status);
    const envelope = await response.json();
    const result = JSON.parse(envelope.message?.content);
    const valid = new Set(rows.map(r => r.id));
    if (!result || !["ok", "needs_clarification"].includes(result.status) ||
        typeof result.reason !== "string" || !result.reason.trim() ||
        !Array.isArray(result.missing) || !result.missing.every(x => typeof x === "string") ||
        !Array.isArray(result.item_ids) || result.item_ids.length > 12 ||
        new Set(result.item_ids).size !== result.item_ids.length ||
        !result.item_ids.every(id => valid.has(id))) throw new Error("Invalid model response");
    const reason = result.reason.slice(0, 1000);
    if (result.status === "needs_clarification") return {
      mode: "ollama", outfits: [], message: [reason, ...result.missing].join("\n").slice(0, 2000),
    };
    if (!result.item_ids.length || (anchor && !result.item_ids.includes(anchor.id))) throw new Error("Missing required item");
    return { mode: "ollama", outfits: [{
      title: occasion || "Образ от стилиста", style: styles[0] || "Мой стиль",
      item_ids: result.item_ids, reason,
    }] };
  } catch (cause) {
    throw Object.assign(new Error("Не удалось получить ответ от Ollama. Проверьте, что Ollama запущена и модель установлена.", { cause }), { status: 502 });
  }
}
