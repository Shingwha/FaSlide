import { createRoot } from "react-dom/client";
import "@faslide/scene-web/styles.css";
import "./styles.css";
import "./editor.css";
import { App } from "./App";

createRoot(document.getElementById("root")!).render(<App />);
