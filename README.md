# ExamLens — Exam PDF Performance Analyzer

A full-stack web app that parses TCS iON / DigiExam-style response sheet PDFs and computes detailed performance metrics with section-aware scoring.

---

## Features

- **Drag-and-drop PDF upload** or **public URL input**
- **Section-aware scoring** (no negative marking for Quantitative SA)
- **Overall metrics**: Score, Accuracy, Attempt Rate
- **Section-wise breakdown** with accuracy progress bars
- **Charts**: Pie (distribution) + Bar (section scores)
- **Auto-generated insights** (strengths, weaknesses, opportunities)
- **Question-level detail** table
- **Download summary** as `.txt`

---

## Scoring Rules

| Section                   | Correct | Wrong | Unattempted |
|---------------------------|---------|-------|-------------|
| Quantitative Ability SA   | +4      | 0     | 0           |
| All other sections (MCQ)  | +4      | −1    | 0           |

---

## Setup & Run

### Prerequisites
- **Node.js** ≥ 18
- **npm** ≥ 9

### 1. Install dependencies

```bash
# From project root
cd backend && npm install
cd ../frontend && npm install
```

### 2. Start backend

```bash
cd backend
node server.js
# API runs at http://localhost:3001
```

### 3. Start frontend (new terminal)

```bash
cd frontend
npm start
# App opens at http://localhost:3000
```

### One-command start (optional, requires concurrently)

```bash
# From project root
npm install        # installs concurrently
npm run dev        # starts both backend + frontend
```

---

## API

### `POST /analyze`

**Option A — File Upload**
```
Content-Type: multipart/form-data
Field: pdf (PDF file)
```

**Option B — URL**
```json
Content-Type: application/json
{ "url": "https://example.com/response.pdf" }
```

**Response**
```json
{
  "totalScore": 56,
  "totalQuestions": 30,
  "attempted": 25,
  "unattempted": 5,
  "correct": 15,
  "wrong": 10,
  "accuracy": 60,
  "attemptRate": 83,
  "sections": [
    {
      "name": "Quantitative Ability SA",
      "hasNegativeMarking": false,
      "score": 24,
      "correct": 6,
      "wrong": 2,
      "unattempted": 2,
      "accuracy": 75,
      "attempted": 8
    }
  ],
  "insights": [
    {
      "type": "opportunity",
      "text": "Quantitative Ability SA has NO negative marking — attempt all unattempted questions..."
    }
  ],
  "rawQuestions": [ ... ]
}
```

---

## PDF Format Support

The parser handles PDFs with patterns like:

```
Question No. 1

Section : Quantitative Ability SA
Status  : Answered
Given Answer  : 42
Possible Answer : 42

Question No. 2

Section : Verbal Ability
Status  : Not Answered
Given Answer  : --
Possible Answer : B
```

Supported variants:
- `Possible Answer` / `Correct Answer` / `Answer Key`
- `Given Answer` / `Chosen Option` / `Your Answer`
- `Status : Answered` / `Not Answered` / `Marked for Review`
- `Question No. X` / `Q. X` / `Q1.`
- Unattempted answers as `--`, empty, or `none`

---

## Project Structure

```
exam-analyzer/
├── backend/
│   ├── server.js      # Express API, routes, PDF fetch
│   ├── parser.js      # PDF text → question objects
│   ├── scorer.js      # Section-aware scoring + insights
│   └── package.json
├── frontend/
│   ├── src/
│   │   ├── App.js     # All React components
│   │   ├── App.css    # Industrial dark theme
│   │   └── index.js
│   ├── public/
│   │   └── index.html
│   └── package.json
└── README.md
```

---

## Troubleshooting

| Issue | Fix |
|-------|-----|
| "No questions extracted" | Ensure the PDF contains selectable text (not a scanned image). Open PDF in browser and try Ctrl+A to check. |
| CORS errors | Make sure backend is running on port 3001 and frontend on 3000. |
| URL fetch fails | URL must be publicly accessible without login. Try opening in incognito first. |
| Zero score shown | Check that section names match exactly — "Quantitative Ability SA" triggers no-negative rule. |
