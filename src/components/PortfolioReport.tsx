import { useState } from 'react';
import { Printer } from 'lucide-react';
import { authFetchJson } from '../utils/api.ts';
import type { GeneratedReportResponse } from '../server/gemini.ts';

export function PortfolioReport({ facultyId, years }: { facultyId: string; years: string[] }) {
  const [selected, select] = useState(years[0]);
  const [report, display] = useState<GeneratedReportResponse | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  async function generate() {
    setBusy(true);
    const result = await authFetchJson<GeneratedReportResponse>('/api/reports/generate', {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ facultyUserId: facultyId, academicYear: selected, useAi: false }),
    });
    display(result.data);
    setError(result.error || '');
    setBusy(false);
  }
  return <section className="rounded-xl bg-white border border-slate-200 p-4 text-sm">
    <div className="flex flex-wrap gap-3 items-center">
      <label htmlFor="report-year" className="font-semibold">Annual activity report</label>
      <select id="report-year" disabled={busy} className="border border-slate-300 p-2 rounded-lg" value={selected}
        onChange={e => { select(e.target.value); display(null); }}>
        {years.map(year => <option key={year}>{year}</option>)}
      </select>
      <button onClick={generate} disabled={busy} className="rounded-lg bg-slate-900 px-4 py-2 text-white">
        {busy ? 'Preparing…' : 'Generate report'}
      </button>
      {report && <>
        <button className="inline-flex gap-2 items-center text-[#7b1113] underline" onClick={() => window.print()}>
          <Printer size={16}/> Print or save PDF
        </button>
        <button className="p-2" onClick={() => display(null)}>Close report</button>
      </>}
    </div>
    {error && <p role="alert" className="mt-3 text-red-800">{error}</p>}
    {report && <article id="annual-report" className="mt-5 border-t pt-5 space-y-4 break-words">
      <h2 className="text-xl font-semibold">{report.title}</h2>
      <p>{report.facultyName} · {report.departmentName}</p>
      <p>{report.executiveSummary}</p>
      {report.sections.map(group => <section key={group.heading}>
        <h3 className="font-semibold">{group.heading} ({group.recordCount})</h3>
        <ul className="pl-5 list-disc">{group.items.map((line, i) => <li key={i}>{line}</li>)}</ul>
      </section>)}
      <p className="text-xs text-slate-600">Generated from staff entries. Supporting documents require separate review.</p>
    </article>}
  </section>;
}
