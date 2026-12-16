import React, { useEffect, useRef } from "react";
export const paths = {
  spark:
    "M12 2l2.6 7.4L22 12l-7.4 2.6L12 22l-2.6-7.4L2 12l7.4-2.6z M19 2v5 M16.5 4.5h5",
  hanger: "M9 7a3 3 0 1 1 4 2.8L12 11v2l9 5v2H3v-2l9-5",
  user: "M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2 M12 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8z",
  plus: "M12 5v14 M5 12h14",
  camera: "M3 6h4l2-3h6l2 3h4v15H3z M12 17a4 4 0 1 0 0-8 4 4 0 0 0 0 8z",
  image: "M3 3h18v18H3z M3 17l5-5 4 4 3-3 6 6 M15 8h.01",
  arrow: "M5 12h14 M13 6l6 6-6 6",
  up: "M12 19V5 M5 12l7-7 7 7",
  close: "M6 6l12 12 M18 6L6 18",
  heart:
    "M20.8 4.6a5.5 5.5 0 0 0-7.8 0l-1 1-1-1a5.5 5.5 0 0 0-7.8 7.8L12 21l8.8-8.6a5.5 5.5 0 0 0 0-7.8z",
  top: "M8 4l-5 3-2 5 5 2 2-3v10h8V11l2 3 5-2-2-5-5-3c-1 4-7 4-8 0z",
  bottom: "M6 3h12l2 18h-6l-2-11-2 11H4L6 3z M6 7h12",
  shoes: "M3 9l5 2 3-5 3 5 5 3 3 2v4H2v-6z M2 17h20",
  outerwear:
    "M8 3l-5 3-2 14h5l2-10v11h8V10l2 10h5L21 6l-5-3-4 5z M12 8v13 M8 3l4 5 4-5",
  accessory: "M4 15a8 8 0 0 1 16 0H4z M4 15l-3 4h22",
  dress: "M8 3h2l2 4 2-4h2l-1 7 6 11H3l6-11z",
};
export function Icon({ name }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d={paths[name] || paths.spark} />
    </svg>
  );
}
export function Header({ title, sub, children }) {
  return (
    <div className="section-head">
      <div>
        <div className="eyebrow">byclothes / твой стиль</div>
        <h1>{title}</h1>
        <p className="muted">{sub}</p>
      </div>
      {children}
    </div>
  );
}
export function Modal({ title, close, children }) {
  const ref = useRef(null);
  useEffect(() => {
    const dialog = ref.current;
    dialog.showModal();
    return () => dialog.close();
  }, []);
  return (
    <dialog ref={ref} id="modal" aria-labelledby="modal-title" onCancel={close}>
      <div className="section-head">
        <h2 id="modal-title">{title}</h2>
        <button className="icon-btn" aria-label="Закрыть" onClick={close}>
          <Icon name="close" />
        </button>
      </div>
      {children}
    </dialog>
  );
}
export function Visual({ item, i = 0 }) {
  return (
    <div className={"visual tone-" + (i % 4)}>
      {item.image_url ? (
        <img src={item.image_url} alt="" loading="lazy" />
      ) : (
        <Icon name={item.category} />
      )}
    </div>
  );
}
