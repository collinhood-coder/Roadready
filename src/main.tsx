import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import "./styles.css";
import { RoadTripApp } from "./components/RoadTrip/RoadTripApp";

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <RoadTripApp />
  </StrictMode>,
);
