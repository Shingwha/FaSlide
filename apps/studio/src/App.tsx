import { useCallback, useEffect, useState } from "react";
import { HomeView } from "./HomeView";
import { ProjectView } from "./ProjectView";

type Route =
  | { view: "home" }
  | { view: "project"; id: string; page: number; present: boolean };

function readRoute(): Route {
  if (typeof window === "undefined") return { view: "home" };
  const params = new URLSearchParams(window.location.search);
  if (window.location.pathname === "/project" && params.get("id")) {
    const page = Number(params.get("page") ?? "0");
    return {
      view: "project",
      id: params.get("id")!,
      page: Number.isFinite(page) && page >= 0 ? Math.floor(page) : 0,
      present: params.get("present") === "1",
    };
  }
  return { view: "home" };
}

export function App() {
  const [route, setRoute] = useState<Route>(readRoute);

  useEffect(() => {
    const onPop = () => setRoute(readRoute());
    window.addEventListener("popstate", onPop);
    return () => window.removeEventListener("popstate", onPop);
  }, []);

  const navigate = useCallback((url: string, replace = false) => {
    if (replace) window.history.replaceState(null, "", url);
    else window.history.pushState(null, "", url);
    setRoute(readRoute());
    if (!replace) window.scrollTo(0, 0);
  }, []);

  useEffect(() => {
    document.title = route.view === "home" ? "FaSlide Studio — 把想法，编译成演示" : "FaSlide Studio";
  }, [route]);

  if (route.view === "home") return <HomeView navigate={navigate} />;
  return <ProjectView key={route.id} id={route.id} initialPage={route.page} initialPresent={route.present} navigate={navigate} />;
}
