import { DatabaseSync } from "node:sqlite";
import { isDeepStrictEqual } from "node:util";
import { resolve } from "node:path";
import { database, entriesFor, withItems } from "../app/db.js";

function timestamp(row) {
  const value = row.created;
  const created = new Date(
    /^\d{4}-\d\d-\d\d /.test(value) ? value.replace(" ", "T") + "Z" : value,
  );
  if (!value || isNaN(created.getTime()))
    throw new Error("Дата создания отсутствует или некорректна");
  return { ...row, created };
}
function snapshot(path) {
  const sqlite = new DatabaseSync(path, { readOnly: true });
  try {
    sqlite.exec("BEGIN");
    const rows = (table) =>
      sqlite
        .prepare("SELECT * FROM " + table + " ORDER BY id")
        .all()
        .map((row) => ({ ...row }));
    const users = rows("users").map((r) => ({
      ...r,
      styles: JSON.parse(r.styles),
      onboarded: Boolean(r.onboarded),
    }));
    const items = rows("items").map(timestamp);
    const owners = new Map(items.map((item) => [item.id, item.owner]));
    const outfits = rows("outfits").map((row) => {
      const item_ids = JSON.parse(row.item_ids);
      if (
        !item_ids.length ||
        item_ids.some((id) => owners.get(id) !== row.owner)
      )
        throw new Error("В образе есть недоступная вещь");
      return { ...timestamp(row), item_ids };
    });
    return { users, items, outfits };
  } finally {
    sqlite.close();
  }
}
const source = snapshot(
  process.argv[2] ||
    resolve(process.env.DATA_DIR || "data", "wardrobe.sqlite3"),
);
const db = database(process.env.DATABASE_URL);
try {
  await db.$transaction(
    async (tx) => {
      await tx.$executeRawUnsafe(
        "LOCK TABLE users, items, outfits, outfit_items IN ACCESS EXCLUSIVE MODE",
      );
      if (await tx.user.count())
        throw new Error(
          "Импорт разрешён только в пустую базу. Данные не изменены.",
        );
      await tx.user.createMany({ data: source.users });
      await tx.item.createMany({ data: source.items });
      for (const { item_ids, ...row } of source.outfits) {
        await tx.outfit.create({
          data: { ...row, entries: entriesFor(item_ids) },
        });
      }
      const orderBy = { id: "asc" };
      const users = await tx.user.findMany({ orderBy });
      const items = await tx.item.findMany({ orderBy });
      const outfits = (
        await tx.outfit.findMany({ orderBy, include: withItems })
      ).map(({ entries, ...row }) => ({
        ...row,
        item_ids: entries.map((e) => e.itemId),
      }));
      if (!isDeepStrictEqual(source, { users, items, outfits }))
        throw new Error("Сверка не прошла, перенос отменён");
    },
    { timeout: 120000 },
  );
  console.log(
    "Перенесено и проверено",
    Object.fromEntries(Object.entries(source).map(([k, v]) => [k, v.length])),
  );
} finally {
  await db.$disconnect();
}
