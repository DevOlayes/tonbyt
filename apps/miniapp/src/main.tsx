import React from "react";
import { createRoot } from "react-dom/client";
import "./styles.css";
function App(){return <main className="screen"><div className="brand-mark">TB</div><p className="eyebrow">TONBYT</p><h1>Your Telegram identity.<br/>Your TONBYT journey.</h1><p className="muted">The Mini App foundation is ready. Product onboarding will be added in the next phase.</p><span className="status">Foundation build</span></main>}
createRoot(document.getElementById("root")!).render(<React.StrictMode><App/></React.StrictMode>);