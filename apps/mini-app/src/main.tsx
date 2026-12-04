import React from "react";
import ReactDOM from "react-dom/client";

function App() {
  return (
    <main>
      <h1>TONBYT</h1>
      <p>Telegram Mini App foundation</p>
    </main>
  );
}

ReactDOM.createRoot(document.getElementById("root")!).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>,
);
