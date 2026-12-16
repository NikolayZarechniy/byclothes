import React, { useState } from "react";
import { cats } from "@byclothes/contract";
import { Icon, Visual } from "@byclothes/ui";
import { useCloset, useAction } from "../hooks";
export function Grid({ choose, selected, children }) {
  const { items } = useCloset();
  const [filter, setFilter] = useState("all");
  return (
    <>
      <div className="filters">
        {Object.entries({ all: "Все", ...cats }).map(([key, label]) => (
          <button
            key={key}
            className={"chip " + (filter === key ? "active" : "")}
            onClick={() => setFilter(key)}
          >
            {label}
          </button>
        ))}
      </div>
      <div className="item-grid">
        {children}
        {items
          .filter((item) => filter === "all" || item.category === filter)
          .map((item, i) => (
            <button
              key={item.id}
              className={
                "item-card " + (selected?.includes(item.id) ? "selected" : "")
              }
              aria-pressed={selected?.includes(item.id)}
              onClick={() => choose(item)}
            >
              <Visual item={item} i={i} />
              <span className="item-name">{item.name}</span>
            </button>
          ))}
      </div>
    </>
  );
}
export function Demo() {
  const action = useAction();
  return (
    <button
      className="btn soft small"
      disabled={action.isPending}
      onClick={() =>
        action.mutate({
          path: "demo",
          refresh: ["items"],
          message: "Демо-гардероб добавлен",
        })
      }
    >
      Попробовать демо-гардероб
    </button>
  );
}
export function Collage({ rows }) {
  return (
    <div className="collage">
      {rows.map((item, i) => (
        <Visual key={item.id} item={item} i={i} />
      ))}
    </div>
  );
}
export function Outfit({ look }) {
  const { items } = useCloset();
  const action = useAction();
  const rows = look.item_ids
    .map((id) => items.find((item) => item.id === id))
    .filter(Boolean);
  if (rows.length !== look.item_ids.length) return null;
  function submit() {
    if (look.id && !confirm("Удалить образ?")) return;
    action.mutate({
      ...(look.id
        ? { path: "outfits/" + look.id, method: "DELETE" }
        : { path: "outfits", data: look }),
      refresh: ["outfits"],
      message: look.id ? "Образ удалён" : "Образ сохранён",
    });
  }
  return (
    <article className="outfit">
      <div className="eyebrow">{look.style || "Мой образ"}</div>
      <h3>{look.title}</h3>
      <Collage rows={rows} />
      <p className="muted">{rows.map((i) => i.name).join(" · ")}</p>
      <p className="muted">{look.reason}</p>
      <div className="outfit-actions">
        <button
          className={"btn small " + (look.id ? "soft" : "pink")}
          disabled={action.isPending || (!look.id && action.isSuccess)}
          onClick={submit}
        >
          {look.id ? (
            "Удалить"
          ) : action.isSuccess ? (
            "Сохранено"
          ) : (
            <>
              <Icon name="heart" />
              Сохранить
            </>
          )}
        </button>
      </div>
    </article>
  );
}
