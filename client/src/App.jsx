import { useState, useRef, useEffect } from 'react'; import api from './api';
import './App.css';

const DETAIL_LABELS = {
  parties: 'Parties',
  effective_date: 'Effective date',
  end_date: 'End date',
  payment_terms: 'Payment terms',
  termination_notice: 'Termination notice',
  governing_law: 'Governing law',
};

const DEFAULT_RULES = [
  'Payment terms must allow at least 30 days to pay invoices',
  'Either party must be able to terminate with written notice',
  'The service provider liability must be capped',
  'The contract must include a confidentiality clause',
  'The contract must state its governing law',
];

const PLAYBOOKS = {
  'Service agreement': DEFAULT_RULES,
  NDA: [
    'Confidential information must be clearly defined',
    'Confidentiality obligations must last at least 2 years',
    'Both parties must be bound by confidentiality',
    'The contract must state its governing law',
    'Information must be returned or destroyed on request',
  ],
  Employment: [
    'The notice period for resignation must be stated',
    'Termination conditions must be clearly stated',
    'Any non-compete restriction must be limited in time',
    'The contract must include a confidentiality clause',
    'The contract must state its governing law',
  ],
};

const STATUS = {
  pass: { label: 'Pass', icon: '✓' },
  risky: { label: 'Risky', icon: '!' },
  missing: { label: 'Missing', icon: '?' },
  review: { label: 'Needs review', icon: '⚠' },
};

// PDFs contain odd line breaks, so collapse them for display
const clean = (s) => (s || '').replace(/\s+/g, ' ').trim();

const getError = (err) =>
  err.response?.data?.error || 'Something went wrong. Is the server running?';

function VerifiedBadge({ verified }) {
  return verified ? (
    <span className="badge ok">✓ Quote verified in contract</span>
  ) : (
    <span className="badge warn">⚠ Quote not found, check manually</span>
  );
}

function Skeletons({ count }) {
  return (
    <div className="grid">
      {Array.from({ length: count }).map((_, i) => (
        <div className="detail skeleton" key={i} />
      ))}
    </div>
  );
}

export default function App() {
  const [contract, setContract] = useState(null);
  const [tab, setTab] = useState('details');
  const [details, setDetails] = useState(null);
  const [chat, setChat] = useState([]);
  const [question, setQuestion] = useState('');
  const [rules, setRules] = useState(DEFAULT_RULES);
  const [risk, setRisk] = useState(null);
  const [uploading, setUploading] = useState(false);
  const [loadingDetails, setLoadingDetails] = useState(false);
  const [asking, setAsking] = useState(false);
  const [loadingRisk, setLoadingRisk] = useState(false);
  const [dragging, setDragging] = useState(false);
  const [error, setError] = useState('');
  const fileRef = useRef(null);

  // wake the free-tier server as soon as the page opens
  useEffect(() => {
    api.get('/health').catch(() => { });
  }, []);

  async function uploadFile(file) {
    if (!file) return;
    if (file.type !== 'application/pdf') {
      setError('Please choose a PDF file.');
      return;
    }
    setError('');
    setContract(null);
    setDetails(null);
    setChat([]);
    setRisk(null);
    setTab('details');
    setUploading(true);
    try {
      const form = new FormData();
      form.append('contract', file); // must match upload.single('contract')
      const res = await api.post('/upload', form);
      setContract(res.data);
    } catch (err) {
      setError(getError(err));
    } finally {
      setUploading(false);
    }
  }


  async function loadSample() {
    try {
      const res = await fetch('/sample-service-agreement.pdf');
      if (!res.ok) throw new Error('missing');
      const blob = await res.blob();
      uploadFile(
        new File([blob], 'sample-service-agreement.pdf', { type: 'application/pdf' })
      );
    } catch {
      setError('Could not load the sample contract.');
    }
  }

  function onDrop(e) {
    e.preventDefault();
    setDragging(false);
    uploadFile(e.dataTransfer.files[0]);
  }

  async function handleDetails() {
    setError('');
    setLoadingDetails(true);
    try {
      const res = await api.post(`/contracts/${contract.contractId}/details`);
      setDetails(res.data.details);
    } catch (err) {
      setError(getError(err));
    } finally {
      setLoadingDetails(false);
    }
  }

  async function handleAsk(e) {
    e.preventDefault();
    const q = question.trim();
    if (!q || asking) return;
    setError('');
    setAsking(true);
    try {
      const res = await api.post(`/contracts/${contract.contractId}/ask`, {
        question: q,
      });
      setChat((prev) => [...prev, { question: q, result: res.data }]);
      setQuestion('');
    } catch (err) {
      setError(getError(err));
    } finally {
      setAsking(false);
    }
  }

  async function handleRisk() {
    const active = rules.map((r) => r.trim()).filter(Boolean);
    if (active.length === 0) {
      setError('Add at least one rule.');
      return;
    }
    setError('');
    setLoadingRisk(true);
    try {
      const res = await api.post(`/contracts/${contract.contractId}/risk`, {
        rules: active,
      });
      setRisk(res.data);
    } catch (err) {
      setError(getError(err));
    } finally {
      setLoadingRisk(false);
    }
  }

  const updateRule = (i, value) =>
    setRules((prev) => prev.map((r, idx) => (idx === i ? value : r)));
  const removeRule = (i) => setRules((prev) => prev.filter((_, idx) => idx !== i));
  const addRule = () => setRules((prev) => [...prev, '']);

  const attention = risk
    ? risk.summary.risky + risk.summary.missing + risk.summary.review
    : 0;

  const score = risk
    ? Math.round(((risk.summary.pass + risk.summary.review * 0.5) / risk.results.length) * 100)
    : 0;
  const ringColor = score >= 80 ? '#22c55e' : score >= 50 ? '#f59e0b' : '#ef4444';

  return (
    <>
      <header className="hero no-print">
        <div className="hero-inner">
          <div className="logo">◈ ContractLens</div>
          <h1>Understand any contract in minutes</h1>
          <p>
            AI that reads your contract, answers from the text only, and shows
            the exact quote behind every answer.
          </p>
          <div className="chips">
            <span className="chip">Grounded answers</span>
            <span className="chip">Verified quotes</span>
            <span className="chip">Says “not found” instead of guessing</span>
          </div>
        </div>
      </header>

      <main className="container">
        {error && (
          <div className="error no-print">
            {error}
            <button className="link" onClick={() => setError('')}>
              Dismiss
            </button>
          </div>
        )}

        <div
          className={`dropzone no-print ${dragging ? 'drag' : ''}`}
          onClick={() => fileRef.current.click()}
          onDragOver={(e) => {
            e.preventDefault();
            setDragging(true);
          }}
          onDragLeave={() => setDragging(false)}
          onDrop={onDrop}
        >
          <input
            ref={fileRef}
            type="file"
            accept="application/pdf"
            hidden
            onChange={(e) => {
              uploadFile(e.target.files[0]);
              e.target.value = '';
            }}
          />
          <div className="dz-icon">📄</div>
          <strong>{uploading ? 'Reading the PDF…' : 'Drop a contract PDF here, or click to browse'}</strong>
          <span>Demo only: use public sample contracts, not confidential ones.</span>
          <button
            className="ghost small"
            onClick={(e) => {
              e.stopPropagation(); // don't also open the file picker
              loadSample();
            }}
          >
            Try a sample contract
          </button>
        </div>

        {contract && (
          <>
            <div className="file-bar">
              <div>
                <strong>{contract.filename}</strong>
                <span>
                  {contract.pages} pages · {contract.characters.toLocaleString()} characters
                </span>
              </div>
              <button className="ghost no-print" onClick={() => window.print()}>
                Print / save as PDF
              </button>
            </div>

            <nav className="tabs no-print">
              {[
                ['details', 'Key details'],
                ['ask', 'Ask a question'],
                ['risk', 'Risk check'],
              ].map(([id, label]) => (
                <button
                  key={id}
                  className={`tab ${tab === id ? 'active' : ''}`}
                  onClick={() => setTab(id)}
                >
                  {label}
                </button>
              ))}
            </nav>

            {tab === 'details' && (
              <section className="card">
                <div className="card-head">
                  <div>
                    <h2>Key details</h2>
                    <p className="muted">Parties, dates and terms, each with its source quote.</p>
                  </div>
                  <button onClick={handleDetails} disabled={loadingDetails} className="no-print">
                    {loadingDetails ? 'Analysing…' : details ? 'Run again' : 'Extract key details'}
                  </button>
                </div>

                {loadingDetails && <Skeletons count={6} />}

                {details && !loadingDetails && (
                  <div className="grid">
                    {Object.entries(DETAIL_LABELS).map(([key, label]) => {
                      const field = details[key];
                      return (
                        <div className="detail" key={key}>
                          <h3>{label}</h3>
                          <p className="value">{field?.value || 'Not found'}</p>
                          {field?.quote && (
                            <>
                              <p className="quote">“{clean(field.quote)}”</p>
                              <VerifiedBadge verified={field.verified} />
                            </>
                          )}
                        </div>
                      );
                    })}
                  </div>
                )}
              </section>
            )}

            {tab === 'ask' && (
              <section className="card">
                <h2>Ask a question</h2>
                <p className="muted">Answers come only from this contract.</p>

                {chat.length === 0 && (
                  <p className="empty">
                    Try: “How many days to pay invoices?” or “Who is the CEO?”
                  </p>
                )}

                {chat.map((item, i) => (
                  <div className="qa" key={i}>
                    <div className="bubble q">{item.question}</div>
                    <div className="bubble a">
                      <p>{item.result.answer}</p>
                      {item.result.found && item.result.quote && (
                        <>
                          <p className="quote">“{clean(item.result.quote)}”</p>
                          <VerifiedBadge verified={item.result.verified} />
                        </>
                      )}
                    </div>
                  </div>
                ))}

                <form onSubmit={handleAsk} className="ask no-print">
                  <input
                    type="text"
                    value={question}
                    onChange={(e) => setQuestion(e.target.value)}
                    placeholder="Ask about payment, termination, liability…"
                    maxLength={500}
                  />
                  <button type="submit" disabled={asking || !question.trim()}>
                    {asking ? 'Thinking…' : 'Ask'}
                  </button>
                </form>
              </section>
            )}

            {tab === 'risk' && (
              <section className="card">
                <div className="card-head">
                  <div>
                    <h2>Risk check</h2>
                    <p className="muted">
                      Check this contract against your company rules (a “playbook”). Edit, add or remove rules.
                    </p>
                  </div>
                  <button onClick={handleRisk} disabled={loadingRisk} className="no-print">
                    {loadingRisk ? 'Checking…' : 'Run risk check'}
                  </button>
                </div>

                <select
                  className="select no-print"
                  defaultValue="Service agreement"
                  onChange={(e) => {
                    setRules(PLAYBOOKS[e.target.value]);
                    setRisk(null);
                  }}
                >
                  {Object.keys(PLAYBOOKS).map((name) => (
                    <option key={name}>{name}</option>
                  ))}
                </select>

                <div className="rules no-print">
                  {rules.map((rule, i) => (
                    <div className="rule-row" key={i}>
                      <input
                        value={rule}
                        maxLength={200}
                        onChange={(e) => updateRule(i, e.target.value)}
                        placeholder="Write a rule, e.g. Payment must be within 30 days"
                      />
                      <button className="ghost small" onClick={() => removeRule(i)} aria-label="Remove rule">
                        ✕
                      </button>
                    </div>
                  ))}
                  {rules.length < 10 && (
                    <button className="link" onClick={addRule}>
                      + Add rule
                    </button>
                  )}
                </div>

                {loadingRisk && <Skeletons count={3} />}

                {risk && !loadingRisk && (
                  <>
                    <div className="score-card">
                      <div className="ring" style={{ '--pct': score, '--ringcolor': ringColor }}>
                        <span>{score}</span>
                      </div>
                      <div className="score-text">
                        <strong>
                          {attention
                            ? `${attention} of ${risk.results.length} rules need attention`
                            : 'All rules satisfied'}
                        </strong>
                        <div className="stat-row">
                          <span className="pill pass">{risk.summary.pass} pass</span>
                          <span className="pill risky">{risk.summary.risky} risky</span>
                          <span className="pill missing">{risk.summary.missing} missing</span>
                          <span className="pill review">{risk.summary.review} to review</span>
                        </div>
                        <small>Playbook match score: a pass is 1 point, needs review is half a point.</small>
                      </div>
                    </div>
                    {risk.results.map((r, i) => (
                      <div className={`risk-card ${r.status}`} key={i}>
                        <div className="risk-top">
                          <span className={`pill ${r.status}`}>
                            {STATUS[r.status].icon} {STATUS[r.status].label}
                          </span>
                          <strong>{r.rule}</strong>
                        </div>
                        {r.explanation && <p>{r.explanation}</p>}
                        {r.quote && (
                          <>
                            <p className="quote">“{clean(r.quote)}”</p>
                            <VerifiedBadge verified={r.verified} />
                          </>
                        )}
                        {r.note && <p className="suggestion">{r.note}</p>}
                        {r.suggestion && (
                          <p className="suggestion">
                            <strong>Suggested fix:</strong> {r.suggestion}
                          </p>
                        )}
                      </div>
                    ))}
                  </>
                )}
              </section>
            )}
          </>
        )}

        <footer className="foot no-print">
          Built with React, Node, MongoDB and Gemini. AI can make mistakes, so verify important terms.
        </footer>
      </main>
    </>
  );
}