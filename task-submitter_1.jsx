import { useState } from "react";

const OPS_EMAIL = "admin@solismedia.com.au";
const NOTION_TASKS_DS = "collection://1d69e36a-32fa-4cf3-a1db-43ea8a74a567";
const NOTION_CLIENTS_DS = "collection://ffe1caf8-0ca8-4584-a951-ac1f65e44dc2";

const TASK_TYPES = [
  "Content Shoot", "Edit", "Post/Schedule",
  "Caption Writing", "Strategy Call", "Admin", "Revision"
];
const PRIORITIES = ["🔴 Urgent", "🟡 High", "🟢 Normal"];
const ASSIGNED_TO = ["Me", "Ops Manager", "Both"];

function Spinner() {
  return (
    <div style={{
      width: 20, height: 20, border: "2px solid #ffffff44",
      borderTop: "2px solid #fff", borderRadius: "50%",
      animation: "spin 0.7s linear infinite", display: "inline-block"
    }} />
  );
}

export default function TaskSubmitter() {
  const [form, setForm] = useState({
    taskName: "", client: "", type: "", priority: "🟡 High",
    assignedTo: "Ops Manager", dueDate: "", notes: ""
  });
  const [clients, setClients] = useState([]);
  const [clientsLoaded, setClientsLoaded] = useState(false);
  const [status, setStatus] = useState("idle"); // idle | loading | success | error
  const [errorMsg, setErrorMsg] = useState("");

  async function loadClients() {
    if (clientsLoaded) return;
    try {
      const res = await fetch("https://api.anthropic.com/v1/messages", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          model: "claude-sonnet-4-6",
          max_tokens: 1000,
          system: `You have access to Notion via MCP. Fetch all clients from the Clients database (data source: ${NOTION_CLIENTS_DS}). Return ONLY a JSON array of client names, like: ["Client A","Client B"]. No markdown, no explanation.`,
          messages: [{ role: "user", content: "List all client names from Notion." }],
          mcp_servers: [{ type: "url", url: "https://mcp.notion.com/mcp", name: "notion" }]
        })
      });
      const data = await res.json();
      const text = data.content?.filter(b => b.type === "text").map(b => b.text).join("") || "[]";
      const clean = text.replace(/```json|```/g, "").trim();
      const parsed = JSON.parse(clean);
      setClients(Array.isArray(parsed) ? parsed : []);
      setClientsLoaded(true);
    } catch {
      setClients([]);
      setClientsLoaded(true);
    }
  }

  function set(field) {
    return (e) => setForm(f => ({ ...f, [field]: e.target.value }));
  }

  async function handleSubmit() {
    if (!form.taskName || !form.type || !form.dueDate) {
      setErrorMsg("Please fill in Task Name, Type, and Due Date.");
      return;
    }
    setErrorMsg("");
    setStatus("loading");

    const prompt = `
You have access to Notion and Gmail via MCP. Do BOTH of the following:

1. Create a new page in the Notion Tasks database (data source: ${NOTION_TASKS_DS}) with these properties:
   - Task Name: "${form.taskName}"
   - Type: "${form.type}"
   - Priority: "${form.priority}"
   - Assigned To: "${form.assignedTo}"
   - Due Date: "${form.dueDate}"
   - Notes: "${form.notes || "None"}"
   ${form.client ? `- Client: search for and link the client named "${form.client}"` : ""}

2. Send an email via Gmail with these exact details:
   - To: ${OPS_EMAIL}
   - Subject: New Task: ${form.taskName}
   - Body (plain text, professional):
     Hi,

     A new task has been submitted and needs your attention.

     Task: ${form.taskName}
     Client: ${form.client || "Not specified"}
     Type: ${form.type}
     Priority: ${form.priority}
     Assigned To: ${form.assignedTo}
     Due Date: ${form.dueDate}
     Notes: ${form.notes || "None"}

     Please assign and action this task in Notion.

     Thanks,
     Solis Media

Do both actions. Confirm when done.
    `.trim();

    try {
      const res = await fetch("https://api.anthropic.com/v1/messages", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          model: "claude-sonnet-4-6",
          max_tokens: 1000,
          messages: [{ role: "user", content: prompt }],
          mcp_servers: [
            { type: "url", url: "https://mcp.notion.com/mcp", name: "notion" },
            { type: "url", url: "https://gmailmcp.googleapis.com/mcp/v1", name: "gmail" }
          ]
        })
      });
      const data = await res.json();
      const text = data.content?.filter(b => b.type === "text").map(b => b.text).join("") || "";
      if (text.toLowerCase().includes("error") && !text.toLowerCase().includes("confirm")) {
        throw new Error(text);
      }
      setStatus("success");
      setForm({ taskName: "", client: "", type: "", priority: "🟡 High", assignedTo: "Ops Manager", dueDate: "", notes: "" });
    } catch (e) {
      setStatus("error");
      setErrorMsg("Something went wrong. Please try again.");
    }
  }

  function reset() { setStatus("idle"); setErrorMsg(""); }

  const inputStyle = {
    width: "100%", padding: "10px 14px", borderRadius: 8,
    border: "1px solid #2a2a3a", background: "#16162a",
    color: "#f0f0f5", fontSize: 14, outline: "none",
    boxSizing: "border-box", fontFamily: "inherit"
  };
  const labelStyle = { fontSize: 12, fontWeight: 600, color: "#9898b8", letterSpacing: "0.06em", textTransform: "uppercase", marginBottom: 6, display: "block" };
  const fieldStyle = { marginBottom: 18 };

  return (
    <div style={{
      minHeight: "100vh", background: "#0e0e1c",
      display: "flex", alignItems: "center", justifyContent: "center",
      padding: 24, fontFamily: "'Inter', system-ui, sans-serif"
    }}>
      <style>{`
        @keyframes spin { to { transform: rotate(360deg); } }
        @keyframes fadeUp { from { opacity:0; transform:translateY(16px); } to { opacity:1; transform:translateY(0); } }
        input:focus, select:focus, textarea:focus { border-color: #6c63ff !important; }
        select option { background: #16162a; }
      `}</style>

      <div style={{
        background: "#13132a", borderRadius: 16, padding: "36px 32px",
        width: "100%", maxWidth: 480, boxShadow: "0 24px 64px #00000066",
        animation: "fadeUp 0.4s ease"
      }}>

        {/* Header */}
        <div style={{ marginBottom: 28 }}>
          <div style={{ fontSize: 11, fontWeight: 700, color: "#6c63ff", letterSpacing: "0.1em", textTransform: "uppercase", marginBottom: 6 }}>
            🎬 Solis Media
          </div>
          <h1 style={{ margin: 0, fontSize: 22, fontWeight: 700, color: "#f0f0f5" }}>Submit a Task</h1>
          <p style={{ margin: "6px 0 0", fontSize: 13, color: "#6868a0" }}>
            Logs to Notion + emails ops instantly
          </p>
        </div>

        {status === "success" ? (
          <div style={{ textAlign: "center", padding: "32px 0", animation: "fadeUp 0.3s ease" }}>
            <div style={{ fontSize: 48, marginBottom: 16 }}>✅</div>
            <h2 style={{ color: "#f0f0f5", margin: "0 0 8px", fontSize: 18 }}>Task Submitted</h2>
            <p style={{ color: "#6868a0", fontSize: 13, margin: "0 0 24px" }}>
              Added to Notion and emailed to<br />
              <span style={{ color: "#9898b8" }}>{OPS_EMAIL}</span>
            </p>
            <button onClick={reset} style={{
              background: "#6c63ff", color: "#fff", border: "none",
              borderRadius: 8, padding: "10px 24px", fontSize: 14,
              fontWeight: 600, cursor: "pointer"
            }}>Submit Another</button>
          </div>
        ) : (
          <>
            {/* Task Name */}
            <div style={fieldStyle}>
              <label style={labelStyle}>Task Name *</label>
              <input style={inputStyle} value={form.taskName} onChange={set("taskName")} placeholder="e.g. Edit listing reel for 42 Oak Street" />
            </div>

            {/* Client */}
            <div style={fieldStyle}>
              <label style={labelStyle}>Client</label>
              <select
                style={inputStyle}
                value={form.client}
                onChange={set("client")}
                onFocus={loadClients}
              >
                <option value="">— Select client —</option>
                {clients.map(c => <option key={c} value={c}>{c}</option>)}
                {!clientsLoaded && <option disabled>Loading clients...</option>}
              </select>
            </div>

            {/* Type + Priority row */}
            <div style={{ display: "flex", gap: 12, marginBottom: 18 }}>
              <div style={{ flex: 1 }}>
                <label style={labelStyle}>Type *</label>
                <select style={inputStyle} value={form.type} onChange={set("type")}>
                  <option value="">— Select —</option>
                  {TASK_TYPES.map(t => <option key={t}>{t}</option>)}
                </select>
              </div>
              <div style={{ flex: 1 }}>
                <label style={labelStyle}>Priority</label>
                <select style={inputStyle} value={form.priority} onChange={set("priority")}>
                  {PRIORITIES.map(p => <option key={p}>{p}</option>)}
                </select>
              </div>
            </div>

            {/* Assigned To + Due Date row */}
            <div style={{ display: "flex", gap: 12, marginBottom: 18 }}>
              <div style={{ flex: 1 }}>
                <label style={labelStyle}>Assign To</label>
                <select style={inputStyle} value={form.assignedTo} onChange={set("assignedTo")}>
                  {ASSIGNED_TO.map(a => <option key={a}>{a}</option>)}
                </select>
              </div>
              <div style={{ flex: 1 }}>
                <label style={labelStyle}>Due Date *</label>
                <input type="date" style={inputStyle} value={form.dueDate} onChange={set("dueDate")} />
              </div>
            </div>

            {/* Notes */}
            <div style={fieldStyle}>
              <label style={labelStyle}>Notes</label>
              <textarea
                style={{ ...inputStyle, resize: "vertical", minHeight: 80 }}
                value={form.notes}
                onChange={set("notes")}
                placeholder="Any context, links, or instructions..."
              />
            </div>

            {errorMsg && (
              <div style={{ background: "#2a1a1a", border: "1px solid #6b2020", borderRadius: 8, padding: "10px 14px", color: "#ff7070", fontSize: 13, marginBottom: 16 }}>
                {errorMsg}
              </div>
            )}

            <button
              onClick={handleSubmit}
              disabled={status === "loading"}
              style={{
                width: "100%", padding: "13px", borderRadius: 8,
                background: status === "loading" ? "#4a4480" : "#6c63ff",
                color: "#fff", border: "none", fontSize: 15,
                fontWeight: 700, cursor: status === "loading" ? "not-allowed" : "pointer",
                display: "flex", alignItems: "center", justifyContent: "center", gap: 10,
                transition: "background 0.2s"
              }}
            >
              {status === "loading" ? <><Spinner /> Submitting...</> : "Submit Task →"}
            </button>

            <p style={{ textAlign: "center", fontSize: 11, color: "#3a3a5a", marginTop: 14, marginBottom: 0 }}>
              Logs to Notion · Emails {OPS_EMAIL}
            </p>
          </>
        )}
      </div>
    </div>
  );
}
