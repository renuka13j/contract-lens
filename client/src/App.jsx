import { useState } from 'react';
import api from './api';
import './App.css';

const LABELS = {
  parties: 'Parties',
  effective_date: 'Effective date',
  end_date: 'End date',
  payment_terms: 'Payment terms',
  termination_notice: 'Termination notice',
  governing_law: 'Governing law',
};

// PDFs contain odd line breaks, so collapse them for display
const clean = (s) => (s || '').replace(/\s+/g, ' ').trim();

function getError(err) {
  return err.response?.data?.error || 'Something went wrong. Is the server running?';
}

function VerifiedBadge({ verified }) {
  return verified ? (
    <span className="badge ok">✓ Quote verified in contract</span>
  ) : (
    <span className="badge warn">⚠ Quote not found in contract, check manually</span>
  );
}

export default function App() {
  const [contract, setContract] = useState(null);   // result of upload
  const [details, setDetails] = useState(null);     // key details
  const [chat, setChat] = useState([]);             // list of Q&A
  const [question, setQuestion] = useState('');
  const [uploading, setUploading] = useState(false);
  const [loadingDetails, setLoadingDetails] = useState(false);
  const [asking, setAsking] = useState(false);
  const [error, setError] = useState('');

  async function handleUpload(e) {
    const file = e.target.files[0];
    if (!file) return;
    setError('');
    setDetails(null);
    setChat([]);
    setContract(null);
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

  return (
    <div className="page">
      <h1>ContractLens</h1>
      <p className="subtitle">
        Upload a contract, get key details, and ask questions. Every answer
        shows its source quote, and says "Not found" instead of guessing.
      </p>
      <p className="note">
        Demo only: please upload public sample contracts, not confidential ones.
      </p>

      {error && <div className="error">{error}</div>}

      <section className="card">
        <h2>1. Upload a contract (PDF)</h2>
        <input type="file" accept="application/pdf" onChange={handleUpload} />
        {uploading && <p>Reading the PDF…</p>}
        {contract && (
          <p className="ok-text">
            ✓ {contract.filename} · {contract.pages} pages ·{' '}
            {contract.characters.toLocaleString()} characters
          </p>
        )}
      </section>

      {contract && (
        <>
          <section className="card">
            <h2>2. Key details</h2>
            <button onClick={handleDetails} disabled={loadingDetails}>
              {loadingDetails ? 'Analysing…' : 'Extract key details'}
            </button>

            {details && (
              <div className="grid">
                {Object.entries(LABELS).map(([key, label]) => {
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

          <section className="card">
            <h2>3. Ask a question</h2>

            {chat.map((item, i) => (
              <div className="qa" key={i}>
                <p className="q">You: {item.question}</p>
                <p className="a">{item.result.answer}</p>
                {item.result.found && item.result.quote && (
                  <>
                    <p className="quote">“{clean(item.result.quote)}”</p>
                    <VerifiedBadge verified={item.result.verified} />
                  </>
                )}
              </div>
            ))}

            <form onSubmit={handleAsk} className="ask">
              <input
                type="text"
                value={question}
                onChange={(e) => setQuestion(e.target.value)}
                placeholder="e.g. How many days to pay invoices?"
                maxLength={500}
              />
              <button type="submit" disabled={asking || !question.trim()}>
                {asking ? 'Thinking…' : 'Ask'}
              </button>
            </form>
          </section>
        </>
      )}
    </div>
  );
}