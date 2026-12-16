import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { recommendOllama } from "./ollama.js";

export function check(
  condition,
  message = "Проверьте заполненные поля",
  status = 422,
) {
  if (!condition) throw Object.assign(new Error(message), { status });
}
export function field(value = "", max, required = false) {
  check(
    typeof value === "string" &&
      value.length <= max &&
      (!required || value.trim()),
  );
  return value.trim();
}
export function preferences(styles = []) {
  check(Array.isArray(styles) && styles.length <= 10);
  return styles.map((s) => field(s, 60, true));
}
export function outfit({ title, style, item_ids }) {
  check(
    Array.isArray(item_ids) &&
      item_ids.length > 0 &&
      item_ids.length <= 12 &&
      item_ids.every((id) => typeof id === "string" && id),
  );
  return {
    title: field(title, 100, true),
    style: field(style, 60),
    item_ids: [...new Set(item_ids)],
  };
}
function combinations(rows, anchor, styles) {
  const dress =
    anchor?.category === "dress" ||
    (!anchor &&
      rows.some((r) => r.category === "dress") &&
      !rows.some((r) => r.category === "top"));
  const categories = [
    ...(dress ? ["dress"] : ["top", "bottom"]),
    "shoes",
    "outerwear",
    "accessory",
  ];
  let variants = [[]];
  for (const category of categories) {
    const choices =
      anchor?.category === category
        ? [anchor]
        : rows.filter((r) => r.category === category).slice(0, 5);
    if (choices.length)
      variants = variants
        .flatMap((ids) => choices.map((r) => [...ids, r.id]))
        .slice(0, 3);
  }
  return variants.map((item_ids, i) => {
    const style = styles[i % styles.length] || "Повседневный";
    return {
      title: style + " · вариант " + (i + 1),
      style,
      item_ids,
      reason: "Демонстрационная комбинация по категориям.",
    };
  });
}
export async function recommend(rows, body, { photos, mlUrl, token, ollamaUrl, ollamaModel }) {
  check(rows.length, "Сначала добавьте вещь в гардероб", 400);
  const anchor = rows.find((r) => r.id === body.anchor_id);
  check(body.anchor_id == null || anchor, "Вещь не найдена", 404);
  const styles = preferences(body.styles);
  const prompt = field(body.prompt, 500),
    occasion = field(body.occasion, 80);
  if (ollamaUrl)
    return recommendOllama(rows, { anchor, styles, prompt, occasion }, { ollamaUrl, ollamaModel });
  if (!mlUrl)
    return { mode: "demo", outfits: combinations(rows, anchor, styles) };
  const wardrobe = await Promise.all(
    rows.map(async ({ id, name, category, color, photo }) => ({
      id,
      name,
      category,
      color,
      image_base64: photo
        ? await readFile(join(photos, photo), "base64")
        : null,
      mime_type: photo ? "image/jpeg" : null,
    })),
  );
  try {
    const response = await fetch(mlUrl.replace(/\/+$/, "") + "/recommend", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        ...(token ? { Authorization: "Bearer " + token } : {}),
      },
      body: JSON.stringify({
        anchor_id: anchor?.id ?? null,
        styles,
        prompt,
        occasion,
        wardrobe,
      }),
      signal: AbortSignal.timeout(60000),
    });
    check(response.ok);
    const { outfits } = await response.json();
    check(Array.isArray(outfits));
    const valid = new Set(rows.map((r) => r.id));
    return {
      mode: "ml",
      outfits: outfits.slice(0, 5).map((raw) => {
        const o = outfit(raw);
        check(
          o.item_ids.length === raw.item_ids.length &&
            o.item_ids.every((id) => valid.has(id)) &&
            (!anchor || o.item_ids.includes(anchor.id)),
        );
        check(raw.reason === undefined || typeof raw.reason === "string");
        return { ...o, reason: raw.reason?.slice(0, 1000) ?? "" };
      }),
    };
  } catch {
    check(false, "ML-сервис недоступен или вернул некорректный ответ", 502);
  }
}
