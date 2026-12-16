import React, { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { styles } from "../constants";
import { useAction, useCloset } from "../hooks";
import { Header, Visual, Icon } from "@byclothes/ui";

export function Intro() {
  const navigate = useNavigate();
  return (
    <>
      <div className="eyebrow">byclothes / персональный стилист</div>
      <section className="hero">
        <h1>
          Твой стиль —<br />
          <span className="highlight">больше не случайность</span>
        </h1>
        <p>Собирай образы из своего гардероба под любимый стиль и повод.</p>
        <div className="hero-art">
          {["outerwear", "top", "bottom"].map((category, i) => (
            <Visual key={category} item={{ category }} i={[2, 1, 3][i]} />
          ))}
        </div>
        <button className="btn full" onClick={() => navigate("/styles")}>
          Создать образ <Icon name="arrow" />
        </button>
      </section>
      <div className="form">
        <p>01 / Сфотографируй любимую вещь</p>
        <p>02 / Подбери образ под свой стиль</p>
        <p>03 / Сохрани сочетания, которые нравятся</p>
      </div>
    </>
  );
}
export function Styles() {
  const { profile } = useCloset();
  const [draft, setDraft] = useState(profile.styles);
  const action = useAction(),
    navigate = useNavigate();
  function save(selected) {
    action.mutate({
      path: "profile",
      method: "PUT",
      data: { ...profile, styles: selected, onboarded: true },
      refresh: ["profile"],
      done: () =>
        navigate(profile.onboarded ? "/profile" : "/stylist", {
          replace: true,
        }),
    });
  }
  return (
    <>
      <Header
        title="Какие стили тебе близки?"
        sub="Выбирай несколько — можно изменить в профиле."
      />
      <div className="style-grid">
        {styles.map(([name, description]) => {
          const active = draft.includes(name);
          return (
            <button
              key={name}
              className={"style-choice " + (active ? "active" : "")}
              aria-pressed={active}
              onClick={() =>
                setDraft(
                  active ? draft.filter((s) => s !== name) : [...draft, name],
                )
              }
            >
              {name}
              {active ? " ✓" : ""}
              <small>{description}</small>
            </button>
          );
        })}
      </div>
      <button
        className="btn full"
        disabled={action.isPending}
        onClick={() => save(draft)}
      >
        Дальше · выбрано {draft.length} <Icon name="arrow" />
      </button>
      <button
        className="btn soft full"
        disabled={action.isPending}
        onClick={() => save(profile.styles)}
      >
        Пропустить
      </button>
    </>
  );
}
export function Profile() {
  const { profile, items, outfits } = useCloset();
  const action = useAction();
  return (
    <>
      <Header title="Профиль" sub="Настрой стилиста под себя." />
      <div className="profile-card">
        <div className="avatar">{(profile.name || "Б")[0].toUpperCase()}</div>
        <div>
          <h2>{profile.name || "Без имени"}</h2>
          <p className="muted">
            Вещей — {items.length} · Образов — {outfits.length}
          </p>
        </div>
      </div>
      <form
        className="form"
        onSubmit={(e) => {
          e.preventDefault();
          action.mutate({
            path: "profile",
            method: "PUT",
            data: {
              ...profile,
              name: e.currentTarget.elements.namedItem("name").value,
            },
            refresh: ["profile"],
            message: "Имя сохранено",
          });
        }}
      >
        <label>
          Твоё имя
          <input
            name="name"
            maxLength={50}
            defaultValue={profile.name}
            placeholder="Как тебя зовут?"
          />
        </label>
        <button className="btn soft full" disabled={action.isPending}>
          Сохранить имя
        </button>
      </form>
      <div className="section-head spaced">
        <h2>Мой стиль</h2>
        <Link className="btn soft small" to="/styles">
          Изменить
        </Link>
      </div>
      <div className="chips">
        {profile.styles.length
          ? profile.styles.map((s) => (
              <span key={s} className="chip active">
                {s}
              </span>
            ))
          : "Стили ещё не выбраны"}
      </div>
      <section className="hero spaced">
        <h2>Стиль — это ты.</h2>
        <p>
          Смелее экспериментируй с вещами, которые уже есть в твоём гардеробе.
        </p>
      </section>
      <p className="muted">
        Данные привязаны к этому браузеру. Регистрация и подписка пока не
        подключены.
      </p>
    </>
  );
}
