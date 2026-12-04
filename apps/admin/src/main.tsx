import React from "react";
import ReactDOM from "react-dom/client";

function App() {
  return (
    <main>
      <h1>TONBYT Admin</h1>
      <p>Private administration application foundation</p>
    </main>
  );
}

ReactDOM.createRoot(document.getElementById("root")!).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>,
);
