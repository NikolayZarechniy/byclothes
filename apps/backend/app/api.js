import express from "express";
import multer from "multer";
import sharp from "sharp";
import { randomBytes } from "node:crypto";
import { mkdir, writeFile, rm } from "node:fs/promises";
import { resolve, join } from "node:path";
import { database, withItems, entriesFor } from "./db.js";
import { cats } from "@byclothes/contract";
import { check, field, preferences, outfit, recommend } from "./stylist.js";

const samples = [
  ["Белая футболка", "top", "белый"],
  ["Чёрный худи", "top", "чёрный"],
  ["Широкие джинсы", "bottom", "синий"],
  ["Прямые брюки", "bottom", "чёрный"],
  ["Белые кеды", "shoes", "белый"],
  ["Чёрные ботинки", "shoes", "чёрный"],
  ["Серый жакет", "outerwear", "серый"],
  ["Розовая кепка", "accessory", "розовый"],
];
const id = () => randomBytes(16).toString("hex");
const profile = ({ name, styles, onboarded }) => ({
  name,
  styles,
  onboarded,
});
const item = ({ id, name, category, color, photo }) => ({
  id,
  name,
  category,
  color,
  image_url: photo ? "/api/items/" + id + "/photo" : null,
});
const saved = ({ id, title, style, entries }) => ({
  id,
  title,
  style,
  item_ids: entries.map((e) => e.itemId),
});
function details({ name, category, color }) {
  check(
    typeof category === "string" && Object.hasOwn(cats, category),
    "Укажите категорию",
  );
  return { name: field(name, 80, true), category, color: field(color, 40) };
}
const upload = multer({
  limits: { fileSize: 10 * 1024 * 1024, files: 1, fields: 3 },
}).single("photo");
async function jpeg(file) {
  try {
    const image = sharp(file.buffer, { limitInputPixels: 25000000 });
    check(["jpeg", "png", "webp"].includes((await image.metadata()).format));
    return await image
      .rotate()
      .resize(900, 900, { fit: "inside", withoutEnlargement: true })
      .jpeg({ quality: 83 })
      .toBuffer();
  } catch {
    check(false, "Загрузите корректное фото JPG, PNG или WebP");
  }
}
export async function createApi(env = process.env) {
  const dir = resolve(env.DATA_DIR || "data"),
    photos = join(dir, "photos");
  await mkdir(photos, { recursive: true });
  const db = database(env.DATABASE_URL, env.DB_SCHEMA);
  await db.user.findFirst({ select: { id: true } });
  const api = express.Router();
  api.use(express.json(), async function session(req, res, next) {
    const sid = req.headers.cookie?.match(
      /(?:^|;\s*)byclothes_sid=([a-f0-9]{64})(?:;|$)/,
    )?.[1];
    let user = sid && (await db.user.findUnique({ where: { id: sid } }));
    if (!user) {
      user = await db.user.create({
        data: { id: randomBytes(32).toString("hex") },
      });
      res.cookie("byclothes_sid", user.id, {
        httpOnly: true,
        sameSite: "lax",
        secure: env.COOKIE_SECURE === "1",
        maxAge: 31536000000,
      });
    }
    res.set("Cache-Control", "private, no-store");
    req.owner = user.id;
    req.profile = profile(user);
    next();
  });
  const wardrobe = (owner) =>
    db.item.findMany({ where: { owner }, orderBy: { created: "desc" } });
  const key = (req) => ({ owner: req.owner, id: req.params.id });
  api.get("/profile", (req, res) => res.json(req.profile));
  api.put("/profile", async ({ owner, body = {} }, res) => {
    const { name, styles, onboarded = true } = body;
    check(typeof onboarded === "boolean");
    res.json(
      profile(
        await db.user.update({
          where: { id: owner },
          data: {
            name: field(name, 50),
            styles: preferences(styles),
            onboarded,
          },
        }),
      ),
    );
  });
  api.get("/items", async (req, res) =>
    res.json((await wardrobe(req.owner)).map(item)),
  );
  api.post("/items", upload, async (req, res) => {
    const data = details(req.body || {});
    const iid = id(),
      photo = iid + ".jpg",
      path = join(photos, photo);
    await writeFile(path, await jpeg(req.file));
    try {
      const row = await db.item.create({
        data: {
          ...data,
          id: iid,
          owner: req.owner,
          photo,
          created: new Date().toISOString(),
        },
      });
      res.status(201).json(item(row));
    } catch (err) {
      await rm(path, { force: true });
      throw err;
    }
  });
  api.get("/items/:id/photo", async (req, res) => {
    const row = await db.item.findUnique({ where: key(req) });
    check(row?.photo, "Фото отсутствует", 404);
    res.sendFile(row.photo, { root: photos });
  });
  api.patch("/items/:id", async (req, res) =>
    res.json(
      item(
        await db.item.update({
          where: key(req),
          data: details(req.body || {}),
        }),
      ),
    ),
  );
  api.delete("/items/:id", async (req, res) => {
    const where = key(req);
    const row = await db.$transaction(async (tx) => {
      await tx.$queryRaw`SELECT id FROM users WHERE id = ${req.owner} FOR UPDATE`;
      const removed = await tx.item.delete({ where });
      await tx.outfit.deleteMany({
        where: { owner: req.owner, entries: { none: {} } },
      });
      return removed;
    });
    if (row.photo) await rm(join(photos, row.photo), { force: true });
    res.json({ ok: true });
  });
  api.post("/demo", async ({ owner }, res) => {
    await db.$transaction(async (tx) => {
      await tx.$queryRaw`SELECT id FROM users WHERE id = ${owner} FOR UPDATE`;
      check(
        !(await tx.item.count({ where: { owner } })),
        "Демо доступно только для пустого гардероба",
        409,
      );
      await tx.item.createMany({
        data: samples.map(([name, category, color]) => ({
          id: id(),
          owner,
          name,
          category,
          color,
        })),
      });
    });
    res.json((await wardrobe(owner)).map(item));
  });
  api.get("/outfits", async ({ owner }, res) =>
    res.json(
      (
        await db.outfit.findMany({
          include: withItems,
          where: { owner },
          orderBy: { created: "desc" },
        })
      ).map(saved),
    ),
  );
  api.post("/outfits", async ({ owner, body }, res) => {
    const { title, style, item_ids } = outfit(body || {});
    const row = await db.$transaction(async (tx) => {
      await tx.$queryRaw`SELECT id FROM users WHERE id = ${owner} FOR UPDATE`;
      check(
        (await tx.item.count({ where: { owner, id: { in: item_ids } } })) ===
          item_ids.length,
        "Вещь не найдена",
        404,
      );
      return tx.outfit.create({
        include: withItems,
        data: {
          id: id(),
          title,
          style,
          owner,
          entries: entriesFor(item_ids),
          created: new Date().toISOString(),
        },
      });
    });
    res.status(201).json(saved(row));
  });
  api.delete("/outfits/:id", async (req, res) => {
    await db.outfit.deleteMany({ where: key(req) });
    res.json({ ok: true });
  });
  api.get("/status", (_, res) =>
    res.json({ mode: env.OLLAMA_URL ? "ollama" : env.ML_URL ? "ml" : "demo" }),
  );
  api.post("/recommend", async (req, res) =>
    res.json(
      await recommend(await wardrobe(req.owner), req.body || {}, {
        photos,
        mlUrl: env.ML_URL,
        ollamaUrl: env.OLLAMA_URL,
        ollamaModel: env.OLLAMA_MODEL,
        token: env.ML_TOKEN,
      }),
    ),
  );
  api.use((req, res) => res.status(404).json({ detail: "Адрес не найден" }));
  api.use((err, req, res, next) => {
    if (res.headersSent) return next(err);
    if (err.code === "P2025")
      return res.status(404).json({ detail: "Вещь не найдена" });
    if (err instanceof multer.MulterError)
      return res.status(413).json({ detail: "Выберите одно фото до 10 МБ" });
    if (err.status && err.status < 500)
      return res.status(err.status).json({ detail: err.message });
    if (err.status === 502)
      return res.status(502).json({ detail: err.message });
    console.error(err);
    res.status(500).json({ detail: "Ошибка сервера" });
  });
  return { api, db };
}
