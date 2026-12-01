import { createRoot } from "react-dom/client";
import "./style.css";

const root = document.getElementById("root");
if (!root) throw new Error("Missing desktop mount point");

createRoot(root).render(
  <section>
    <h1>DyUI</h1>
    <p>Desktop shell ready.</p>
  </section>,
);
