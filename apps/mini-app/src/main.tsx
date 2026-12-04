import React, { useEffect, useState } from "react";
import ReactDOM from "react-dom/client";
import "./style.css";

declare global {
  interface Window {
    Telegram?: { WebApp?: { initData: string; ready: () => void; expand: () => void } };
  }
}

type User = { first_name: string; last_name: string | null; username: string | null };
const API_BASE_URL = import.meta.env.VITE_API_BASE_URL ?? "";

function App() {
  const [status, setStatus] = useState<"loading" | "ready" | "error">("loading");
  const [user, setUser] = useState<User | null>(null);
  const [message, setMessage] = useState("Connecting securely to Telegram…");

  useEffect(() => {
    const authenticate = async () => {
      const telegram = window.Telegram?.WebApp;
      telegram?.ready();
      telegram?.expand();
      if (!telegram?.initData) {
        setStatus("error");
        setMessage("Open TONBYT inside Telegram to continue.");
        return;
      }
      try {
        const response = await fetch(`${API_BASE_URL}/api/auth/telegram`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ initData: telegram.initData }),
        });
        const result = await response.json() as { token?: string; user?: User; error?: string };
        if (!response.ok || !result.token || !result.user) throw new Error(result.error ?? "Authentication failed.");
        sessionStorage.setItem("tonbyt_session", result.token);
        setUser(result.user);
        setStatus("ready");
      } catch (error) {
        setStatus("error");
        setMessage(error instanceof Error ? error.message : "Unable to authenticate.");
      }
    };
    void authenticate();
  }, []);

  return (
    <main className="app-shell">
      <section className="welcome-card" aria-live="polite">
        <div className="brand-wordmark" aria-label="TONBYT">TONBYT</div>
        <p className="eyebrow">TONBYT</p>
        <h1>{status === "ready" ? `Welcome, ${user?.first_name}` : status === "error" ? "Let’s get you connected" : "Welcome"}</h1>
        <p className="status-copy">{status === "ready" ? "Your Telegram account is securely connected." : message}</p>
        {status === "ready" && <span className="connected-badge">● Connected to Telegram</span>}
      </section>
    </main>
  );
}

ReactDOM.createRoot(document.getElementById("root")!).render(
  <React.StrictMode><App /></React.StrictMode>,
);
