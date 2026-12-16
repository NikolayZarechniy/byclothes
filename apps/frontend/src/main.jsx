import React, { useEffect, useState } from "react";
import { createRoot } from "react-dom/client";
import {
  BrowserRouter,
  Link,
  NavLink,
  Navigate,
  Routes,
  Route,
  useLocation,
} from "react-router-dom";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { Context, useResource } from "./hooks";
import { nav } from "./constants";
import { Icon } from "@byclothes/ui";
import { Intro, Styles, Profile } from "./routes/Profile";
import { Wardrobe, Builder } from "./routes/Wardrobe";
import Stylist from "./routes/Stylist";
import "./styles/main.css";

const client = new QueryClient({
  defaultOptions: { queries: { retry: 1, staleTime: 30000 } },
});
function Navigation() {
  return nav.map(([path, icon, label]) => (
    <NavLink
      key={path}
      to={"/" + path}
      className={({ isActive }) => "nav-link " + (isActive ? "active" : "")}
    >
      <Icon name={icon} />
      <span>{label}</span>
    </NavLink>
  ));
}
function App() {
  const { pathname } = useLocation();
  const [notice, notify] = useState("");
  const [anchor, setAnchor] = useState(null);
  const [chat, setChat] = useState({
    messages: [],
    results: [],
    occasion: "",
    prompt: "",
  });
  const profile = useResource("profile");
  const items = useResource("items", !!profile.data);
  const outfits = useResource("outfits", !!profile.data);
  const status = useResource("status", !!profile.data);
  useEffect(() => {
    window.scrollTo(0, 0);
  }, [pathname]);
  useEffect(() => {
    if (!notice) return;
    const timer = setTimeout(() => notify(""), 3000);
    return () => clearTimeout(timer);
  }, [notice]);
  const resources = [profile, items, outfits, status];
  if (resources.some((q) => q.isError))
    return (
      <main>
        Не удалось загрузить гардероб.{" "}
        <button className="btn" onClick={() => client.invalidateQueries()}>
          Повторить
        </button>
      </main>
    );
  if (resources.some((q) => q.isPending))
    return <div className="loading">Загружаем гардероб…</div>;
  return (
    <Context.Provider
      value={{
        profile: profile.data,
        items: items.data,
        outfits: outfits.data,
        mode: status.data.mode,
        notify,
        anchor,
        setAnchor,
        chat,
        setChat,
      }}
    >
      <div className="layout">
        <aside className="sidebar">
          <Link className="brand" to="/stylist">
            <span className="brand-icon">✳</span> byclothes
          </Link>
          <p className="side-note">
            Твой персональный
            <br />
            стилист.
          </p>
          <nav id="desktop-nav">
            <Navigation />
          </nav>
          <div className="sidebar-foot">
            СТИЛЬ — ЭТО ТЫ.
            <br />
            <span>byclothes / MVP</span>
          </div>
        </aside>
        <main id="app">
          <Routes>
            <Route
              path="/"
              element={
                profile.data.onboarded ? (
                  <Navigate replace to="/stylist" />
                ) : (
                  <Intro />
                )
              }
            />
            <Route path="/styles" element={<Styles />} />
            <Route path="/profile" element={<Profile />} />
            <Route path="/stylist" element={<Stylist />} />
            <Route path="/wardrobe" element={<Wardrobe />} />
            <Route path="/wardrobe/builder" element={<Builder />} />
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </main>
        <nav className="bottom-nav" id="mobile-nav" aria-label="Навигация">
          <Navigation />
        </nav>
      </div>
      <div role="status" id="toast" className={notice ? "show" : ""}>
        {notice}
      </div>
    </Context.Provider>
  );
}
createRoot(document.getElementById("root")).render(
  <QueryClientProvider client={client}>
    <BrowserRouter
      future={{ v7_startTransition: true, v7_relativeSplatPath: true }}
    >
      <App />
    </BrowserRouter>
  </QueryClientProvider>,
);
