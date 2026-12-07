# ContractLens

AI contract assistant that reads a contract PDF, extracts key details, answers questions and checks it against company rules. **Every answer shows its source quote, and the code verifies the quote really exists in the contract.** If the contract doesn't contain the answer, it says so instead of guessing.

**Live demo:** https://contract-lens-site.vercel.app
(Free-tier hosting: the first request after a quiet period can take 30-60 seconds, and the free AI model is occasionally busy. Click "Try a sample contract" to start.)

![Key details](docs/details.png)
![Ask a question](docs/ask.png)
![Risk check](docs/risk.png)

## Features

- **Key details extraction:** parties, dates, payment terms, termination notice, governing law, each with its source quote.
- **Grounded Q&A:** answers only from the contract text, with a quote and a "verified" badge.
- **Risk check (playbook):** check a contract against editable company rules. Each rule gets Pass / Risky / Missing / Needs review, with evidence and a suggested fix. Playbook templates for service agreements, NDAs and employment contracts.
- **Trust features:** quotes are checked against the real text by code, a "Pass" without a verified quote is downgraded to "Needs review", and "Missing" claims are double-checked with a keyword search.
- Drag-and-drop upload, loading states, print / save as PDF.

## How it works

```
PDF upload -> extract text (pdf-parse) -> save in MongoDB (contract id)
Question / rules + contract text -> Gemini (JSON output, temperature 0)
-> server verifies quotes against the real text -> React shows answer + badge
```

Contracts here are short enough to fit in the model's context window, so the whole text is sent with each request. For very large contracts or many contracts at once, the next step is RAG (chunking, embeddings and vector search).

## Tech stack

React (Vite) | Node.js + Express | MongoDB Atlas + Mongoose | Gemini API | Vercel (frontend) | Render (backend)

## Accuracy test

I tested the live app on one public sample service agreement (15 pages). I checked every answer by hand against the PDF.

| # | Question | Answer in contract? | Result |
|---|---|---|---|
| 1 | How many days to pay invoices? | Yes | Correct (7 days) |
| 2 | Who is the CEO? | No | Correctly "Not found" |
| 3 | What is mentioned about a nominee? | Yes | Correct |
| 4 | What written consent is required of other parties? | Yes | Correct |
| 5 | What is the fee basis for labour hire? | Yes | Correct |
| 6 | What are the traffic rules mentioned? | No | Correctly "Not found" |

**Score: 6 / 6.** Limitations of this test: one contract, 6 questions, scored by me.

## Security and reliability

- Gemini key and database credentials are only on the server (environment variables), never in the browser or repository.
- Rate limiting on upload and AI endpoints, and CORS restricted to the frontend origin.
- Uploads are processed in memory (10 MB limit, PDF only) and validated.
- The contract text is treated as data, and the prompts tell the model to ignore instructions written inside it (prompt-injection defence).
- Temporary AI failures (overload, network, broken JSON) are retried up to 3 times with a delay. Quota errors are not retried.

## Known limitations

- Text-based PDFs only. Scanned PDFs need OCR, which is not implemented.
- The verification checks that a quote exists in the contract, not that the AI interpreted it correctly. A verified quote can still be misread, so important terms should be checked by a person.
- No user accounts: contracts are stored with an id and not tied to a user. Do not upload confidential documents. This is a demo.
- Free-tier AI quota is shared by all visitors.
- Not legal advice.

## Run locally

```bash
git clone https://github.com/renuka13j/contract-lens.git
cd contract-lens

# backend
cd server
npm install
cp .env.example .env      # fill in GEMINI_API_KEY and MONGO_URI
npm start                 # http://localhost:5000

# frontend (new terminal)
cd client
npm install
cp .env.example .env      # VITE_API_BASE_URL=http://localhost:5000/api
npm run dev               # http://localhost:5173
```

## Next steps

RAG with vector search for large contracts, OCR for scanned PDFs, user accounts and per-user storage, automated tests, and a larger labelled evaluation set.

## Author

Renuka Joshi | github.com/renuka13j | linkedin.com/in/renukajoshi