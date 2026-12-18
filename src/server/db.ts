import fs from 'fs';
import path from 'path';
import type { StudentSectionAllocationRun } from '../types/index.ts';
import { AsyncLocalStorage } from 'node:async_hooks';
import { randomUUID } from 'node:crypto';
import { encodedPassword, hashPassword, validEmail, validPassword } from './password.ts';

export interface User {
  id: string;
  email: string;
  passwordHash: string;
  role: 'ADMIN' | 'HOD' | 'FACULTY' | 'NON_TEACHING';
  departmentId: string | null;
  status: 'ACTIVE' | 'INACTIVE' | 'SUSPENDED';
  mustChangePassword?: boolean;
  createdAt: string;
}

export interface StaffProfile {
  id: string;
  userId: string;
  staffId: string;
  fullName: string;
  phone: string;
  designation: string;
  qualification: string;
  specialization: string;
  isTeachingFaculty: boolean;
  isMentorEligible: boolean;
  bio: string;
  profilePhotoUrl?: string;
  cvUrl?: string;
  isProfileRegistered?: boolean;
}

export interface Department {
  id: string;
  code: string;
  name: string;
  hodId: string | null;
  active: boolean;
  description?: string;
  savedCredentials?: {
    email: string;
    issuedAt?: string;
    role?: string;
    staffId?: string;
    adminName?: string;
  };
  createdAt: string;
}

export interface FacultyAssignment {
  id: string;
  courseCode: string;
  courseTitle: string;
  facultyUserId: string;
  facultyName: string;
  staffId: string;
  hoursPerWeek: number;
  isLab: boolean;
  color?: string;
}

export interface TimetableSlot {
  day: string;
  periodIndex: number;
  timeRange: string;
  courseCode: string;
  courseTitle: string;
  courseShortName?: string;
  facultyUserId: string;
  facultyName: string;
  facultyInitials?: string;
  room: string;
  isLab?: boolean;
  isBreak?: boolean;
  breakType?: 'SHORT_BREAK' | 'LUNCH_BREAK' | 'TEA_BREAK' | 'OTHER';
  labDetails?: string;
}

export interface AcademicSubject {
  id: string;
  departmentId: string;
  year: number; // 1, 2, 3, 4
  semester: number; // 1 to 8
  code: string; // e.g. M23BIS601
  title: string; // e.g. FULL STACK DEVELOPMENT
  shortName: string; // e.g. FSD
  isLab?: boolean;
  category?: string;
  hoursPerWeek?: number;
}

export interface SubjectAllocationRecord {
  id: string;
  departmentId: string;
  year: number;
  semester: number;
  section: string; // 'Section A', 'Section B', 'Section C', 'Section D'
  subjectCode: string;
  subjectTitle: string;
  subjectShortName: string;
  facultyUserId: string;
  facultyName: string;
  facultyInitials: string;
  isLab?: boolean;
  labBatches?: { batchName: string; facultyName: string; facultyInitials: string }[];
}

export interface StructuredTimetable {
  id: string;
  departmentId: string;
  academicYear: string;
  semester: string;
  section: string;
  studentYear: number;
  title: string;
  roomNumber?: string;
  classTeacher?: string;
  status: 'DRAFT' | 'VALIDATED' | 'PUBLISHED' | 'REPLACED' | 'ARCHIVED';
  isValidated: boolean;
  version: number;
  isActive: boolean;
  facultyAssignments: FacultyAssignment[];
  schedule: TimetableSlot[];
  subjectLegend?: { code: string; title: string; shortName: string; facultyName: string; facultyInitials: string }[];
  validationReport?: {
    isValid: boolean;
    checkedAt: string;
    conflicts: string[];
    warnings: string[];
    facultyWorkloads?: {
      facultyUserId: string;
      facultyName: string;
      allocatedHours: number;
      assignedTargetHours: number;
    }[];
  };
  publishedAt?: string;
  publishedBy?: string;
  replacedByVersion?: number;
  retentionNote?: string;
  createdAt: string;
  updatedAt: string;
}

export interface Student {
  id: string;
  usn: string;
  fullName: string;
  email: string;
  phone: string;
  parentPhone?: string;
  departmentId: string;
  currentYear: number; // 1, 2, 3, 4
  currentSemester: number; // 1 to 8
  section?: string; // 'A', 'B', 'C', etc.
  admissionCohort: string;
  status: 'ACTIVE' | 'DETAINED' | 'WITHDRAWN' | 'GRADUATED';
  mentorId?: string | null;
  mentorName?: string | null;
  mentorStaffId?: string | null;
}

export interface StudentPromotionHistory {
  id: string;
  studentId: string;
  studentUsn: string;
  studentName: string;
  departmentId: string;
  fromYear: number;
  toYear: number;
  academicYear: string;
  promotedBy: string;
  status: 'PROMOTED' | 'HELD_BACK' | 'GRADUATED';
  timestamp: string;
  remarks?: string;
}

export interface MentorAllocation {
  id: string;
  departmentId: string;
  academicYear: string;
  studentYear: number;
  status: 'DRAFT' | 'PUBLISHED' | 'ARCHIVED';
  allocationMode?: 'LINEAR' | 'RANDOM';
  versionNumber: number;
  createdById: string;
  publishedAt?: string;
  publishedById?: string;
  publishedByName?: string;
  createdAt: string;
  groups: {
    mentorId: string;
    mentorName: string;
    staffId: string;
    studentIds: string[];
    students?: any[];
  }[];
}

export interface OfficialTimetable {
  id: string;
  departmentId: string;
  academicYear: string;
  semester: string;
  studentYear: number; // 2, 3, 4
  title: string;
  fileUrl: string;
  fileName: string;
  version: number;
  isActive: boolean;
  uploadedBy: string;
  uploadedAt: string;
}

export interface PersonalTimetable {
  id: string;
  facultyUserId: string;
  academicYear: string;
  semester: string;
  title: string;
  fileUrl: string;
  fileName: string;
  uploadedAt: string;
}

export interface PortfolioItem {
  id: string;
  facultyUserId: string;
  facultyName: string;
  departmentId: string;
  category:
    | 'PUBLICATION'
    | 'PATENT'
    | 'FDP'
    | 'WORKSHOP'
    | 'CONFERENCE'
    | 'SEMINAR'
    | 'CERTIFICATION'
    | 'AWARD';
  title: string;
  academicYear: string;
  eventDate: string;
  details: Record<string, any>;
  evidenceDocUrl?: string;
  evidenceDocName?: string;
  status: 'VERIFIED' | 'DRAFT' | 'REJECTED';
  createdAt: string;
}

export interface Task {
  id: string;
  title: string;
  description: string;
  departmentId: string;
  createdById: string; // HOD
  createdByName: string;
  priority: 'LOW' | 'MEDIUM' | 'HIGH' | 'URGENT';
  dueDate: string;
  requiredDeliverableType: string;
  assignedToFacultyIds: string[]; // empty means all department faculty
  status: 'OPEN' | 'CLOSED';
  createdAt: string;
  circularNumber?: string;
  circularDate?: string;
  circularFileUrl?: string;
  circularFileName?: string;
}

export interface TaskSubmission {
  id: string;
  taskId: string;
  facultyUserId: string;
  facultyName: string;
  departmentId: string;
  status:
    | 'ASSIGNED'
    | 'SUBMITTED'
    | 'UNDER_REVIEW'
    | 'RETURNED_FOR_CORRECTION'
    | 'RESUBMITTED'
    | 'APPROVED'
    | 'REJECTED';
  currentVersion: number;
  submittedAt?: string;
  submissionNotes?: string;
  fileUrl?: string;
  fileName?: string;
  reviews: {
    reviewerId: string;
    reviewerName: string;
    action: 'APPROVED' | 'RETURNED_FOR_CORRECTION' | 'REJECTED';
    remarks: string;
    reviewedAt: string;
  }[];
}

export interface FeedPost {
  id: string;
  authorUserId: string;
  authorName: string;
  authorRole: 'ADMIN' | 'HOD' | 'FACULTY';
  authorDesignation?: string;
  title: string;
  content: string;
  category:
    | 'INSTITUTIONAL_ANNOUNCEMENT'
    | 'ACADEMIC_EVENT'
    | 'WORKSHOP'
    | 'FDP'
    | 'CONFERENCE'
    | 'RESEARCH'
    | 'PUBLICATION'
    | 'AWARD'
    | 'STUDENT_ACHIEVEMENT';
  eventDate: string;
  mediaUrl?: string;
  mediaType?: 'IMAGE' | 'VIDEO';
  mediaUrls?: string[];
  visibility: 'PUBLIC' | 'INSTITUTION' | 'PRIVATE';
  isApproved: boolean;
  durationDays?: number;
  expiresAt?: string;
  isPinned?: boolean;
  likes: string[]; // user IDs
  comments: {
    id: string;
    userId: string;
    userName: string;
    text: string;
    createdAt: string;
  }[];
  createdAt: string;
}

export interface Notification {
  id: string;
  recipientUserId: string;
  actorUserId?: string;
  actorName?: string;
  title: string;
  message: string;
  type:
    | 'TASK_ASSIGNED'
    | 'SUBMISSION_RECEIVED'
    | 'SUBMISSION_APPROVED'
    | 'SUBMISSION_RETURNED'
    | 'MENTOR_ALLOCATED'
    | 'CIRCULAR'
    | 'ANNOUNCEMENT';
  linkUrl?: string;
  circularNumber?: string;
  circularDate?: string;
  attachmentUrl?: string;
  attachmentName?: string;
  durationDays?: number;
  validUntil?: string;
  isRead: boolean;
  readByUserIds?: string[];
  savedByUserIds?: string[];
  hiddenByUserIds?: string[];
  isSaved?: boolean;
  createdAt: string;
}

export interface AuditLog {
  id: string;
  actorUserId: string;
  actorEmail: string;
  actorRole: string;
  action: string;
  targetEntity: string;
  targetId: string;
  details: string;
  ipAddress?: string;
  timestamp: string;
}

export interface InstitutionSettings {
  institutionName: string;
  institutionShortName: string;
  tagline: string;
  currentAcademicYear: string;
  primaryColor: string;
  secondaryColor: string;
  logoUrl?: string;
  defaultDepartmentId: string;
  supportedDesignations: string[];
}

export interface DatabaseSchema {
  institution: InstitutionSettings;
  departments: Department[];
  users: User[];
  staffProfiles: StaffProfile[];
  students: Student[];
  studentPromotionHistory: StudentPromotionHistory[];
  mentorAllocations: MentorAllocation[];
  officialTimetables: OfficialTimetable[];
  personalTimetables: PersonalTimetable[];
  structuredTimetables: StructuredTimetable[];
  portfolioItems: PortfolioItem[];
  tasks: Task[];
  taskSubmissions: TaskSubmission[];
  feedPosts: FeedPost[];
  notifications: Notification[];
  auditLogs: AuditLog[];
  academicSubjects: AcademicSubject[];
  subjectAllocations: SubjectAllocationRecord[];
  sectionAllocationRuns: StudentSectionAllocationRun[];
  facultyPersonalSchedules?: Record<string, { grid: Record<string, any>; updatedAt: string }>;
  customPortfolioCategories?: Record<string, string[]>;
}

const directory = process.env.FPMS_DATA_DIR;
if (!directory || !path.isAbsolute(directory) || !path.relative(process.cwd(), directory).startsWith('..' + path.sep)) {
  throw Error('Set FPMS_DATA_DIR to an absolute private directory outside this project.');
}
fs.mkdirSync(directory, { recursive: true, mode: 0o700 });
const file = path.join(directory, 'fpms.json');

function bootstrap(): DatabaseSchema {
  const email = process.env.FPMS_ADMIN_EMAIL?.trim().toLowerCase();
  const password = process.env.FPMS_ADMIN_PASSWORD;
  if (!validEmail(email) || !validPassword(password)) {
    throw Error('First start requires FPMS_ADMIN_EMAIL and a 12 to 128 character FPMS_ADMIN_PASSWORD.');
  }
    const institution: InstitutionSettings = {
      institutionName: 'Maharaja Institute of Technology, Mysore',
      institutionShortName: 'MIT Mysore',
      tagline: 'Affiliated to Visvesvaraya Technological University (VTU), Belagavi & Approved by AICTE, New Delhi',
      currentAcademicYear: '2026-27',
      primaryColor: '#7B1113', // Academic Maroon / Crimson
      secondaryColor: '#0B1B3D', // Deep Academic Navy
      logoUrl: '/mit_logo.webp',
      defaultDepartmentId: '',
      supportedDesignations: [
        'Assistant Professor',
        'Associate Professor',
        'Professor',
        'Professor & Head of Department',
        'Professor Emeritus',
        'Adjunct Professor',
        'Senior Lab Instructor',
        'Lab Instructor',
        'Technical Assistant',
      ],
    };


  return {
    institution, users: [{ id: randomUUID(), role: 'ADMIN', email, passwordHash: hashPassword(password),
      status: 'ACTIVE', departmentId: null, mustChangePassword: process.env.FPMS_CHANGE_AT_LOGIN === 'true', createdAt: new Date().toISOString() }],
    departments: [], staffProfiles: [], students: [], studentPromotionHistory: [],
    mentorAllocations: [], officialTimetables: [], personalTimetables: [], structuredTimetables: [],
    portfolioItems: [], tasks: [], taskSubmissions: [], feedPosts: [], notifications: [],
    auditLogs: [], academicSubjects: [], subjectAllocations: [], sectionAllocationRuns: [],
    facultyPersonalSchedules: {}, customPortfolioCategories: {},
  };
}

const tables = [
  'departments', 'users', 'staffProfiles', 'students', 'studentPromotionHistory', 'mentorAllocations',
  'officialTimetables', 'personalTimetables', 'structuredTimetables', 'portfolioItems', 'tasks',
  'taskSubmissions', 'feedPosts', 'notifications', 'auditLogs', 'academicSubjects',
  'subjectAllocations', 'sectionAllocationRuns',
] as const;

function validate(data: DatabaseSchema) {
  if (!data?.institution?.institutionName || tables.some(key => !Array.isArray(data[key])) ||
      !data.users.some(u => u.role === 'ADMIN' && u.departmentId === null && u.status === 'ACTIVE') ||
      data.users.some(u => !encodedPassword.test(u.passwordHash) || !validEmail(u.email)) ||
      data.departments.some(d => d.savedCredentials && 'temporaryPassword' in d.savedCredentials)) {
    throw Error('Invalid or legacy FPMS data. Restore a verified backup before starting.');
  }
  if (new Set(data.users.map(u => u.email.toLowerCase())).size !== data.users.length ||
      new Set(data.users.map(u => u.id)).size !== data.users.length ||
      new Set(data.departments.map(d => d.code)).size !== data.departments.length) {
    throw new Conflict('A matching account or department already exists.');
  }
}

export class Conflict extends Error {}

function persist(data: DatabaseSchema) {
  validate(data);
  const temp = file + '.' + randomUUID() + '.tmp';
  try {
    fs.writeFileSync(temp, JSON.stringify(data), { flag: 'wx', mode: 0o600, flush: true });
    fs.renameSync(temp, file);
  } finally {
    fs.rmSync(temp, { force: true });
  }
}

function load() {
  if (fs.existsSync(file)) {
    const data: DatabaseSchema = JSON.parse(fs.readFileSync(file, 'utf8'));
    validate(data);
    return data;
  }
  if (fs.existsSync(path.join(directory!, 'fpms_db.json'))) throw Error('Legacy database requires migration.');
  const data = bootstrap();
  persist(data);
  return data;
}

let committed = load();
delete process.env.FPMS_ADMIN_PASSWORD;

type Transaction = { data: DatabaseSchema; dirty: boolean; commit: () => void };
const requests = new AsyncLocalStorage<Transaction>();

// Each handler works on its own snapshot. Keep unrelated records outside the handler,
// including when it replaces a whole array during a batch operation.
function transaction(actor: User): Transaction {
  const base = committed;
  const data = structuredClone(base);
  const restore: Array<() => void> = [];
  const dept = actor.departmentId;
  if (dept) {
    const ids = new Set(data.users.filter(u => u.departmentId === dept).map(u => u.id));
    const visible = (key: typeof tables[number], row: any): boolean => {
      switch (key) {
        case 'departments': return row.id === dept;
        case 'staffProfiles': return ids.has(row.userId);
        case 'personalTimetables': return ids.has(row.facultyUserId);
        case 'auditLogs': return ids.has(row.actorUserId);
        case 'feedPosts': return ids.has(row.authorUserId);
        case 'notifications': return ids.has(row.recipientUserId) ||
          ['ALL', 'FACULTY', 'DEPT_' + dept].includes(row.recipientUserId);
        default: return row.departmentId === dept;
      }
    };
    for (const key of tables) {
      const outside: unknown[] = [];
      const inside: unknown[] = [];
      for (const row of data[key]) (visible(key, row) ? inside : outside).push(row);
      Object.assign(data, { [key]: inside });
      restore.push(() => {
        if (data[key].some(row => !visible(key, row))) throw new Conflict('Invalid department reference.');
        Object.assign(data, { [key]: [...data[key], ...outside] });
      });
    }
    for (const key of ['facultyPersonalSchedules', 'customPortfolioCategories'] as const) {
      const entries = Object.entries(data[key] ?? {});
      Object.assign(data, { [key]: Object.fromEntries(entries.filter(([id]) => ids.has(id))) });
      restore.push(() => {
        if (Object.keys(data[key] ?? {}).some(id => !ids.has(id))) throw new Conflict('Invalid account reference.');
        Object.assign(data, { [key]: { ...Object.fromEntries(entries.filter(([id]) => !ids.has(id))), ...data[key] } });
      });
    }
    restore.unshift(() => data.users.forEach(u => { if (u.departmentId === dept) ids.add(u.id); }));
    data.institution.defaultDepartmentId = dept;
    restore.push(() => { data.institution = base.institution; });
  }
  return {
    data, dirty: false,
    commit() {
      if (!this.dirty) return;
      if (base !== committed) throw new Conflict('Data changed while saving. Refresh and try again.');
      // Newly provisioned staff profiles belong to this request too.
      for (const merge of restore) merge();
      persist(data);
      committed = data;
    },
  };
}

export const db = {
  getData: () => requests.getStore()?.data ?? committed,
  save() {
    const tx = requests.getStore();
    if (!tx) throw Error('Write outside an authenticated request');
    tx.dirty = true;
  },
  run(actor: User, handler: (tx: Transaction) => void) {
    const tx = transaction(actor);
    requests.run(tx, () => handler(tx));
  },
};
