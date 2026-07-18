import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import VeggieCardGame from "./VeggieCardGame";
import "./styles.css";

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <VeggieCardGame />
  </StrictMode>,
);
