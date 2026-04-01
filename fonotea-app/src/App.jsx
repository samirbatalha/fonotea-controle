import { useState, useEffect, useMemo, useCallback } from "react";

// ── Storage ─────────────────────────────────────────────
const KEYS = { patients: "fono-tea-patients", appointments: "fono-tea-appts", professionals: "fono-tea-professionals" };
async function load(key, fallback) {
  try { const r = await window.storage.get(key); return r ? JSON.parse(r.value) : fallback; } catch { return fallback; }
}
async function save(key, data) {
  try { await window.storage.set(key, JSON.stringify(data)); } catch (e) { console.error(e); }
}

// ── Helpers ──────────────────────────────────────────────
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
const today = () => new Date().toISOString().slice(0, 10);
const fmtDate = (d) => { if (!d) return "—"; const [y, m, day] = d.split("-"); return `${day}/${m}/${y}`; };
const age = (birth) => {
  if (!birth) return "";
  const b = new Date(birth); const n = new Date();
  let y = n.getFullYear() - b.getFullYear();
  let m = n.getMonth() - b.getMonth();
  if (m < 0) { y--; m += 12; }
  return y > 0 ? `${y}a ${m}m` : `${m}m`;
};

// ── Domain Data ─────────────────────────────────────────
const NIVEIS_SUPORTE = ["Nível 1", "Nível 2", "Nível 3"];

const AREAS_FONO_TEA = [
  "Comunicação Funcional",
  "Linguagem Receptiva",
  "Linguagem Expressiva",
  "Linguagem Pragmática / Social",
  "Fala (Apraxia/Fonologia)",
  "CAA (Com. Aumentativa e Alternativa)",
  "Alimentação / Seletividade Alimentar",
  "Motricidade Orofacial",
  "Processamento Auditivo",
  "Fluência",
  "Leitura e Escrita",
];

const COMORBIDADES = [
  "TDAH",
  "Apraxia de Fala na Infância",
  "Deficiência Intelectual",
  "Transtorno de Linguagem (TDL)",
  "Transtorno Sensorial (TPS)",
  "Epilepsia",
  "Síndrome Genética",
  "Ansiedade",
  "Seletividade Alimentar Severa",
  "Outro",
];

const METODOS_CAA = ["PECS", "Prancha de comunicação", "Tablet/App (ex: Livox)", "Gestos/Sinais (Libras adaptada)", "Outro", "Não utiliza"];

const STATUS_LIST = [
  { value: "agendado", label: "Agendado", color: "#2563eb", bg: "#dbeafe", icon: "📅" },
  { value: "realizado", label: "Realizado", color: "#16a34a", bg: "#dcfce7", icon: "✅" },
  { value: "falta", label: "Falta", color: "#dc2626", bg: "#fee2e2", icon: "❌" },
  { value: "cancelado", label: "Cancelado", color: "#7c3aed", bg: "#f3e8ff", icon: "🚫" },
  { value: "remarcado", label: "Remarcado", color: "#ca8a04", bg: "#fef9c3", icon: "🔄" },
];
const statusOf = (v) => STATUS_LIST.find((s) => s.value === v) || STATUS_LIST[0];

const ENGAJAMENTO = ["Excelente", "Bom", "Regular", "Baixo", "Muito baixo"];
const REGULACAO = ["Regulado", "Pouco desregulado", "Desregulado", "Crise/Meltdown"];

const COLORS = {
  primary: "#2d6a4f",
  primaryLight: "#40916c",
  primaryBg: "#f0faf4",
  accent: "#e07a1e",
  accentBg: "#fef3e2",
  surface: "#ffffff",
  surfaceAlt: "#f8faf9",
  text: "#1b2e25",
  textMuted: "#5f7a6a",
  border: "#d4e4db",
  borderLight: "#e8f0ec",
};

// ── Styles ───────────────────────────────────────────────
const font = `'Nunito', 'Segoe UI', system-ui, sans-serif`;

const GlobalCSS = () => (
  <style>{`
    @import url('https://fonts.googleapis.com/css2?family=Nunito:wght@400;600;700;800;900&display=swap');
    * { box-sizing: border-box; margin: 0; padding: 0; }
    body { font-family: ${font}; background: ${COLORS.surfaceAlt}; color: ${COLORS.text}; }
    input, select, textarea { font-family: ${font}; }
    ::-webkit-scrollbar { width: 6px; }
    ::-webkit-scrollbar-thumb { background: ${COLORS.border}; border-radius: 9px; }
    @keyframes fadeIn { from { opacity: 0; transform: translateY(8px); } to { opacity: 1; transform: translateY(0); } }
    @keyframes slideUp { from { opacity: 0; transform: translateY(24px); } to { opacity: 1; transform: translateY(0); } }
    @keyframes pulse { 0%,100% { transform: scale(1); } 50% { transform: scale(1.04); } }
    .fade-in { animation: fadeIn .35s ease-out both; }
    .slide-up { animation: slideUp .4s ease-out both; }
    .card-hover:hover { transform: translateY(-2px); box-shadow: 0 8px 24px rgba(45,106,79,.12) !important; }
    input:focus, select:focus, textarea:focus { border-color: ${COLORS.primary} !important; outline: none; box-shadow: 0 0 0 3px rgba(45,106,79,.12); }
    button { font-family: ${font}; }
    .chip { display: inline-flex; align-items: center; padding: 4px 12px; border-radius: 999px; font-size: 12px; font-weight: 700; white-space: nowrap; }
  `}</style>
);

const inputBase = {
  width: "100%", padding: "10px 14px", border: `2px solid ${COLORS.border}`, borderRadius: 10,
  fontSize: 14, background: "#fff", transition: "all .2s",
};
const labelBase = { display: "block", fontSize: 12, fontWeight: 700, color: COLORS.textMuted, marginBottom: 4, textTransform: "uppercase", letterSpacing: ".5px" };

// ── Reusable Components ─────────────────────────────────
const Field = ({ label, children, style: s }) => (
  <div style={{ marginBottom: 14, ...s }}><label style={labelBase}>{label}</label>{children}</div>
);

const Btn = ({ children, onClick, variant = "primary", size = "md", style: s, ...rest }) => {
  const sizes = { sm: { padding: "6px 14px", fontSize: 12 }, md: { padding: "10px 20px", fontSize: 14 }, lg: { padding: "12px 28px", fontSize: 15 } };
  const variants = {
    primary: { background: COLORS.primary, color: "#fff" },
    accent: { background: COLORS.accent, color: "#fff" },
    secondary: { background: COLORS.borderLight, color: COLORS.text },
    danger: { background: "#fee2e2", color: "#dc2626" },
    ghost: { background: "transparent", color: COLORS.primary },
  };
  return (
    <button onClick={onClick} style={{
      border: "none", borderRadius: 10, fontWeight: 700, cursor: "pointer",
      display: "inline-flex", alignItems: "center", gap: 6, transition: "all .15s",
      ...sizes[size], ...variants[variant], ...s,
    }} {...rest}>{children}</button>
  );
};

const Badge = ({ status }) => {
  const s = statusOf(status);
  return <span className="chip" style={{ background: s.bg, color: s.color }}>{s.icon} {s.label}</span>;
};

const NivelBadge = ({ nivel }) => {
  if (!nivel) return null;
  const colors = { "Nível 1": { bg: "#dbeafe", color: "#2563eb" }, "Nível 2": { bg: "#fef3c7", color: "#b45309" }, "Nível 3": { bg: "#fee2e2", color: "#dc2626" } };
  const c = colors[nivel] || colors["Nível 1"];
  return <span className="chip" style={{ background: c.bg, color: c.color }}>{nivel}</span>;
};

const Modal = ({ open, onClose, title, children, width = 560 }) => {
  if (!open) return null;
  return (
    <div onClick={onClose} style={{ position: "fixed", inset: 0, background: "rgba(0,0,0,.5)", zIndex: 1000, display: "flex", alignItems: "center", justifyContent: "center", padding: 16, backdropFilter: "blur(5px)" }}>
      <div className="slide-up" onClick={(e) => e.stopPropagation()} style={{ background: "#fff", borderRadius: 20, width: "100%", maxWidth: width, maxHeight: "90vh", overflow: "auto", boxShadow: "0 24px 64px rgba(0,0,0,.2)" }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", padding: "20px 24px 14px", borderBottom: `1px solid ${COLORS.borderLight}`, position: "sticky", top: 0, background: "#fff", zIndex: 2, borderRadius: "20px 20px 0 0" }}>
          <h2 style={{ fontSize: 18, fontWeight: 800, color: COLORS.primary }}>{title}</h2>
          <button onClick={onClose} style={{ background: "none", border: "none", cursor: "pointer", color: "#999", padding: 4, fontSize: 20 }}>✕</button>
        </div>
        <div style={{ padding: "16px 24px 24px" }}>{children}</div>
      </div>
    </div>
  );
};

const MultiSelect = ({ options, value = [], onChange }) => (
  <div style={{ display: "flex", flexWrap: "wrap", gap: 6 }}>
    {options.map((opt) => {
      const sel = value.includes(opt);
      return (
        <button key={opt} onClick={() => onChange(sel ? value.filter((v) => v !== opt) : [...value, opt])}
          style={{
            padding: "5px 12px", borderRadius: 999, fontSize: 12, fontWeight: 600, cursor: "pointer",
            border: `2px solid ${sel ? COLORS.primary : COLORS.border}`,
            background: sel ? COLORS.primaryBg : "#fff",
            color: sel ? COLORS.primary : COLORS.textMuted,
            transition: "all .15s",
          }}>
          {sel ? "✓ " : ""}{opt}
        </button>
      );
    })}
  </div>
);

const EmptyState = ({ icon, text }) => (
  <div style={{ textAlign: "center", padding: "48px 20px", color: COLORS.textMuted }}>
    <div style={{ fontSize: 48, marginBottom: 12 }}>{icon}</div>
    <p style={{ fontSize: 15 }}>{text}</p>
  </div>
);

const StatCard = ({ icon, label, value, color, bg }) => (
  <div className="card-hover" style={{ background: bg || COLORS.surface, borderRadius: 16, padding: "18px 20px", border: `1px solid ${COLORS.borderLight}`, transition: "all .2s", cursor: "default" }}>
    <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
      <span style={{ fontSize: 28 }}>{icon}</span>
      <div>
        <div style={{ fontSize: 24, fontWeight: 900, color: color || COLORS.text }}>{value}</div>
        <div style={{ fontSize: 12, fontWeight: 600, color: COLORS.textMuted, textTransform: "uppercase", letterSpacing: ".3px" }}>{label}</div>
      </div>
    </div>
  </div>
);

// ══════════════════════════════════════════════════════════
// FORMS
// ══════════════════════════════════════════════════════════

const PatientForm = ({ patient, onSave, onCancel }) => {
  const [f, setF] = useState({
    name: "", birthDate: "", guardianName: "", guardianPhone: "", email: "",
    nivelSuporte: "", diagnosisAge: "", diagnosisDate: "",
    comorbidades: [], areasIntervencao: [], metodoCAA: "",
    convenio: "", notes: "",
    ...(patient || {}),
  });
  const set = (k, v) => setF({ ...f, [k]: v });

  return (
    <div>
      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "0 14px" }}>
        <Field label="Nome do paciente *" style={{ gridColumn: "1/-1" }}>
          <input style={inputBase} value={f.name} onChange={(e) => set("name", e.target.value)} placeholder="Nome completo" />
        </Field>
        <Field label="Data de nascimento">
          <input type="date" style={inputBase} value={f.birthDate} onChange={(e) => set("birthDate", e.target.value)} />
        </Field>
        <Field label="Nível de suporte (DSM-5) *">
          <select style={inputBase} value={f.nivelSuporte} onChange={(e) => set("nivelSuporte", e.target.value)}>
            <option value="">Selecione</option>
            {NIVEIS_SUPORTE.map((n) => <option key={n} value={n}>{n}</option>)}
          </select>
        </Field>
        <Field label="Idade ao diagnóstico">
          <input style={inputBase} value={f.diagnosisAge} onChange={(e) => set("diagnosisAge", e.target.value)} placeholder="Ex: 2 anos e 6 meses" />
        </Field>
        <Field label="Data do diagnóstico">
          <input type="date" style={inputBase} value={f.diagnosisDate} onChange={(e) => set("diagnosisDate", e.target.value)} />
        </Field>
        <Field label="Responsável">
          <input style={inputBase} value={f.guardianName} onChange={(e) => set("guardianName", e.target.value)} placeholder="Nome do responsável" />
        </Field>
        <Field label="Telefone">
          <input style={inputBase} value={f.guardianPhone} onChange={(e) => set("guardianPhone", e.target.value)} placeholder="(00) 00000-0000" />
        </Field>
        <Field label="E-mail">
          <input style={inputBase} value={f.email} onChange={(e) => set("email", e.target.value)} placeholder="email@exemplo.com" />
        </Field>
        <Field label="Convênio / Particular">
          <input style={inputBase} value={f.convenio} onChange={(e) => set("convenio", e.target.value)} placeholder="Ex: Unimed, Particular" />
        </Field>
      </div>
      <Field label="Comorbidades associadas">
        <MultiSelect options={COMORBIDADES} value={f.comorbidades} onChange={(v) => set("comorbidades", v)} />
      </Field>
      <Field label="Áreas de intervenção fonoaudiológica *">
        <MultiSelect options={AREAS_FONO_TEA} value={f.areasIntervencao} onChange={(v) => set("areasIntervencao", v)} />
      </Field>
      <Field label="Método de CAA utilizado">
        <select style={inputBase} value={f.metodoCAA} onChange={(e) => set("metodoCAA", e.target.value)}>
          <option value="">Selecione</option>
          {METODOS_CAA.map((m) => <option key={m} value={m}>{m}</option>)}
        </select>
      </Field>
      <Field label="Observações gerais">
        <textarea style={{ ...inputBase, minHeight: 64, resize: "vertical" }} value={f.notes} onChange={(e) => set("notes", e.target.value)} placeholder="Interesses restritos, hipersensibilidades, estratégias que funcionam..." />
      </Field>
      <div style={{ display: "flex", gap: 10, justifyContent: "flex-end", marginTop: 8 }}>
        <Btn variant="secondary" onClick={onCancel}>Cancelar</Btn>
        <Btn onClick={() => f.name.trim() && onSave(f)}>{patient?.id ? "Salvar alterações" : "Cadastrar paciente"}</Btn>
      </div>
    </div>
  );
};

const ApptForm = ({ appt, patients, professionals = [], onSave, onCancel }) => {
  const [f, setF] = useState({
    patientId: "", date: today(), time: "", duration: "30",
    status: "agendado", profissionalId: "", areasTrabalho: [], objetivoSessao: "",
    engajamento: "", regulacao: "",
    usouCAA: false, tipoCAA: "",
    comportamentos: "", evolucao: "", proxPassos: "",
    ...(appt || {}),
  });
  const set = (k, v) => setF({ ...f, [k]: v });
  const pat = patients.find((p) => p.id === f.patientId);

  return (
    <div>
      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "0 14px" }}>
        <Field label="Paciente *" style={{ gridColumn: "1/-1" }}>
          <select style={inputBase} value={f.patientId} onChange={(e) => set("patientId", e.target.value)}>
            <option value="">Selecione o paciente</option>
            {patients.sort((a, b) => a.name.localeCompare(b.name)).map((p) => (
              <option key={p.id} value={p.id}>{p.name} {p.nivelSuporte ? `(${p.nivelSuporte})` : ""}</option>
            ))}
          </select>
        </Field>
        <Field label="Data *">
          <input type="date" style={inputBase} value={f.date} onChange={(e) => set("date", e.target.value)} />
        </Field>
        <Field label="Horário">
          <input type="time" style={inputBase} value={f.time} onChange={(e) => set("time", e.target.value)} />
        </Field>
        <Field label="Duração (min)">
          <select style={inputBase} value={f.duration} onChange={(e) => set("duration", e.target.value)}>
            {["20","30","40","45","50","60"].map((d) => <option key={d} value={d}>{d} minutos</option>)}
          </select>
        </Field>
        <Field label="Status *">
          <select style={inputBase} value={f.status} onChange={(e) => set("status", e.target.value)}>
            {STATUS_LIST.map((s) => <option key={s.value} value={s.value}>{s.icon} {s.label}</option>)}
          </select>
        </Field>
        {professionals.length > 0 && (
          <Field label="Profissional responsável" style={{ gridColumn: "1/-1" }}>
            <select style={inputBase} value={f.profissionalId} onChange={(e) => set("profissionalId", e.target.value)}>
              <option value="">Selecione o profissional</option>
              {[...professionals].sort((a, b) => a.name.localeCompare(b.name)).map((pr) => (
                <option key={pr.id} value={pr.id}>{pr.name}{pr.crfa ? ` — CRFa ${pr.crfa}` : ""}</option>
              ))}
            </select>
          </Field>
        )}
      </div>

      <Field label="Áreas trabalhadas na sessão">
        <MultiSelect options={AREAS_FONO_TEA} value={f.areasTrabalho} onChange={(v) => set("areasTrabalho", v)} />
      </Field>
      <Field label="Objetivo da sessão">
        <input style={inputBase} value={f.objetivoSessao} onChange={(e) => set("objetivoSessao", e.target.value)} placeholder="Ex: Aumentar uso de PECS para pedidos" />
      </Field>

      {f.status === "realizado" && (
        <>
          <div style={{ background: COLORS.primaryBg, borderRadius: 14, padding: 16, marginBottom: 14, border: `1px solid ${COLORS.border}` }}>
            <div style={{ fontSize: 13, fontWeight: 800, color: COLORS.primary, marginBottom: 10, textTransform: "uppercase", letterSpacing: ".5px" }}>📋 Registro da sessão</div>
            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "0 14px" }}>
              <Field label="Engajamento">
                <select style={inputBase} value={f.engajamento} onChange={(e) => set("engajamento", e.target.value)}>
                  <option value="">Selecione</option>
                  {ENGAJAMENTO.map((e) => <option key={e} value={e}>{e}</option>)}
                </select>
              </Field>
              <Field label="Regulação emocional">
                <select style={inputBase} value={f.regulacao} onChange={(e) => set("regulacao", e.target.value)}>
                  <option value="">Selecione</option>
                  {REGULACAO.map((r) => <option key={r} value={r}>{r}</option>)}
                </select>
              </Field>
            </div>
            <div style={{ display: "flex", alignItems: "center", gap: 10, marginBottom: 10 }}>
              <label style={{ display: "flex", alignItems: "center", gap: 6, cursor: "pointer", fontSize: 13, fontWeight: 600 }}>
                <input type="checkbox" checked={f.usouCAA} onChange={(e) => set("usouCAA", e.target.checked)} />
                Utilizou CAA nesta sessão
              </label>
              {f.usouCAA && (
                <input style={{ ...inputBase, width: 220 }} value={f.tipoCAA} onChange={(e) => set("tipoCAA", e.target.value)} placeholder="Qual recurso/método?" />
              )}
            </div>
            <Field label="Comportamentos observados">
              <textarea style={{ ...inputBase, minHeight: 56, resize: "vertical" }} value={f.comportamentos} onChange={(e) => set("comportamentos", e.target.value)} placeholder="Estereotipias, ecolalias, contato visual, iniciativas comunicativas..." />
            </Field>
            <Field label="Evolução / resposta à atividade">
              <textarea style={{ ...inputBase, minHeight: 56, resize: "vertical" }} value={f.evolucao} onChange={(e) => set("evolucao", e.target.value)} placeholder="O que funcionou? O que precisa ser ajustado?" />
            </Field>
            <Field label="Próximos passos / encaminhamentos">
              <textarea style={{ ...inputBase, minHeight: 48, resize: "vertical" }} value={f.proxPassos} onChange={(e) => set("proxPassos", e.target.value)} placeholder="Metas para próxima sessão, orientações para família..." />
            </Field>
          </div>
        </>
      )}

      <div style={{ display: "flex", gap: 10, justifyContent: "flex-end", marginTop: 8 }}>
        <Btn variant="secondary" onClick={onCancel}>Cancelar</Btn>
        <Btn onClick={() => f.patientId && f.date && onSave(f)}>{appt?.id ? "Salvar" : "Registrar atendimento"}</Btn>
      </div>
    </div>
  );
};

const ProfessionalForm = ({ prof, onSave, onCancel }) => {
  const [f, setF] = useState({ name: "", crfa: "", email: "", phone: "", ...(prof || {}) });
  const set = (k, v) => setF({ ...f, [k]: v });
  return (
    <div>
      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "0 14px" }}>
        <Field label="Nome do profissional *" style={{ gridColumn: "1/-1" }}>
          <input style={inputBase} value={f.name} onChange={(e) => set("name", e.target.value)} placeholder="Nome completo" />
        </Field>
        <Field label="CRFa">
          <input style={inputBase} value={f.crfa} onChange={(e) => set("crfa", e.target.value)} placeholder="Ex: 2-12345" />
        </Field>
        <Field label="Telefone">
          <input style={inputBase} value={f.phone} onChange={(e) => set("phone", e.target.value)} placeholder="(00) 00000-0000" />
        </Field>
        <Field label="E-mail" style={{ gridColumn: "1/-1" }}>
          <input style={inputBase} value={f.email} onChange={(e) => set("email", e.target.value)} placeholder="email@exemplo.com" />
        </Field>
      </div>
      <div style={{ display: "flex", gap: 10, justifyContent: "flex-end", marginTop: 8 }}>
        <Btn variant="secondary" onClick={onCancel}>Cancelar</Btn>
        <Btn onClick={() => f.name.trim() && onSave(f)}>{prof?.id ? "Salvar alterações" : "Adicionar profissional"}</Btn>
      </div>
    </div>
  );
};

// ══════════════════════════════════════════════════════════
// MAIN APP
// ══════════════════════════════════════════════════════════

export default function App() {
  const [loading, setLoading] = useState(true);
  const [patients, setPatients] = useState([]);
  const [appts, setAppts] = useState([]);
  const [tab, setTab] = useState("home");
  const [modalPat, setModalPat] = useState(null);
  const [modalAppt, setModalAppt] = useState(null);
  const [viewPat, setViewPat] = useState(null);
  const [search, setSearch] = useState("");
  const [fStatus, setFStatus] = useState("todos");
  const [fMonth, setFMonth] = useState("");
  const [fPatient, setFPatient] = useState("");
  const [professionals, setProfessionals] = useState([]);
  const [modalProfList, setModalProfList] = useState(false);
  const [modalProf, setModalProf] = useState(null);

  useEffect(() => {
    (async () => {
      setPatients(await load(KEYS.patients, []));
      setAppts(await load(KEYS.appointments, []));
      setProfessionals(await load(KEYS.professionals, []));
      setLoading(false);
    })();
  }, []);

  const updP = (p) => { setPatients(p); save(KEYS.patients, p); };
  const updA = (a) => { setAppts(a); save(KEYS.appointments, a); };
  const updProf = (pr) => { setProfessionals(pr); save(KEYS.professionals, pr); };

  const savePat = (d) => {
    if (d.id) updP(patients.map((p) => (p.id === d.id ? d : p)));
    else updP([...patients, { ...d, id: uid(), createdAt: today() }]);
    setModalPat(null);
  };
  const delPat = (id) => {
    if (confirm("Excluir paciente e todos os atendimentos?")) {
      updP(patients.filter((p) => p.id !== id));
      updA(appts.filter((a) => a.patientId !== id));
      setViewPat(null);
    }
  };
  const saveAppt = (d) => {
    if (d.id) updA(appts.map((a) => (a.id === d.id ? d : a)));
    else updA([...appts, { ...d, id: uid() }]);
    setModalAppt(null);
  };
  const delAppt = (id) => {
    if (confirm("Excluir atendimento?")) updA(appts.filter((a) => a.id !== id));
  };
  const saveProf = (d) => {
    if (d.id) updProf(professionals.map((pr) => (pr.id === d.id ? d : pr)));
    else updProf([...professionals, { ...d, id: uid() }]);
    setModalProf(null);
  };
  const delProf = (id) => {
    if (confirm("Excluir profissional?")) updProf(professionals.filter((pr) => pr.id !== id));
  };

  const patName = useCallback((id) => patients.find((p) => p.id === id)?.name || "—", [patients]);
  const profName = useCallback((id) => professionals.find((pr) => pr.id === id)?.name || "—", [professionals]);

  const printRealized = (patientFilter) => {
    const list = appts
      .filter((a) => a.status === "realizado")
      .filter((a) => !patientFilter || a.patientId === patientFilter)
      .filter((a) => !fMonth || a.date?.startsWith(fMonth))
      .sort((a, b) => (a.date + (a.time || "")).localeCompare(b.date + (b.time || "")));
    if (list.length === 0) { alert("Nenhuma sessão realizada encontrada com os filtros atuais."); return; }
    const patLabel = patientFilter ? patients.find(p => p.id === patientFilter)?.name : null;
    const html = `<!DOCTYPE html><html lang="pt-BR"><head>
      <meta charset="UTF-8"><title>Relatório de Sessões — FonoTEA</title>
      <style>
        body{font-family:'Segoe UI',Arial,sans-serif;font-size:13px;color:#1b2e25;margin:0;padding:24px;}
        h1{font-size:20px;color:#2d6a4f;margin:0 0 2px;}
        .subtitle{font-size:12px;color:#5f7a6a;margin-bottom:24px;}
        .session{border:1px solid #d4e4db;border-radius:10px;padding:16px;margin-bottom:16px;page-break-inside:avoid;}
        .session-header{display:flex;justify-content:space-between;align-items:flex-start;margin-bottom:10px;border-bottom:1px solid #e8f0ec;padding-bottom:8px;}
        .patient-name{font-size:15px;font-weight:700;color:#2d6a4f;}
        .nivel{display:inline-block;padding:2px 10px;border-radius:99px;font-size:11px;font-weight:700;margin-left:8px;}
        .nivel-1{background:#dbeafe;color:#2563eb;} .nivel-2{background:#fef3c7;color:#b45309;} .nivel-3{background:#fee2e2;color:#dc2626;}
        .session-meta{font-size:12px;color:#5f7a6a;text-align:right;line-height:1.6;}
        .section{margin-bottom:8px;}
        .label{font-size:11px;font-weight:700;color:#5f7a6a;text-transform:uppercase;letter-spacing:.4px;margin-bottom:2px;}
        .value{font-size:13px;color:#1b2e25;}
        .chips{display:flex;flex-wrap:wrap;gap:4px;margin-top:4px;}
        .chip{display:inline-block;padding:2px 10px;border-radius:99px;font-size:11px;font-weight:600;background:#f0faf4;color:#2d6a4f;border:1px solid #d4e4db;}
        .grid2{display:grid;grid-template-columns:1fr 1fr;gap:8px;margin-bottom:8px;}
        .footer{text-align:center;font-size:11px;color:#aaa;margin-top:32px;border-top:1px solid #e8f0ec;padding-top:12px;}
        @media print{body{padding:16px;}}
      </style>
    </head><body>
      <h1>🧩 FonoTEA — Sessões Realizadas</h1>
      <div class="subtitle">Emitido em ${fmtDate(today())} · ${list.length} sessão(ões)${patLabel ? ` · Paciente: ${patLabel}` : ""}${fMonth ? ` · ${fMonth.slice(5,7)}/${fMonth.slice(0,4)}` : ""}</div>
      ${list.map((a) => {
        const pat = patients.find((p) => p.id === a.patientId);
        const prof = professionals.find((pr) => pr.id === a.profissionalId);
        const nivelClass = pat?.nivelSuporte === "Nível 1" ? "nivel-1" : pat?.nivelSuporte === "Nível 2" ? "nivel-2" : "nivel-3";
        return `<div class="session">
          <div class="session-header">
            <div>
              <span class="patient-name">${pat?.name || "—"}</span>
              ${pat?.nivelSuporte ? `<span class="nivel ${nivelClass}">${pat.nivelSuporte}</span>` : ""}
            </div>
            <div class="session-meta">
              📅 ${fmtDate(a.date)}${a.time ? ` às ${a.time}` : ""} · ⏱️ ${a.duration || 30}min<br>
              ${prof ? `👩‍⚕️ ${prof.name}${prof.crfa ? ` — CRFa ${prof.crfa}` : ""}` : ""}
            </div>
          </div>
          ${a.objetivoSessao ? `<div class="section"><div class="label">Objetivo da sessão</div><div class="value">${a.objetivoSessao}</div></div>` : ""}
          ${(a.areasTrabalho || []).length ? `<div class="section"><div class="label">Áreas trabalhadas</div><div class="chips">${a.areasTrabalho.map(ar => `<span class="chip">${ar}</span>`).join("")}</div></div>` : ""}
          <div class="grid2">
            ${a.engajamento ? `<div class="section"><div class="label">Engajamento</div><div class="value">${a.engajamento}</div></div>` : ""}
            ${a.regulacao ? `<div class="section"><div class="label">Regulação emocional</div><div class="value">${a.regulacao}</div></div>` : ""}
          </div>
          ${a.usouCAA ? `<div class="section"><div class="label">CAA utilizada</div><div class="value">Sim${a.tipoCAA ? ` — ${a.tipoCAA}` : ""}</div></div>` : ""}
          ${a.comportamentos ? `<div class="section"><div class="label">Comportamentos observados</div><div class="value">${a.comportamentos}</div></div>` : ""}
          ${a.evolucao ? `<div class="section"><div class="label">Evolução / resposta à atividade</div><div class="value">${a.evolucao}</div></div>` : ""}
          ${a.proxPassos ? `<div class="section"><div class="label">Próximos passos / encaminhamentos</div><div class="value">${a.proxPassos}</div></div>` : ""}
        </div>`;
      }).join("")}
      <div class="footer">FonoTEA — Sistema de Controle de Atendimentos · Fonoaudiologia & TEA</div>
    </body></html>`;
    const win = window.open("", "_blank", "width=920,height=720");
    win.document.write(html);
    win.document.close();
    setTimeout(() => win.print(), 600);
  };

  // ── Filtered appointments ─────────────────────────────
  const filteredAppts = useMemo(() => {
    let list = [...appts];
    if (fStatus !== "todos") list = list.filter((a) => a.status === fStatus);
    if (fMonth) list = list.filter((a) => a.date?.startsWith(fMonth));
    if (fPatient) list = list.filter((a) => a.patientId === fPatient);
    list.sort((a, b) => (b.date + b.time).localeCompare(a.date + a.time));
    return list;
  }, [appts, fStatus, fMonth, fPatient]);

  const filteredPats = useMemo(() => {
    if (!search.trim()) return [...patients].sort((a, b) => a.name.localeCompare(b.name));
    const q = search.toLowerCase();
    return patients.filter((p) => p.name.toLowerCase().includes(q) || p.guardianName?.toLowerCase().includes(q)).sort((a, b) => a.name.localeCompare(b.name));
  }, [patients, search]);

  // ── Stats ─────────────────────────────────────────────
  const stats = useMemo(() => {
    const thisMonth = today().slice(0, 7);
    const monthAppts = appts.filter((a) => a.date?.startsWith(thisMonth));
    const realized = monthAppts.filter((a) => a.status === "realizado");
    const faltas = monthAppts.filter((a) => a.status === "falta");
    const todayAppts = appts.filter((a) => a.date === today());
    return {
      totalPats: patients.length,
      monthTotal: monthAppts.length,
      monthRealized: realized.length,
      monthFaltas: faltas.length,
      todayCount: todayAppts.length,
      freqRate: monthAppts.length ? Math.round((realized.length / monthAppts.length) * 100) : 0,
      nivel1: patients.filter((p) => p.nivelSuporte === "Nível 1").length,
      nivel2: patients.filter((p) => p.nivelSuporte === "Nível 2").length,
      nivel3: patients.filter((p) => p.nivelSuporte === "Nível 3").length,
      usaCAA: patients.filter((p) => p.metodoCAA && p.metodoCAA !== "Não utiliza").length,
    };
  }, [patients, appts]);

  // ── Report data ───────────────────────────────────────
  const reportData = useMemo(() => {
    const areasCount = {};
    const engCount = {};
    const regCount = {};
    const caaCount = { sim: 0, nao: 0 };
    const patSessions = {};

    appts.filter((a) => a.status === "realizado").forEach((a) => {
      (a.areasTrabalho || []).forEach((ar) => { areasCount[ar] = (areasCount[ar] || 0) + 1; });
      if (a.engajamento) engCount[a.engajamento] = (engCount[a.engajamento] || 0) + 1;
      if (a.regulacao) regCount[a.regulacao] = (regCount[a.regulacao] || 0) + 1;
      if (a.usouCAA) caaCount.sim++; else caaCount.nao++;
      patSessions[a.patientId] = (patSessions[a.patientId] || 0) + 1;
    });

    return { areasCount, engCount, regCount, caaCount, patSessions };
  }, [appts]);

  // ── Nav ───────────────────────────────────────────────
  const tabs = [
    { id: "home", label: "Início", icon: "🏠" },
    { id: "patients", label: "Pacientes", icon: "👤" },
    { id: "appointments", label: "Atendimentos", icon: "📋" },
    { id: "reports", label: "Relatórios", icon: "📊" },
  ];

  if (loading) return (
    <div style={{ display: "flex", alignItems: "center", justifyContent: "center", height: "100vh", fontFamily: font }}>
      <div style={{ textAlign: "center" }}>
        <div style={{ fontSize: 48, marginBottom: 12 }}>🧩</div>
        <div style={{ fontSize: 16, fontWeight: 700, color: COLORS.primary }}>Carregando...</div>
      </div>
    </div>
  );

  // ══════════════════════════════════════════════════════
  // RENDER
  // ══════════════════════════════════════════════════════
  return (
    <div style={{ fontFamily: font, background: COLORS.surfaceAlt, minHeight: "100vh" }}>
      <GlobalCSS />

      {/* ── Header ─────────────────────────────────── */}
      <header style={{
        background: `linear-gradient(135deg, ${COLORS.primary} 0%, #1b4332 100%)`,
        color: "#fff", padding: "16px 24px",
        boxShadow: "0 4px 20px rgba(27,67,50,.25)",
      }}>
        <div style={{ maxWidth: 960, margin: "0 auto", display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 10 }}>
          <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
            <span style={{ fontSize: 28 }}>🧩</span>
            <div>
              <h1 style={{ fontSize: 19, fontWeight: 900, margin: 0, letterSpacing: "-.3px" }}>FonoTEA</h1>
              <p style={{ fontSize: 11, opacity: .8, margin: 0, fontWeight: 600 }}>Controle de Atendimentos — Fonoaudiologia & TEA</p>
            </div>
          </div>
          <div style={{ display: "flex", gap: 4, alignItems: "center" }}>
            {tabs.map((t) => (
              <button key={t.id} onClick={() => setTab(t.id)} style={{
                padding: "8px 14px", borderRadius: 10, border: "none", cursor: "pointer",
                background: tab === t.id ? "rgba(255,255,255,.2)" : "transparent",
                color: "#fff", fontWeight: 700, fontSize: 13, fontFamily: font,
                transition: "all .15s",
              }}>
                <span style={{ marginRight: 4 }}>{t.icon}</span> {t.label}
              </button>
            ))}
            <div style={{ width: 1, height: 20, background: "rgba(255,255,255,.3)", margin: "0 4px" }} />
            <button onClick={() => setModalProfList(true)} style={{
              padding: "8px 12px", borderRadius: 10, border: "none", cursor: "pointer",
              background: "rgba(255,255,255,.15)", color: "#fff", fontWeight: 700, fontSize: 12, fontFamily: font,
              transition: "all .15s",
            }}>⚕️ Profissionais</button>
          </div>
        </div>
      </header>

      <main style={{ maxWidth: 960, margin: "0 auto", padding: "20px 16px 80px" }}>

        {/* ═══ HOME ════════════════════════════════════ */}
        {tab === "home" && (
          <div className="fade-in">
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 20, flexWrap: "wrap", gap: 10 }}>
              <div>
                <h2 style={{ fontSize: 22, fontWeight: 900, color: COLORS.text }}>Painel Geral</h2>
                <p style={{ fontSize: 13, color: COLORS.textMuted }}>{fmtDate(today())} — Visão rápida dos seus atendimentos</p>
              </div>
              <div style={{ display: "flex", gap: 8 }}>
                <Btn variant="accent" onClick={() => setModalPat({})} size="sm">+ Paciente</Btn>
                <Btn onClick={() => setModalAppt({})} size="sm">+ Atendimento</Btn>
              </div>
            </div>

            <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(175px, 1fr))", gap: 12, marginBottom: 24 }}>
              <StatCard icon="👤" label="Pacientes" value={stats.totalPats} />
              <StatCard icon="📅" label="Hoje" value={stats.todayCount} color={COLORS.accent} bg={COLORS.accentBg} />
              <StatCard icon="✅" label="Realizados (mês)" value={stats.monthRealized} color="#16a34a" bg="#dcfce7" />
              <StatCard icon="❌" label="Faltas (mês)" value={stats.monthFaltas} color="#dc2626" bg="#fee2e2" />
              <StatCard icon="📈" label="Frequência (mês)" value={`${stats.freqRate}%`} color={COLORS.primary} bg={COLORS.primaryBg} />
            </div>

            {/* Nível de suporte breakdown */}
            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12, marginBottom: 24 }}>
              <div style={{ background: "#fff", borderRadius: 16, padding: 20, border: `1px solid ${COLORS.borderLight}` }}>
                <h3 style={{ fontSize: 14, fontWeight: 800, color: COLORS.primary, marginBottom: 12, textTransform: "uppercase", letterSpacing: ".4px" }}>🧩 Pacientes por Nível de Suporte</h3>
                {NIVEIS_SUPORTE.map((n, i) => {
                  const count = [stats.nivel1, stats.nivel2, stats.nivel3][i];
                  const pct = stats.totalPats ? (count / stats.totalPats) * 100 : 0;
                  const colors = ["#2563eb", "#b45309", "#dc2626"];
                  return (
                    <div key={n} style={{ marginBottom: 10 }}>
                      <div style={{ display: "flex", justifyContent: "space-between", fontSize: 13, fontWeight: 700, marginBottom: 4 }}>
                        <span>{n}</span><span>{count}</span>
                      </div>
                      <div style={{ height: 8, borderRadius: 99, background: "#f0f0f0" }}>
                        <div style={{ height: "100%", borderRadius: 99, width: `${pct}%`, background: colors[i], transition: "width .5s ease" }} />
                      </div>
                    </div>
                  );
                })}
              </div>
              <div style={{ background: "#fff", borderRadius: 16, padding: 20, border: `1px solid ${COLORS.borderLight}` }}>
                <h3 style={{ fontSize: 14, fontWeight: 800, color: COLORS.primary, marginBottom: 12, textTransform: "uppercase", letterSpacing: ".4px" }}>💬 Uso de CAA</h3>
                <div style={{ display: "flex", alignItems: "center", gap: 20, marginTop: 16 }}>
                  <div style={{ fontSize: 40, fontWeight: 900, color: COLORS.primary }}>{stats.usaCAA}</div>
                  <div>
                    <div style={{ fontSize: 14, fontWeight: 700 }}>pacientes utilizam CAA</div>
                    <div style={{ fontSize: 12, color: COLORS.textMuted }}>de {stats.totalPats} cadastrados</div>
                  </div>
                </div>
                {stats.totalPats > 0 && (
                  <div style={{ marginTop: 14 }}>
                    <div style={{ height: 10, borderRadius: 99, background: "#f0f0f0" }}>
                      <div style={{ height: "100%", borderRadius: 99, width: `${(stats.usaCAA / stats.totalPats) * 100}%`, background: COLORS.accent, transition: "width .5s" }} />
                    </div>
                    <div style={{ fontSize: 12, color: COLORS.textMuted, marginTop: 4 }}>{Math.round((stats.usaCAA / stats.totalPats) * 100)}% do total</div>
                  </div>
                )}
              </div>
            </div>

            {/* Today's appointments */}
            <div style={{ background: "#fff", borderRadius: 16, padding: 20, border: `1px solid ${COLORS.borderLight}` }}>
              <h3 style={{ fontSize: 14, fontWeight: 800, color: COLORS.primary, marginBottom: 12, textTransform: "uppercase" }}>📋 Atendimentos de Hoje</h3>
              {appts.filter((a) => a.date === today()).sort((a, b) => (a.time || "").localeCompare(b.time || "")).length === 0 ? (
                <p style={{ fontSize: 13, color: COLORS.textMuted, textAlign: "center", padding: 20 }}>Nenhum atendimento agendado para hoje</p>
              ) : (
                appts.filter((a) => a.date === today()).sort((a, b) => (a.time || "").localeCompare(b.time || "")).map((a) => {
                  const pat = patients.find((p) => p.id === a.patientId);
                  return (
                    <div key={a.id} onClick={() => setModalAppt(a)} style={{
                      display: "flex", justifyContent: "space-between", alignItems: "center", padding: "10px 14px",
                      borderRadius: 10, marginBottom: 6, cursor: "pointer", background: COLORS.surfaceAlt,
                      border: `1px solid ${COLORS.borderLight}`, transition: "all .15s",
                    }}>
                      <div>
                        <span style={{ fontWeight: 800, fontSize: 14 }}>{a.time || "—"}</span>
                        <span style={{ marginLeft: 10, fontWeight: 600, fontSize: 14 }}>{pat?.name || "—"}</span>
                        {pat?.nivelSuporte && <span style={{ marginLeft: 6 }}><NivelBadge nivel={pat.nivelSuporte} /></span>}
                        {a.profissionalId && <span style={{ fontSize: 12, color: COLORS.textMuted, marginLeft: 8 }}>⚕️ {profName(a.profissionalId)}</span>}
                      </div>
                      <Badge status={a.status} />
                    </div>
                  );
                })
              )}
            </div>
          </div>
        )}

        {/* ═══ PACIENTES ══════════════════════════════ */}
        {tab === "patients" && (
          <div className="fade-in">
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 16, flexWrap: "wrap", gap: 10 }}>
              <h2 style={{ fontSize: 22, fontWeight: 900 }}>Pacientes ({patients.length})</h2>
              <Btn variant="accent" onClick={() => setModalPat({})}>+ Novo Paciente</Btn>
            </div>
            <div style={{ marginBottom: 16 }}>
              <input style={{ ...inputBase, maxWidth: 360 }} placeholder="🔍 Buscar por nome ou responsável..." value={search} onChange={(e) => setSearch(e.target.value)} />
            </div>
            {filteredPats.length === 0 ? (
              <EmptyState icon="👤" text="Nenhum paciente cadastrado ainda. Clique em '+ Novo Paciente' para começar." />
            ) : (
              <div style={{ display: "grid", gap: 10 }}>
                {filteredPats.map((p) => {
                  const patAppts = appts.filter((a) => a.patientId === p.id);
                  const realized = patAppts.filter((a) => a.status === "realizado").length;
                  return (
                    <div key={p.id} className="card-hover" onClick={() => setViewPat(p)} style={{
                      background: "#fff", borderRadius: 14, padding: "16px 20px", cursor: "pointer",
                      border: `1px solid ${COLORS.borderLight}`, transition: "all .2s",
                      display: "grid", gridTemplateColumns: "1fr auto", alignItems: "center", gap: 12,
                    }}>
                      <div>
                        <div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
                          <span style={{ fontWeight: 800, fontSize: 15 }}>{p.name}</span>
                          <NivelBadge nivel={p.nivelSuporte} />
                          {p.metodoCAA && p.metodoCAA !== "Não utiliza" && (
                            <span className="chip" style={{ background: COLORS.accentBg, color: COLORS.accent }}>💬 CAA</span>
                          )}
                        </div>
                        <div style={{ fontSize: 12, color: COLORS.textMuted, marginTop: 4, display: "flex", gap: 16, flexWrap: "wrap" }}>
                          {p.birthDate && <span>📅 {age(p.birthDate)}</span>}
                          {p.guardianName && <span>👨‍👩‍👦 {p.guardianName}</span>}
                          <span>✅ {realized} sessões realizadas</span>
                        </div>
                        {(p.areasIntervencao || []).length > 0 && (
                          <div style={{ display: "flex", gap: 4, flexWrap: "wrap", marginTop: 6 }}>
                            {p.areasIntervencao.slice(0, 3).map((a) => (
                              <span key={a} style={{ fontSize: 11, padding: "2px 8px", borderRadius: 99, background: COLORS.primaryBg, color: COLORS.primary, fontWeight: 600 }}>{a}</span>
                            ))}
                            {p.areasIntervencao.length > 3 && <span style={{ fontSize: 11, color: COLORS.textMuted }}>+{p.areasIntervencao.length - 3}</span>}
                          </div>
                        )}
                      </div>
                      <div style={{ display: "flex", gap: 6 }}>
                        <Btn size="sm" variant="ghost" onClick={(e) => { e.stopPropagation(); setModalPat(p); }}>✏️</Btn>
                        <Btn size="sm" variant="ghost" onClick={(e) => { e.stopPropagation(); delPat(p.id); }} style={{ color: "#dc2626" }}>🗑️</Btn>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {/* ═══ ATENDIMENTOS ═══════════════════════════ */}
        {tab === "appointments" && (
          <div className="fade-in">
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 16, flexWrap: "wrap", gap: 10 }}>
              <h2 style={{ fontSize: 22, fontWeight: 900 }}>Atendimentos ({filteredAppts.length})</h2>
              <Btn onClick={() => setModalAppt({})}>+ Novo Atendimento</Btn>
            </div>

            {/* Filters */}
            <div style={{ display: "flex", gap: 10, marginBottom: 16, flexWrap: "wrap" }}>
              <select style={{ ...inputBase, width: "auto", minWidth: 130 }} value={fStatus} onChange={(e) => setFStatus(e.target.value)}>
                <option value="todos">Todos os status</option>
                {STATUS_LIST.map((s) => <option key={s.value} value={s.value}>{s.icon} {s.label}</option>)}
              </select>
              <input type="month" style={{ ...inputBase, width: "auto" }} value={fMonth} onChange={(e) => setFMonth(e.target.value)} />
              <select style={{ ...inputBase, width: "auto", minWidth: 150 }} value={fPatient} onChange={(e) => setFPatient(e.target.value)}>
                <option value="">Todos os pacientes</option>
                {patients.sort((a, b) => a.name.localeCompare(b.name)).map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
              </select>
              {(fStatus !== "todos" || fMonth || fPatient) && (
                <Btn size="sm" variant="ghost" onClick={() => { setFStatus("todos"); setFMonth(""); setFPatient(""); }}>Limpar filtros</Btn>
              )}
              <Btn size="sm" variant="secondary" onClick={() => printRealized(fPatient || null)} style={{ marginLeft: "auto" }}>🖨️ Imprimir sessões realizadas</Btn>
            </div>

            {filteredAppts.length === 0 ? (
              <EmptyState icon="📋" text="Nenhum atendimento encontrado. Ajuste os filtros ou registre um novo." />
            ) : (
              <div style={{ display: "grid", gap: 8 }}>
                {filteredAppts.map((a) => {
                  const pat = patients.find((p) => p.id === a.patientId);
                  return (
                    <div key={a.id} className="card-hover" onClick={() => setModalAppt(a)} style={{
                      background: "#fff", borderRadius: 12, padding: "14px 18px", cursor: "pointer",
                      border: `1px solid ${COLORS.borderLight}`, transition: "all .2s",
                    }}>
                      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 8 }}>
                        <div>
                          <span style={{ fontWeight: 800, fontSize: 14 }}>{pat?.name || "—"}</span>
                          {pat?.nivelSuporte && <span style={{ marginLeft: 6 }}><NivelBadge nivel={pat.nivelSuporte} /></span>}
                        </div>
                        <Badge status={a.status} />
                      </div>
                      <div style={{ fontSize: 12, color: COLORS.textMuted, marginTop: 6, display: "flex", gap: 14, flexWrap: "wrap" }}>
                        <span>📅 {fmtDate(a.date)}</span>
                        {a.time && <span>⏰ {a.time}</span>}
                        <span>⏱️ {a.duration || 30}min</span>
                        {a.profissionalId && <span>⚕️ {profName(a.profissionalId)}</span>}
                        {a.usouCAA && <span style={{ color: COLORS.accent, fontWeight: 700 }}>💬 CAA</span>}
                      </div>
                      {a.objetivoSessao && <div style={{ fontSize: 12, color: COLORS.textMuted, marginTop: 4 }}>🎯 {a.objetivoSessao}</div>}
                      {a.status === "realizado" && a.engajamento && (
                        <div style={{ fontSize: 12, marginTop: 4, display: "flex", gap: 10 }}>
                          <span>📊 Engajamento: <strong>{a.engajamento}</strong></span>
                          {a.regulacao && <span>🧠 Regulação: <strong>{a.regulacao}</strong></span>}
                        </div>
                      )}
                      <div style={{ display: "flex", gap: 4, flexWrap: "wrap", marginTop: 6 }}>
                        {(a.areasTrabalho || []).slice(0, 3).map((ar) => (
                          <span key={ar} style={{ fontSize: 10, padding: "2px 7px", borderRadius: 99, background: COLORS.primaryBg, color: COLORS.primary, fontWeight: 600 }}>{ar}</span>
                        ))}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {/* ═══ RELATÓRIOS ═════════════════════════════ */}
        {tab === "reports" && (
          <div className="fade-in">
            <h2 style={{ fontSize: 22, fontWeight: 900, marginBottom: 16 }}>📊 Relatórios</h2>

            {appts.length === 0 ? (
              <EmptyState icon="📊" text="Registre atendimentos para visualizar os relatórios." />
            ) : (
              <>
                {/* Top areas */}
                <div style={{ background: "#fff", borderRadius: 16, padding: 20, border: `1px solid ${COLORS.borderLight}`, marginBottom: 16 }}>
                  <h3 style={{ fontSize: 14, fontWeight: 800, color: COLORS.primary, marginBottom: 14, textTransform: "uppercase" }}>🎯 Áreas Mais Trabalhadas (sessões realizadas)</h3>
                  {Object.entries(reportData.areasCount).sort(([,a],[,b]) => b - a).map(([area, count]) => {
                    const max = Math.max(...Object.values(reportData.areasCount), 1);
                    return (
                      <div key={area} style={{ marginBottom: 8 }}>
                        <div style={{ display: "flex", justifyContent: "space-between", fontSize: 13, fontWeight: 600, marginBottom: 3 }}>
                          <span>{area}</span><span style={{ color: COLORS.primary }}>{count}</span>
                        </div>
                        <div style={{ height: 8, borderRadius: 99, background: "#f0f0f0" }}>
                          <div style={{ height: "100%", borderRadius: 99, width: `${(count / max) * 100}%`, background: `linear-gradient(90deg, ${COLORS.primary}, ${COLORS.primaryLight})`, transition: "width .5s" }} />
                        </div>
                      </div>
                    );
                  })}
                  {Object.keys(reportData.areasCount).length === 0 && <p style={{ fontSize: 13, color: COLORS.textMuted }}>Nenhuma sessão realizada ainda.</p>}
                </div>

                <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12, marginBottom: 16 }}>
                  {/* Engagement */}
                  <div style={{ background: "#fff", borderRadius: 16, padding: 20, border: `1px solid ${COLORS.borderLight}` }}>
                    <h3 style={{ fontSize: 14, fontWeight: 800, color: COLORS.primary, marginBottom: 14, textTransform: "uppercase" }}>📊 Engajamento nas Sessões</h3>
                    {ENGAJAMENTO.map((e) => {
                      const count = reportData.engCount[e] || 0;
                      const total = Object.values(reportData.engCount).reduce((s, v) => s + v, 0) || 1;
                      const colors = { Excelente: "#16a34a", Bom: "#2563eb", Regular: "#ca8a04", Baixo: "#ea580c", "Muito baixo": "#dc2626" };
                      return (
                        <div key={e} style={{ display: "flex", justifyContent: "space-between", alignItems: "center", padding: "6px 0", borderBottom: `1px solid ${COLORS.borderLight}` }}>
                          <span style={{ fontSize: 13, fontWeight: 600 }}>{e}</span>
                          <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                            <div style={{ width: 60, height: 6, borderRadius: 99, background: "#f0f0f0" }}>
                              <div style={{ height: "100%", borderRadius: 99, width: `${(count / total) * 100}%`, background: colors[e] || "#888" }} />
                            </div>
                            <span style={{ fontSize: 12, fontWeight: 700, color: colors[e], minWidth: 24, textAlign: "right" }}>{count}</span>
                          </div>
                        </div>
                      );
                    })}
                  </div>

                  {/* Regulation */}
                  <div style={{ background: "#fff", borderRadius: 16, padding: 20, border: `1px solid ${COLORS.borderLight}` }}>
                    <h3 style={{ fontSize: 14, fontWeight: 800, color: COLORS.primary, marginBottom: 14, textTransform: "uppercase" }}>🧠 Regulação Emocional</h3>
                    {REGULACAO.map((r) => {
                      const count = reportData.regCount[r] || 0;
                      const total = Object.values(reportData.regCount).reduce((s, v) => s + v, 0) || 1;
                      const colors = { Regulado: "#16a34a", "Pouco desregulado": "#ca8a04", Desregulado: "#ea580c", "Crise/Meltdown": "#dc2626" };
                      return (
                        <div key={r} style={{ display: "flex", justifyContent: "space-between", alignItems: "center", padding: "6px 0", borderBottom: `1px solid ${COLORS.borderLight}` }}>
                          <span style={{ fontSize: 13, fontWeight: 600 }}>{r}</span>
                          <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                            <div style={{ width: 60, height: 6, borderRadius: 99, background: "#f0f0f0" }}>
                              <div style={{ height: "100%", borderRadius: 99, width: `${(count / total) * 100}%`, background: colors[r] || "#888" }} />
                            </div>
                            <span style={{ fontSize: 12, fontWeight: 700, color: colors[r], minWidth: 24, textAlign: "right" }}>{count}</span>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>

                {/* Sessions per patient */}
                <div style={{ background: "#fff", borderRadius: 16, padding: 20, border: `1px solid ${COLORS.borderLight}`, marginBottom: 16 }}>
                  <h3 style={{ fontSize: 14, fontWeight: 800, color: COLORS.primary, marginBottom: 14, textTransform: "uppercase" }}>👤 Sessões Realizadas por Paciente</h3>
                  {Object.entries(reportData.patSessions).sort(([,a],[,b]) => b - a).map(([pid, count]) => {
                    const pat = patients.find((p) => p.id === pid);
                    const max = Math.max(...Object.values(reportData.patSessions), 1);
                    return (
                      <div key={pid} style={{ marginBottom: 8 }}>
                        <div style={{ display: "flex", justifyContent: "space-between", fontSize: 13, fontWeight: 600, marginBottom: 3 }}>
                          <span>{pat?.name || "—"} {pat?.nivelSuporte ? `(${pat.nivelSuporte})` : ""}</span><span>{count}</span>
                        </div>
                        <div style={{ height: 8, borderRadius: 99, background: "#f0f0f0" }}>
                          <div style={{ height: "100%", borderRadius: 99, width: `${(count / max) * 100}%`, background: COLORS.accent, transition: "width .5s" }} />
                        </div>
                      </div>
                    );
                  })}
                  {Object.keys(reportData.patSessions).length === 0 && <p style={{ fontSize: 13, color: COLORS.textMuted }}>Nenhuma sessão realizada ainda.</p>}
                </div>

                {/* CAA in sessions */}
                <div style={{ background: "#fff", borderRadius: 16, padding: 20, border: `1px solid ${COLORS.borderLight}` }}>
                  <h3 style={{ fontSize: 14, fontWeight: 800, color: COLORS.primary, marginBottom: 14, textTransform: "uppercase" }}>💬 Uso de CAA nas Sessões</h3>
                  <div style={{ display: "flex", gap: 24, alignItems: "center" }}>
                    <div>
                      <div style={{ fontSize: 36, fontWeight: 900, color: COLORS.primary }}>{reportData.caaCount.sim}</div>
                      <div style={{ fontSize: 12, color: COLORS.textMuted }}>sessões com CAA</div>
                    </div>
                    <div>
                      <div style={{ fontSize: 36, fontWeight: 900, color: "#aaa" }}>{reportData.caaCount.nao}</div>
                      <div style={{ fontSize: 12, color: COLORS.textMuted }}>sessões sem CAA</div>
                    </div>
                    {(reportData.caaCount.sim + reportData.caaCount.nao) > 0 && (
                      <div style={{ flex: 1 }}>
                        <div style={{ height: 14, borderRadius: 99, background: "#f0f0f0", display: "flex", overflow: "hidden" }}>
                          <div style={{ height: "100%", width: `${(reportData.caaCount.sim / (reportData.caaCount.sim + reportData.caaCount.nao)) * 100}%`, background: COLORS.primary, transition: "width .5s" }} />
                        </div>
                        <div style={{ fontSize: 12, color: COLORS.textMuted, marginTop: 4 }}>
                          {Math.round((reportData.caaCount.sim / (reportData.caaCount.sim + reportData.caaCount.nao)) * 100)}% das sessões
                        </div>
                      </div>
                    )}
                  </div>
                </div>
              </>
            )}
          </div>
        )}
      </main>

      {/* ═══ MODALS ═══════════════════════════════════ */}
      <Modal open={modalPat !== null} onClose={() => setModalPat(null)} title={modalPat?.id ? "Editar Paciente" : "Novo Paciente"} width={620}>
        {modalPat && <PatientForm patient={modalPat.id ? modalPat : null} onSave={savePat} onCancel={() => setModalPat(null)} />}
      </Modal>

      <Modal open={modalAppt !== null} onClose={() => setModalAppt(null)} title={modalAppt?.id ? "Editar Atendimento" : "Novo Atendimento"} width={620}>
        {modalAppt && <ApptForm appt={modalAppt.id ? modalAppt : null} patients={patients} professionals={professionals} onSave={saveAppt} onCancel={() => setModalAppt(null)} />}
      </Modal>

      {/* Professionals list modal */}
      <Modal open={modalProfList} onClose={() => setModalProfList(false)} title="⚕️ Profissionais Cadastrados" width={540}>
        <div>
          <div style={{ display: "flex", justifyContent: "flex-end", marginBottom: 14 }}>
            <Btn size="sm" onClick={() => setModalProf({})}>+ Adicionar profissional</Btn>
          </div>
          {professionals.length === 0 ? (
            <EmptyState icon="⚕️" text="Nenhum profissional cadastrado. Clique em '+ Adicionar profissional' para começar." />
          ) : (
            <div style={{ display: "grid", gap: 8 }}>
              {[...professionals].sort((a, b) => a.name.localeCompare(b.name)).map((pr) => (
                <div key={pr.id} style={{
                  display: "flex", justifyContent: "space-between", alignItems: "center",
                  padding: "12px 16px", borderRadius: 12, background: COLORS.surfaceAlt, border: `1px solid ${COLORS.borderLight}`,
                }}>
                  <div>
                    <div style={{ fontWeight: 800, fontSize: 14 }}>{pr.name}</div>
                    <div style={{ fontSize: 12, color: COLORS.textMuted, marginTop: 2 }}>
                      {[pr.crfa && `CRFa ${pr.crfa}`, pr.phone, pr.email].filter(Boolean).join(" · ")}
                    </div>
                  </div>
                  <div style={{ display: "flex", gap: 6 }}>
                    <Btn size="sm" variant="ghost" onClick={() => setModalProf(pr)}>✏️</Btn>
                    <Btn size="sm" variant="ghost" onClick={() => delProf(pr.id)} style={{ color: "#dc2626" }}>🗑️</Btn>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </Modal>

      {/* Professional add/edit modal */}
      <Modal open={modalProf !== null} onClose={() => setModalProf(null)} title={modalProf?.id ? "Editar Profissional" : "Novo Profissional"} width={480}>
        {modalProf && <ProfessionalForm prof={modalProf.id ? modalProf : null} onSave={saveProf} onCancel={() => setModalProf(null)} />}
      </Modal>

      {/* Patient detail modal */}
      <Modal open={viewPat !== null} onClose={() => setViewPat(null)} title="Prontuário do Paciente" width={640}>
        {viewPat && (() => {
          const p = viewPat;
          const pAppts = appts.filter((a) => a.patientId === p.id).sort((a, b) => (b.date + b.time).localeCompare(a.date + a.time));
          const realized = pAppts.filter((a) => a.status === "realizado");
          return (
            <div>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "start", marginBottom: 16 }}>
                <div>
                  <h3 style={{ fontSize: 20, fontWeight: 900, margin: "0 0 6px" }}>{p.name}</h3>
                  <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
                    <NivelBadge nivel={p.nivelSuporte} />
                    {p.metodoCAA && p.metodoCAA !== "Não utiliza" && (
                      <span className="chip" style={{ background: COLORS.accentBg, color: COLORS.accent }}>💬 {p.metodoCAA}</span>
                    )}
                  </div>
                </div>
                <div style={{ display: "flex", gap: 6 }}>
                  <Btn size="sm" variant="secondary" onClick={() => { setViewPat(null); setModalPat(p); }}>✏️ Editar</Btn>
                  <Btn size="sm" variant="danger" onClick={() => delPat(p.id)}>🗑️</Btn>
                </div>
              </div>

              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "6px 20px", fontSize: 13, marginBottom: 16, padding: 16, background: COLORS.surfaceAlt, borderRadius: 12 }}>
                {p.birthDate && <div><strong>Idade:</strong> {age(p.birthDate)} ({fmtDate(p.birthDate)})</div>}
                {p.diagnosisAge && <div><strong>Diag. com:</strong> {p.diagnosisAge}</div>}
                {p.diagnosisDate && <div><strong>Data diag.:</strong> {fmtDate(p.diagnosisDate)}</div>}
                {p.guardianName && <div><strong>Responsável:</strong> {p.guardianName}</div>}
                {p.guardianPhone && <div><strong>Telefone:</strong> {p.guardianPhone}</div>}
                {p.email && <div><strong>Email:</strong> {p.email}</div>}
                {p.convenio && <div><strong>Convênio:</strong> {p.convenio}</div>}
              </div>

              {(p.comorbidades || []).length > 0 && (
                <div style={{ marginBottom: 12 }}>
                  <div style={{ ...labelBase, marginBottom: 6 }}>Comorbidades</div>
                  <div style={{ display: "flex", gap: 4, flexWrap: "wrap" }}>
                    {p.comorbidades.map((c) => <span key={c} className="chip" style={{ background: "#fee2e2", color: "#dc2626" }}>{c}</span>)}
                  </div>
                </div>
              )}
              {(p.areasIntervencao || []).length > 0 && (
                <div style={{ marginBottom: 12 }}>
                  <div style={{ ...labelBase, marginBottom: 6 }}>Áreas de intervenção</div>
                  <div style={{ display: "flex", gap: 4, flexWrap: "wrap" }}>
                    {p.areasIntervencao.map((a) => <span key={a} className="chip" style={{ background: COLORS.primaryBg, color: COLORS.primary }}>{a}</span>)}
                  </div>
                </div>
              )}
              {p.notes && <div style={{ fontSize: 13, color: COLORS.textMuted, marginBottom: 16, padding: 12, background: "#fffbe6", borderRadius: 10, border: "1px solid #fef3c7" }}>📝 {p.notes}</div>}

              <div style={{ borderTop: `1px solid ${COLORS.borderLight}`, paddingTop: 14 }}>
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 10 }}>
                  <div style={{ ...labelBase, margin: 0 }}>Histórico de atendimentos ({pAppts.length})</div>
                  <div style={{ display: "flex", gap: 6 }}>
                    {realized.length > 0 && <Btn size="sm" variant="secondary" onClick={() => printRealized(p.id)}>🖨️ Imprimir</Btn>}
                    <Btn size="sm" onClick={() => { setViewPat(null); setModalAppt({ patientId: p.id }); }}>+ Atendimento</Btn>
                  </div>
                </div>
                {pAppts.length === 0 ? (
                  <p style={{ fontSize: 13, color: COLORS.textMuted, textAlign: "center", padding: 16 }}>Nenhum atendimento registrado</p>
                ) : (
                  <div style={{ maxHeight: 300, overflow: "auto" }}>
                    {pAppts.map((a) => (
                      <div key={a.id} onClick={() => { setViewPat(null); setModalAppt(a); }} style={{
                        padding: "10px 12px", borderRadius: 8, marginBottom: 6, cursor: "pointer",
                        background: COLORS.surfaceAlt, border: `1px solid ${COLORS.borderLight}`,
                      }}>
                        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                          <div style={{ fontSize: 13 }}>
                            <strong>{fmtDate(a.date)}</strong> {a.time && `às ${a.time}`} · {a.duration || 30}min
                          </div>
                          <Badge status={a.status} />
                        </div>
                        {a.objetivoSessao && <div style={{ fontSize: 12, color: COLORS.textMuted, marginTop: 3 }}>🎯 {a.objetivoSessao}</div>}
                        {a.profissionalId && <div style={{ fontSize: 12, color: COLORS.textMuted, marginTop: 2 }}>⚕️ {profName(a.profissionalId)}</div>}
                        {a.engajamento && <div style={{ fontSize: 12, marginTop: 2 }}>📊 {a.engajamento} {a.regulacao && `· 🧠 ${a.regulacao}`}</div>}
                        {a.evolucao && <div style={{ fontSize: 12, color: COLORS.textMuted, marginTop: 2 }}>💡 {a.evolucao}</div>}
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          );
        })()}
      </Modal>
    </div>
  );
}
