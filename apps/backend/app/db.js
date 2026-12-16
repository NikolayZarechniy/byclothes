import { PrismaClient } from "@prisma/client";
import { PrismaPg } from "@prisma/adapter-pg";

export function database(connectionString, schema = "public") {
  if (!connectionString) throw new Error("Укажите DATABASE_URL в .env");
  return new PrismaClient({
    adapter: new PrismaPg({ connectionString }, { schema }),
  });
}
export const withItems = {
  entries: { orderBy: { position: "asc" }, select: { itemId: true } },
};
export const entriesFor = (ids) => ({
  create: ids.map((itemId, position) => ({ itemId, position })),
});
