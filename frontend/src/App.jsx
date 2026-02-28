import { useState } from "react";
import Dashboard    from "./pages/Dashboard";
import Transfer     from "./pages/Transfer";
import KeyManager   from "./pages/KeyManager";
import AuditPanel   from "./pages/AuditPanel";
import Alerts       from "./pages/Alerts";
import Sidebar      from "./components/Sidebar";
import "./index.css";

export default function App() {
  const [page, setPage] = useState("dashboard");

  const pages = {
    dashboard:  <Dashboard />,
    transfer:   <Transfer />,
    keys:       <KeyManager />,
    audit:      <AuditPanel />,
    alerts:     <Alerts />,
  };

  return (
    <div className="app-root">
      <Sidebar current={page} navigate={setPage} />
      <main className="app-main">
        {pages[page] || <Dashboard />}
      </main>
    </div>
  );
}
