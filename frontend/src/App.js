import React, { useState, useRef, useCallback } from 'react';
import {
  Chart as ChartJS,
  ArcElement, Tooltip, Legend,
  CategoryScale, LinearScale, BarElement, Title,
} from 'chart.js';
import { Pie, Bar } from 'react-chartjs-2';
import './App.css';

ChartJS.register(ArcElement, Tooltip, Legend, CategoryScale, LinearScale, BarElement, Title);

// ─── Constants ────────────────────────────────────────────────────────────────
const API_BASE = process.env.REACT_APP_API_URL || 'http://localhost:3001';

// ─── Helpers ──────────────────────────────────────────────────────────────────
const fmt = (n, decimals = 1) =>
  n === null || n === undefined ? '—' : Number(n).toFixed(decimals);

const scoreColor = (score) =>
  score > 0 ? 'score-positive' : score < 0 ? 'score-negative' : 'score-zero';

const accuracyClass = (pct) =>
  pct >= 70 ? 'high' : pct >= 40 ? 'mid' : 'low';

const insightMeta = {
  opportunity: { icon: '🎯', color: '#00e5ff' },
  warning:     { icon: '⚠️', color: '#f59e0b' },
  strength:    { icon: '💪', color: '#10b981' },
  weakness:    { icon: '📉', color: '#ef4444' },
};

// ─── Upload Zone ──────────────────────────────────────────────────────────────
function UploadZone({ onFile }) {
  const [dragOver, setDragOver] = useState(false);
  const [selected, setSelected] = useState(null);
  const inputRef = useRef();

  const handleDrop = useCallback((e) => {
    e.preventDefault();
    setDragOver(false);
    const file = e.dataTransfer.files[0];
    if (file) { setSelected(file); onFile(file); }
  }, [onFile]);

  const handleChange = (e) => {
    const file = e.target.files[0];
    if (file) { setSelected(file); onFile(file); }
  };

  return (
    <div
      className={`drop-zone ${dragOver ? 'drag-over' : ''}`}
      onClick={() => inputRef.current.click()}
      onDragOver={(e) => { e.preventDefault(); setDragOver(true); }}
      onDragLeave={() => setDragOver(false)}
      onDrop={handleDrop}
    >
      <input
        ref={inputRef}
        type="file"
        accept="application/pdf"
        style={{ display: 'none' }}
        onChange={handleChange}
      />
      <div className="drop-icon">📄</div>
      <div className="drop-label">Drop PDF Here</div>
      <div className="drop-sub">
        Drag & drop your exam response sheet<br />
        or click to browse
      </div>
      {selected && (
        <div className="file-selected">
          ✓ {selected.name} ({(selected.size / 1024).toFixed(0)} KB)
        </div>
      )}
    </div>
  );
}

// ─── Summary Cards ────────────────────────────────────────────────────────────
function SummaryCards({ data }) {
  const cards = [
    {
      label: 'Total Score',
      value: data.totalScore >= 0 ? `+${data.totalScore}` : data.totalScore,
      sub: `out of ${data.totalQuestions * 4} max`,
      accent: '#00e5ff',
      color: data.totalScore >= 0 ? '#10b981' : '#ef4444',
    },
    {
      label: 'Accuracy',
      value: `${data.accuracy}%`,
      sub: `${data.correct} correct of ${data.correct + data.wrong} attempted`,
      accent: data.accuracy >= 70 ? '#10b981' : data.accuracy >= 40 ? '#f59e0b' : '#ef4444',
      color: data.accuracy >= 70 ? '#10b981' : data.accuracy >= 40 ? '#f59e0b' : '#ef4444',
    },
    {
      label: 'Attempt Rate',
      value: `${data.attemptRate}%`,
      sub: `${data.attempted} of ${data.totalQuestions} questions`,
      accent: '#7c3aed',
      color: '#7c3aed',
    },
    {
      label: 'Questions',
      value: data.totalQuestions,
      sub: `✓ ${data.correct}  ✗ ${data.wrong}  — ${data.unattempted}`,
      accent: '#f59e0b',
      color: '#f59e0b',
    },
  ];

  return (
    <div className="cards-grid">
      {cards.map((card, i) => (
        <div
          key={card.label}
          className={`metric-card animate-in animate-in-delay-${i + 1}`}
          style={{ '--card-accent': card.accent, '--card-color': card.color }}
        >
          <div className="card-label">{card.label}</div>
          <div className="card-value">{card.value}</div>
          <div className="card-sub mono">{card.sub}</div>
        </div>
      ))}
    </div>
  );
}

// ─── Charts ───────────────────────────────────────────────────────────────────
function Charts({ data }) {
  const pieData = {
    labels: ['Correct', 'Wrong', 'Unattempted'],
    datasets: [{
      data: [data.correct, data.wrong, data.unattempted],
      backgroundColor: ['#10b981cc', '#ef4444cc', '#44446088'],
      borderColor: ['#10b981', '#ef4444', '#2a2a3a'],
      borderWidth: 2,
    }],
  };

  const barData = {
    labels: data.sections.map(s => s.name.replace('Quantitative Ability', 'Quant.')),
    datasets: [{
      label: 'Score',
      data: data.sections.map(s => s.score),
      backgroundColor: data.sections.map(s =>
        s.score > 0 ? '#10b98188' : s.score < 0 ? '#ef444488' : '#44446088'
      ),
      borderColor: data.sections.map(s =>
        s.score > 0 ? '#10b981' : s.score < 0 ? '#ef4444' : '#444460'
      ),
      borderWidth: 2,
      borderRadius: 4,
    }],
  };

  const pieOptions = {
    plugins: {
      legend: {
        labels: { color: '#8888a8', font: { family: 'JetBrains Mono', size: 12 } },
      },
    },
    maintainAspectRatio: true,
  };

  const barOptions = {
    plugins: {
      legend: { display: false },
      tooltip: {
        callbacks: {
          label: ctx => ` Score: ${ctx.raw > 0 ? '+' : ''}${ctx.raw}`,
        },
        backgroundColor: '#1a1a25',
        borderColor: '#2a2a3a',
        borderWidth: 1,
        titleColor: '#e8e8f0',
        bodyColor: '#8888a8',
      },
    },
    scales: {
      x: {
        ticks: { color: '#8888a8', font: { family: 'JetBrains Mono', size: 11 } },
        grid: { color: '#2a2a3a' },
      },
      y: {
        ticks: { color: '#8888a8', font: { family: 'JetBrains Mono', size: 11 } },
        grid: { color: '#2a2a3a' },
      },
    },
    maintainAspectRatio: true,
  };

  return (
    <div className={`charts-grid animate-in animate-in-delay-5`}>
      <div className="chart-card">
        <div className="chart-title">Distribution</div>
        <div className="chart-container">
          <Pie data={pieData} options={pieOptions} />
        </div>
      </div>
      <div className="chart-card">
        <div className="chart-title">Section-wise Scores</div>
        <div className="chart-container">
          <Bar data={barData} options={barOptions} />
        </div>
      </div>
    </div>
  );
}

// ─── Section Table ────────────────────────────────────────────────────────────
function SectionTable({ sections }) {
  return (
    <div className={`table-wrapper animate-in animate-in-delay-6`}>
      <div className="overflow-x">
        <table className="data-table">
          <thead>
            <tr>
              <th>Section</th>
              <th>Score</th>
              <th>Accuracy</th>
              <th>Attempted</th>
              <th>Correct</th>
              <th>Wrong</th>
              <th>Unattempted</th>
            </tr>
          </thead>
          <tbody>
            {sections.map(sec => (
              <tr key={sec.name}>
                <td>
                  <span className="section-name-cell">{sec.name}</span>
                  <span className={`neg-badge ${sec.hasNegativeMarking ? 'negative' : 'no-neg'}`}>
                    {sec.hasNegativeMarking ? '−1 neg' : 'no neg'}
                  </span>
                </td>
                <td className={scoreColor(sec.score)}>
                  {sec.score > 0 ? `+${sec.score}` : sec.score}
                </td>
                <td>
                  <div className="accuracy-bar-wrap">
                    <div className="accuracy-bar">
                      <div
                        className={`accuracy-bar-fill ${accuracyClass(sec.accuracy)}`}
                        style={{ width: `${sec.accuracy}%` }}
                      />
                    </div>
                    <span className="mono" style={{ fontSize: 12, minWidth: 38 }}>
                      {sec.accuracy}%
                    </span>
                  </div>
                </td>
                <td className="mono">{sec.attempted}</td>
                <td className="mono q-status-correct">{sec.correct}</td>
                <td className="mono q-status-wrong">{sec.wrong}</td>
                <td className="mono q-status-skipped">{sec.unattempted}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

// ─── Insights Panel ───────────────────────────────────────────────────────────
function InsightsPanel({ insights }) {
  if (!insights || insights.length === 0) return null;
  return (
    <div className="insights-grid animate-in">
      {insights.map((ins, i) => {
        const meta = insightMeta[ins.type] || { icon: '💡', color: '#00e5ff' };
        return (
          <div
            key={i}
            className="insight-card"
            style={{ '--insight-color': meta.color }}
          >
            <div className="insight-icon">{meta.icon}</div>
            <div className="insight-text">{ins.text}</div>
          </div>
        );
      })}
    </div>
  );
}

// ─── Question Detail Table ────────────────────────────────────────────────────
function QuestionTable({ questions }) {
  const [visible, setVisible] = useState(false);

  return (
    <div>
      <div style={{ marginBottom: 16 }}>
        <button className="btn-toggle" onClick={() => setVisible(v => !v)}>
          {visible ? '▲ Hide' : '▼ Show'} Question Breakdown ({questions.length} questions)
        </button>
      </div>
      {visible && (
        <div className="table-wrapper">
          <div className="overflow-x">
            <table className="data-table">
              <thead>
                <tr>
                  <th>#</th>
                  <th>Section</th>
                  <th>Status</th>
                  <th>Your Answer</th>
                  <th>Correct Answer</th>
                  <th>Result</th>
                </tr>
              </thead>
              <tbody>
                {questions.map(q => (
                  <tr key={q.questionNo}>
                    <td className="mono">{q.questionNo}</td>
                    <td style={{ fontSize: 12 }}>{q.section}</td>
                    <td className="mono" style={{ fontSize: 11, color: '#8888a8' }}>
                      {q.status}
                    </td>
                    <td className="mono">{q.givenAnswer ?? '—'}</td>
                    <td className="mono">{q.correctAnswer ?? '—'}</td>
                    <td className={`mono ${q.correct ? 'q-status-correct' : q.wrong ? 'q-status-wrong' : 'q-status-skipped'}`}>
                      {q.correct ? '✓ Correct' : q.wrong ? '✗ Wrong' : '— Skipped'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}

// ─── Download Summary ─────────────────────────────────────────────────────────
function downloadSummary(data) {
  const lines = [
    '=== EXAM ANALYSIS SUMMARY ===',
    '',
    `Total Score   : ${data.totalScore}`,
    `Accuracy      : ${data.accuracy}%`,
    `Attempt Rate  : ${data.attemptRate}%`,
    `Total Qs      : ${data.totalQuestions}`,
    `Attempted     : ${data.attempted}`,
    `Correct       : ${data.correct}`,
    `Wrong         : ${data.wrong}`,
    `Unattempted   : ${data.unattempted}`,
    '',
    '=== SECTION-WISE BREAKDOWN ===',
    '',
    ...data.sections.map(s =>
      `${s.name}\n  Score: ${s.score}  |  Accuracy: ${s.accuracy}%  |  Attempted: ${s.attempted}  |  Correct: ${s.correct}  |  Wrong: ${s.wrong}  |  Unattempted: ${s.unattempted}`
    ),
    '',
    '=== INSIGHTS ===',
    '',
    ...(data.insights || []).map(i => `[${i.type.toUpperCase()}] ${i.text}`),
  ];

  const blob = new Blob([lines.join('\n')], { type: 'text/plain' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = 'exam-analysis.txt';
  a.click();
  URL.revokeObjectURL(url);
}

// ─── Main App ─────────────────────────────────────────────────────────────────
export default function App() {
  const [file, setFile] = useState(null);
  const [url, setUrl] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [result, setResult] = useState(null);

  const analyze = async () => {
    setError(null);
    setLoading(true);
    setResult(null);

    try {
      let response;

      if (file) {
        const formData = new FormData();
        formData.append('pdf', file);
        response = await fetch(`${API_BASE}/analyze`, {
          method: 'POST',
          body: formData,
        });
      } else if (url.trim()) {
        response = await fetch(`${API_BASE}/analyze`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ url: url.trim() }),
        });
      } else {
        setError('Please select a PDF file or enter a URL.');
        setLoading(false);
        return;
      }

      const data = await response.json();
      if (!response.ok) throw new Error(data.error || 'Analysis failed');
      setResult(data);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  const reset = () => {
    setResult(null);
    setFile(null);
    setUrl('');
    setError(null);
  };

  return (
    <div className="app-wrapper">
      {/* Header */}
      <header className="site-header">
        <div className="logo">
          <div className="logo-icon">📊</div>
          <div className="logo-text">Exam<span>Lens</span></div>
        </div>
        <div className="header-badge">PDF Performance Analyzer</div>
      </header>

      {/* Upload Section */}
      {!result && (
        <>
          <div className="upload-section">
            <UploadZone onFile={(f) => { setFile(f); setUrl(''); setError(null); }} />
            <div className="upload-divider"><span>or</span></div>
            <div className="url-zone">
              <div className="url-label">Public PDF URL</div>
              <input
                className="url-input"
                type="url"
                placeholder="https://example.com/response-sheet.pdf"
                value={url}
                onChange={(e) => { setUrl(e.target.value); setFile(null); setError(null); }}
              />
              <p className="drop-sub" style={{ textAlign: 'left' }}>
                Paste a direct link to your exam response PDF.<br />
                Must be publicly accessible (no login required).
              </p>
            </div>
          </div>

          {error && (
            <div className="error-banner">
              <span>⚠</span>
              <span>{error}</span>
            </div>
          )}

          <button
            className="btn-analyze"
            onClick={analyze}
            disabled={loading || (!file && !url.trim())}
          >
            {loading ? <><span className="spinner" /> Analyzing PDF...</> : <>⚡ Analyze Exam</>}
          </button>
        </>
      )}

      {/* Results */}
      {result && (
        <div>
          <div className="results-header animate-in">
            <div>
              <div className="results-title">Analysis Complete</div>
              <div className="results-meta mono">
                {result.totalQuestions} questions parsed · {result.sections?.length} sections detected
              </div>
            </div>
            <div className="results-actions">
              <button className="btn-download" onClick={() => downloadSummary(result)}>
                ↓ Download Summary
              </button>
              <button className="btn-toggle" onClick={reset}>
                ↩ Analyze Another
              </button>
            </div>
          </div>

          {/* Summary Cards */}
          <div className="section-title animate-in">Overall Performance</div>
          <SummaryCards data={result} />

          {/* Charts */}
          <div className="section-title animate-in">Visual Breakdown</div>
          <Charts data={result} />

          {/* Section Table */}
          <div className="section-title animate-in">Section-wise Analysis</div>
          <SectionTable sections={result.sections} />

          {/* Insights */}
          {result.insights?.length > 0 && (
            <>
              <div className="section-title animate-in">Performance Insights</div>
              <InsightsPanel insights={result.insights} />
            </>
          )}

          {/* Question Detail */}
          {result.rawQuestions?.length > 0 && (
            <>
              <div className="section-title animate-in">Question Breakdown</div>
              <QuestionTable questions={result.rawQuestions} />
            </>
          )}
        </div>
      )}
    </div>
  );
}
