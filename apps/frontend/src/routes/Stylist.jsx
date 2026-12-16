import React, { useState } from "react";
import { useMutation } from "@tanstack/react-query";
import { request } from "../api/client";
import { useCloset } from "../hooks";
import { Modal, Icon, Visual } from "@byclothes/ui";
import { Grid, Demo, Outfit } from "../components/Closet";

import { ItemForm } from "./Wardrobe";
export default function Stylist() {
  const { items, mode, profile, anchor, setAnchor, chat, setChat, notify } =
    useCloset();
  const [modal, setModal] = useState(null);
  const current = items.find((i) => i.id === anchor);
  const { prompt, occasion, messages, results } = chat;
  function update(patch) {
    setChat((old) => ({ ...old, ...patch }));
  }
  function reply(text, results = []) {
    setChat((old) => ({
      ...old,
      messages: [...old.messages, { role: "ai", text }],
      results,
      busy: false,
    }));
  }
  const mutation = useMutation({
    mutationFn: (data) => request("recommend", "POST", data),
    onSuccess: ({ outfits, message }) =>
      reply(
        message || (outfits.length
          ? "Вот сочетания из твоего гардероба."
          : "Не удалось подобрать сочетания. Попробуй добавить больше вещей."),
        outfits,
      ),
    onError: (e) => reply(e.message),
  });
  function submit(e) {
    e.preventDefault();
    if (chat.busy) return;
    if (!items.length) return notify("Сначала добавь вещь или демо-гардероб");
    const text =
      [current?.name, occasion, prompt.trim()].filter(Boolean).join(" · ") ||
      "Подбери образ из моего гардероба";
    update({
      messages: [...messages, { role: "user", text }],
      prompt: "",
      busy: true,
      results: [],
    });
    mutation.mutate({
      prompt,
      occasion,
      styles: profile.styles,
      anchor_id: current?.id ?? null,
    });
  }
  function choose(item) {
    setAnchor(item.id);
    setModal(null);
  }
  const visible = results.filter((o) =>
    o.item_ids.every((id) => items.some((i) => i.id === id)),
  );
  return (
    <>
      <div className="chat-head">
        <span className="brand-icon">✳</span>
        <div>
          <h2>ИИ-стилист</h2>
          <p className="muted">
            {profile.styles.slice(0, 2).join(" · ") ||
              "Твой стиль — твои правила"}
          </p>
        </div>
        <span className="mode">
          {mode === "demo" ? "Демо · без ML" : mode === "ollama" ? "Ollama · локальная модель" : "Внешняя модель"}
        </span>
      </div>
      <div className="chat" aria-live="polite">
        <div className="bubble ai">
          Привет! Помогу тебе собрать образ ✨ Пришли фото вещи или выбери её из
          гардероба. Расскажи, куда собираешься, — подберём сочетания.
        </div>
        {messages.map((m, i) => (
          <div className={"bubble " + m.role} key={i}>
            {m.text}
          </div>
        ))}
        {chat.busy && <div className="bubble ai">Подбираем варианты…</div>}
      </div>
      {!!visible.length && (
        <>
          <h2 className="spaced">Готовые образы</h2>
          <div className="outfit-grid">
            {visible.map((o, i) => (
              <Outfit key={i} look={o} />
            ))}
          </div>
        </>
      )}
      <div className="composer">
        {current && (
          <div className="anchor">
            <Visual item={current} i={2} />
            <strong>{current.name}</strong>
            <button
              className="icon-btn"
              aria-label="Убрать вещь"
              onClick={() => setAnchor(null)}
            >
              <Icon name="close" />
            </button>
          </div>
        )}
        <div className="chips">
          {["На учёбу", "На свидание", "На вечеринку", "На каждый день"].map(
            (s) => (
              <button
                key={s}
                className={"chip " + (occasion === s ? "active" : "")}
                onClick={() => update({ occasion: occasion === s ? "" : s })}
              >
                {s}
              </button>
            ),
          )}
        </div>
        <form className="composer-row" onSubmit={submit}>
          <button
            className="icon-btn"
            type="button"
            aria-label="Выбрать вещь"
            onClick={() => setModal("pick")}
          >
            <Icon name="hanger" />
          </button>
          <button
            className="icon-btn"
            type="button"
            aria-label="Добавить фото"
            onClick={() => setModal("add")}
          >
            <Icon name="camera" />
          </button>
          <input
            value={prompt}
            onChange={(e) => update({ prompt: e.target.value })}
            placeholder="Какой образ хочешь?"
            maxLength={500}
            aria-label="Пожелания к образу"
          />
          <button
            className="send"
            aria-label="Подобрать образ"
            disabled={chat.busy}
          >
            <Icon name="up" />
          </button>
        </form>
        <p className="muted spaced">
          {mode === "demo"
            ? "Демо подбирает вещи по категориям, не анализирует фото и текст."
            : mode === "ollama"
              ? "Модель подбирает образ по названиям, категориям и цветам вещей. Фото не анализируются."
              : "Фотографии гардероба и запрос передаются вашей модели для подбора."}
        </p>
        {!items.length && <Demo />}
      </div>
      {modal === "pick" && (
        <Modal title="Выбери одну вещь" close={() => setModal(null)}>
          {items.length ? <Grid choose={choose} /> : <p>Гардероб пока пуст</p>}
          <button
            className="btn pink full spaced"
            onClick={() => setModal("add")}
          >
            Добавить новое фото
          </button>
        </Modal>
      )}
      {modal === "add" && (
        <ItemForm close={() => setModal(null)} onAdded={choose} />
      )}
    </>
  );
}
