import React from "react";
import ReactDOM from "react-dom/client";
import App from "./App.jsx";
import Settings from "./Settings.jsx";
import FAQ from "./FAQ.jsx";
import { HashRouter, Routes, Route } from "react-router";
import "~/assets/tailwind.app.css";

import { TooltipProvider } from "@/components/ui/tooltip";
import { Toaster } from "@/components/ui/sonner";

ReactDOM.createRoot(document.getElementById("root")).render(
  <React.StrictMode>
    <TooltipProvider delayDuration={500}>
      <Toaster />
      <HashRouter>
        <Routes>
          <Route path="/" element={<App />} />
          <Route path="/settings" element={<Settings />} />
          <Route path="/faq" element={<FAQ />} />
        </Routes>
      </HashRouter>
    </TooltipProvider>
  </React.StrictMode>,
);
