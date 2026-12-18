import test from 'node:test';
import assert from 'node:assert/strict';
import * as XLSX from 'xlsx';
import type { StudentSectionAllocationRun } from '../types/index.ts';
import { exportSectionAllocationCsv, generatePerformanceTemplate, parsePerformanceExcel } from './sectionAllocationExcel.ts';

const cohort = [{ id: 's1', usn: 'TEST123', fullName: 'Sample Student' }];

function withScore(value: number) {
  const template = generatePerformanceTemplate(cohort, 'CGPA', 'Year 2');
  const book = XLSX.read(template, { type: 'array' });
  book.Sheets[book.SheetNames[0]].D2 = { t: 'n', v: value };
  return parsePerformanceExcel(XLSX.write(book, { bookType: 'xlsx', type: 'array' }), cohort);
}

test('The performance template round-trips a score through Excel', () => {
  const parsed = withScore(8.75);
  assert.equal(parsed.scoresMap.TEST123, 8.75);
  assert.equal(parsed.isValid, true);
});

test('Excel import rejects a score outside the ten-point scale', () => {
  const parsed = withScore(12);
  assert.equal(parsed.invalidScores.length, 1);
  assert.equal(parsed.isValid, false);
});

test('CSV quotes user text, preserves commas and escapes formula-like content', () => {
  const run = { students: [{
    studentId: 's1', usn: 'TEST123', fullName: '=Demo, "Name"', assignedSection: 'A,1',
    currentYear: 2, currentSemester: 3, isManualOverride: false,
  }] } as StudentSectionAllocationRun;
  const csv = exportSectionAllocationCsv(run);
  assert.ok(csv.includes(`"'=Demo, ""Name"""`));
  assert.ok(csv.includes('"A,1"'));
});
