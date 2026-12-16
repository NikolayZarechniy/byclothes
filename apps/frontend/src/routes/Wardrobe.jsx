import React, { useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { cats } from "@byclothes/contract";
import { useAction, useCloset, usePreview } from "../hooks";
import { Header, Modal, Visual, Icon } from "@byclothes/ui";
import { Grid, Collage, Demo, Outfit } from "../components/Closet";

export function ItemForm({ item, close, onAdded }) {
  const { setAnchor } = useCloset();
  const [file, setFile] = useState(null);
  const preview = usePreview(file),
    action = useAction(),
    navigate = useNavigate();
  const path = "items/" + item?.id;
  function submit(e) {
    e.preventDefault();
    const form = new FormData(e.currentTarget);
    form.delete("gallery");
    form.delete("camera");
    if (file) form.set("photo", file);
    action.mutate({
      ...(item
        ? { path, method: "PATCH", data: Object.fromEntries(form) }
        : { path: "items", data: form }),
      refresh: ["items"],
      message: item ? "Изменения сохранены" : "Вещь добавлена",
      done: (row) => {
        close();
        onAdded?.(row);
      },
    });
  }
  function remove() {
    if (confirm("Удалить вещь из гардероба и всех образов?"))
      action.mutate({
        path,
        method: "DELETE",
        refresh: ["items", "outfits"],
        message: "Вещь удалена",
        done: close,
      });
  }
  return (
    <Modal title={item ? "Редактировать вещь" : "Добавить вещь"} close={close}>
      <form className="form" onSubmit={submit}>
        {item ? (
          <Visual item={item} i={2} />
        ) : (
          <>
            <div className="photo-actions">
              {["camera", "gallery"].map((kind) => (
                <label key={kind} className="photo-label">
                  <Icon name={kind === "camera" ? "camera" : "image"} />
                  {kind === "camera" ? "Камера" : "Галерея"}
                  <input
                    type="file"
                    name={kind}
                    accept="image/jpeg,image/png,image/webp"
                    capture={kind === "camera" ? "environment" : undefined}
                    onChange={(e) => {
                      if (e.target.files[0]) setFile(e.target.files[0]);
                    }}
                  />
                </label>
              ))}
            </div>
            <img
              className="preview"
              alt="Предпросмотр фотографии"
              src={preview}
            />
            <span className="muted">{file?.name || "Фото ещё не выбрано"}</span>
          </>
        )}
        <label>
          Название
          <input
            name="name"
            required
            maxLength={80}
            defaultValue={item?.name}
            placeholder="Например, чёрный худи"
          />
        </label>
        <label>
          Категория
          <select name="category" defaultValue={item?.category}>
            {Object.entries(cats).map(([key, label]) => (
              <option key={key} value={key}>
                {label}
              </option>
            ))}
          </select>
        </label>
        <label>
          Цвет
          <input
            name="color"
            maxLength={40}
            defaultValue={item?.color}
            placeholder="Например, чёрный"
          />
        </label>
        {action.error && (
          <p role="alert" className="error">
            {action.error.message}
          </p>
        )}
        <button
          disabled={action.isPending || (!item && !file)}
          className="btn pink full"
        >
          {item ? "Сохранить" : "Добавить в гардероб"}
        </button>
        {item && (
          <>
            <button
              type="button"
              className="btn soft full"
              onClick={() => {
                setAnchor(item.id);
                navigate("/stylist");
              }}
            >
              Подобрать образ с этой вещью
            </button>
            <button
              type="button"
              className="btn danger full"
              disabled={action.isPending}
              onClick={remove}
            >
              Удалить вещь
            </button>
          </>
        )}
      </form>
    </Modal>
  );
}
export function Wardrobe() {
  const { items, outfits } = useCloset();
  const [params, setParams] = useSearchParams();
  const navigate = useNavigate();
  const saved = params.get("tab") === "outfits";
  const [edit, setEdit] = useState(null);
  function add() {
    setParams({});
    setEdit({});
  }
  return (
    <>
      <Header
        title="Мой гардероб"
        sub={"Вещей — " + items.length + " · Образов — " + outfits.length}
      >
        <button className="btn pink" onClick={add}>
          <Icon name="plus" /> Добавить
        </button>
      </Header>
      <div className="tabs">
        <button className={saved ? "" : "active"} onClick={() => setParams({})}>
          Вещи
        </button>
        <button
          className={saved ? "active" : ""}
          onClick={() => setParams({ tab: "outfits" })}
        >
          Образы
        </button>
      </div>
      {saved ? (
        outfits.length ? (
          <div className="outfit-grid">
            {outfits.map((o) => (
              <Outfit key={o.id} look={o} />
            ))}
          </div>
        ) : (
          <div className="empty">
            <h3>Пока нет сохранённых образов</h3>
            <Link to="builder" className="btn soft">
              Создать образ
            </Link>
          </div>
        )
      ) : (
        <>
          <Grid choose={(item) => setEdit({ item })}>
            <button className="add-tile" onClick={add}>
              <Icon name="camera" />
              Добавить фото
            </button>
          </Grid>
          {!items.length && (
            <div className="empty">
              <Icon name="hanger" />
              <h3>Гардероб пока пуст</h3>
              <Demo />
            </div>
          )}
          <button className="cta" onClick={() => navigate("builder")}>
            <span>
              <strong>Собрать образ из моих вещей</strong>
              <small>Комбинируй то, что уже есть у тебя</small>
            </span>
            <span className="circle">
              <Icon name="arrow" />
            </span>
          </button>
        </>
      )}
      {edit && <ItemForm {...edit} close={() => setEdit(null)} />}
    </>
  );
}
export function Builder() {
  const { items, notify } = useCloset();
  const [ids, setIds] = useState([]),
    [modal, setModal] = useState(null);
  const navigate = useNavigate(),
    action = useAction();
  const rows = ids.map((id) => items.find((i) => i.id === id)).filter(Boolean);
  function choose({ id }) {
    if (ids.includes(id)) setIds(ids.filter((i) => i !== id));
    else if (ids.length < 12) setIds([...ids, id]);
    else notify("В образе может быть до 12 вещей");
  }
  function save(e) {
    e.preventDefault();
    action.mutate({
      path: "outfits",
      data: {
        ...Object.fromEntries(new FormData(e.currentTarget)),
        item_ids: rows.map((r) => r.id),
      },
      refresh: ["outfits"],
      message: "Образ сохранён",
      done: () => navigate("/wardrobe?tab=outfits"),
    });
  }
  return (
    <>
      <Header
        title="Собери свой образ"
        sub="Выбери вещи, которые хочешь сочетать."
      >
        <Link to="/wardrobe" className="btn soft">
          Назад
        </Link>
      </Header>
      <Grid choose={choose} selected={ids} />
      {!items.length && (
        <button className="btn pink" onClick={() => setModal("add")}>
          Добавить фото
        </button>
      )}
      <div className="anchor">
        <strong>Выбрано — {rows.length}</strong>
        <button className="btn soft small" onClick={() => setIds([])}>
          Сбросить
        </button>
      </div>
      {!!rows.length && <Collage rows={rows} />}
      <button
        className="btn full spaced"
        disabled={!rows.length}
        onClick={() => setModal("save")}
      >
        Сохранить образ
      </button>
      {modal === "add" && (
        <ItemForm close={() => setModal(null)} onAdded={choose} />
      )}
      {modal === "save" && (
        <Modal title="Сохранить образ" close={() => setModal(null)}>
          <form className="form" onSubmit={save}>
            <label>
              Название
              <input
                name="title"
                required
                maxLength={100}
                defaultValue="Мой образ"
              />
            </label>
            <label>
              Стиль
              <input
                name="style"
                maxLength={60}
                placeholder="Например, стритвир"
              />
            </label>
            {action.error && <p role="alert">{action.error.message}</p>}
            <button className="btn pink full" disabled={action.isPending}>
              Сохранить
            </button>
          </form>
        </Modal>
      )}
    </>
  );
}
