import { createRoot } from "react-dom/client";
import B3Preview from "./B3Preview";
import "./styles/new-alarm-rule.css";
import "./styles/b3-preview.css";
import "../../shared/styles/alarm-sheet-layout.css";

createRoot(document.getElementById("alarm-rules-root")).render(<B3Preview />);
