import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import App from "./App";
import "../src/app/globals.css";

const root = document.getElementById("root");
if (!root) throw new Error("Vite migration root element is missing");

createRoot(root).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
