import type { DocumentCategory, FormAnswers, FormSchema, Policies, Role, Soap } from './shared';

export type VisitMode = 'IN_PERSON' | 'TELEHEALTH';
export type AppointmentStatus = 'BOOKED' | 'CHECKED_IN' | 'COMPLETED' | 'CANCELLED' | 'NO_SHOW';

export interface Service {
  id: string;
  name: string;
  description: string;
  durationMin: number;
  bufferMin: number;
  mode: 'IN_PERSON' | 'TELEHEALTH' | 'BOTH';
  active: boolean;
  providerIds: string[];
}

export interface Provider {
  id: string;
  displayName: string;
  specialty: string;
  bio: string;
  color: string;
  active: boolean;
  serviceIds: string[];
}

export interface Appointment {
  id: string;
  patientId: string;
  patient?: { id: string; name: string };
  provider: { id: string; displayName: string; specialty: string; color: string };
  service: { id: string; name: string; durationMin: number };
  startsAt: string;
  endsAt: string;
  mode: VisitMode;
  status: AppointmentStatus;
  walkIn: boolean;
  checkedInAt: string | null;
  rescheduledFromId: string | null;
  joinOpensAt: string | null;
  joinOpen: boolean;
  reason?: string | null;
  intake?: { required: number; completed: number };
  canChange?: boolean;
}

export interface Availability {
  timezone: string;
  days: { date: string; slots: { startsAt: string; providerIds: string[] }[] }[];
}

export interface Address {
  line1: string;
  line2?: string;
  city: string;
  state: string;
  zip: string;
}

export interface Demographics {
  id: string;
  firstName: string;
  lastName: string;
  dob: string;
  phone: string | null;
  email: string | null;
  address: Address | null;
  insurance: { carrier: string; memberId: string; groupNumber?: string } | null;
  emergencyContact: { name: string; relationship: string; phone: string } | null;
  hasPortalAccount: boolean;
  createdAt: string;
}

export interface Chart extends Demographics {
  access: { via: 'all' | 'nonClinical' | 'own' | 'appointment' | 'assignment' | 'breakGlass'; breakGlassExpiresAt: string | null };
  careTeam: { providerId: string; name: string; reason: string }[];
}

export interface PatientHit {
  id: string;
  firstName: string;
  lastName: string;
  dob: string;
  phoneLast4: string | null;
  hasPortalAccount: boolean;
  nextAppointment: { id: string; startsAt: string; providerId: string } | null;
}

export interface Doc {
  id: string;
  patientId: string;
  category: DocumentCategory;
  fileName: string;
  mime: string;
  size: number;
  scanStatus: 'PENDING' | 'CLEAN' | 'INFECTED';
  sharedWithPatient: boolean;
  uploadedById: string;
  createdAt: string;
}

export interface IntakeForm {
  templateId: string;
  key: string;
  name: string;
  description: string;
  version: number;
  schema: FormSchema;
  submission: { id: string; templateVersion: number; completedAt: string; hasSignature: boolean; answers: FormAnswers } | null;
}

export interface IntakeForAppointment {
  appointment: { id: string; startsAt: string; mode: VisitMode; status: AppointmentStatus };
  editable: boolean;
  forms: IntakeForm[];
}

export interface IntakeSubmissionView {
  id: string;
  appointment: { id: string; startsAt: string; mode: VisitMode };
  form: { key: string; name: string; version: number; schema: FormSchema };
  answers: FormAnswers;
  signatureFileId: string | null;
  completedAt: string;
}

export interface ThreadSummary {
  id: string;
  patient: { id: string; name: string };
  subject: string;
  lastMessageAt: string;
  lastMessage: { senderName: string; fromPatient: boolean; preview: string } | null;
  unread: number;
}

export interface Message {
  id: string;
  senderId: string;
  senderName: string;
  senderRole: Role;
  fromPatient: boolean;
  mine: boolean;
  body: string;
  attachment: { id: string; fileName: string; mime: string; size: number } | null;
  readAt: string | null;
  createdAt: string;
}

export interface Thread {
  id: string;
  patient: { id: string; name: string };
  subject: string;
  messages: Message[];
}

export interface Encounter {
  id: string;
  patient: { id: string; name: string };
  appointment: { id: string; startsAt: string; mode: VisitMode; status: AppointmentStatus; service: { name: string } };
  provider: { id: string; displayName: string };
  status: 'DRAFT' | 'SIGNED';
  version: number;
  amendsId: string | null;
  amendReason: string | null;
  signedAt: string | null;
  updatedAt: string;
  soap: Soap;
  versions: { id: string; version: number; status: 'DRAFT' | 'SIGNED'; signedAt: string | null; amendReason: string | null; createdAt: string }[];
  summary: { id: string; content: string; sharedAt: string | null; readAt: string | null } | null;
}

export interface EncounterListItem {
  id: string;
  status: 'DRAFT' | 'SIGNED';
  version: number;
  signedAt: string | null;
  provider: { id: string; displayName: string };
  appointment: { id: string; startsAt: string; mode: VisitMode; service: { name: string } };
  assessment: string;
  plan: string;
}

export interface VisitSummary {
  id: string;
  provider: string;
  visitDate: string;
  service: string;
  sharedAt: string | null;
  readAt: string | null;
  createdAt: string;
  content?: string;
}

export interface Recall {
  id: string;
  patient: { id: string; name: string };
  provider: { id: string; displayName: string };
  dueDate: string;
  overdue: boolean;
  note: string;
  done: boolean;
  doneAt: string | null;
}

export interface WaitlistEntry {
  id: string;
  patient: { id: string; name: string };
  service: { id: string; name: string };
  providerId: string | null;
  note: string | null;
  slotOpenAt: string | null;
  createdAt: string;
}

export interface AccessEvent {
  id: string;
  at: string;
  actorName: string;
  actorRole: Role | null;
  resource: string;
  action: string;
  fields: string[];
  breakGlass: boolean;
  reason: string | null;
}

export interface AuditRow {
  id: string;
  at: string;
  actorId: string | null;
  actorRole: Role | null;
  actorName: string | null;
  patientId: string | null;
  resource: string;
  resourceId: string | null;
  action: string;
  outcome: 'ALLOWED' | 'DENIED';
  fields: string[];
  ip: string | null;
  userAgent: string | null;
  reason: string | null;
  hash: string;
  prevHash: string;
}

export interface ChainReport {
  ok: boolean;
  checked: number;
  headId: string | null;
  headHash: string;
  firstBrokenId?: string;
  problem?: string;
}

export interface StaffMember {
  id: string;
  name: string;
  email: string;
  role: Role;
  mfaEnabled: boolean;
  lastActiveAt: string | null;
  active: boolean;
  lockedUntil: string | null;
  provider: { id: string; specialty: string; color: string; bio: string } | null;
}

export interface Template {
  id: string;
  key: string;
  name: string;
  description: string;
  appliesTo: 'ALL' | 'IN_PERSON' | 'TELEHEALTH';
  active: boolean;
  version: number;
  versions?: number;
  schema: FormSchema;
}

export interface Analytics {
  days: number;
  timezone: string;
  appointmentsPerDay: { date: string; inPerson: number; telehealth: number }[];
  totals: { appointments: number; noShows: number; completed: number };
  noShowRate: number;
  modeSplit: { inPerson: number; telehealth: number };
  utilization: { providerId: string; name: string; bookedMinutes: number; availableMinutes: number; utilization: number }[];
  intakeCompletionRate: number;
  messageResponse: { averageMinutes: number | null; replies: number };
}

export interface DeletionRequest {
  id: string;
  patient: { id: string; name: string };
  reason: string | null;
  status: 'PENDING' | 'APPROVED' | 'REJECTED';
  createdAt: string;
  decidedAt: string | null;
  decisionNote: string | null;
}

export type { Policies, Role, Soap };
