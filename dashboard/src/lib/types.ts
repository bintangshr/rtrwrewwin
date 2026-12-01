// Bentuk data dari API (lihat api/README.md).

export type Role = "RW_ADMIN" | "RT_ADMIN" | "SECURITY";
export type Position = "KETUA" | "SEKRETARIS" | "BENDAHARA" | "STAF" | "KEAMANAN";
/** Jabatan inti pengurus RT (satu akun aktif per jabatan). */
export type OfficerPosition = Exclude<Position, "STAF" | "KEAMANAN">;
export type Theme = "LIGHT" | "DARK" | "SYSTEM";
export type ModuleKey = "dashboard" | "cctv" | "complaints" | "letters" | "templates" | "finance" | "households" | "announcements" | "rt_admins" | "settings" | "emergencies" | "security";
export type SettingsSection = "profile" | "region" | "signature" | "notifications" | "cctv" | "account";
export type PermissionKey = "letter.sign_rt" | "billing.pay_rt" | "complaint.handle" | "cctv.view_rt" | "announcement.send_rt";

export type Me = {
  id: string;
  name: string;
  username: string;
  phone: string;
  email: string | null;
  role: Role;
  position: Position | null;
  /** Nama jabatan untuk STAF. */
  title: string | null;
  theme: Theme;
  twoFaEnabled: boolean;
  mustChangePassword: boolean;
  hasActiveSignature: boolean;
  rw: { id: string; name: string; kelurahan: string } | null;
  rt: { id: string; code: string; name: string | null } | null;
  permissions: PermissionKey[];
  modules: ModuleKey[];
  settingsSections: SettingsSection[];
};

export type Paginated<T> = { data: T[]; meta: { page: number; pageSize: number; total: number } };

export type StaffAccount = {
  id: string;
  name: string;
  username: string;
  phone: string;
  email: string | null;
  position: Position | null;
  active: boolean;
  twoFaEnabled: boolean;
  createdAt: string;
  updatedAt: string;
};
export type RtAdmin = StaffAccount & {
  rt: { id: string; code: string } | null;
  /** Nama jabatan & izin per akun — hanya untuk STAF. */
  title: string | null;
  permissions: PermissionKey[] | null;
};

export type RtSummary = {
  id: string;
  code: string;
  name: string | null;
  householdCount: number;
  officers: Record<OfficerPosition, { id: string; name: string } | null>;
  staffCount: number;
};

export type PermissionMatrix = {
  rtId: string;
  /** Batas izin dari Admin RW; Ketua RT otomatis mendapat semua izin di dalamnya. */
  limit: Record<PermissionKey, boolean>;
  matrix: Record<OfficerPosition, Record<PermissionKey, boolean>>;
  permissions: { key: PermissionKey; label: string }[];
  canEditLimit: boolean;
};

export type ResidenceStatus = "OWNED" | "RENTED";
export type Relation = "SPOUSE" | "CHILD" | "PARENT" | "IN_LAW" | "SIBLING" | "GRANDCHILD" | "NEPHEW" | "RELATIVE" | "OTHER";

export type HouseholdListItem = {
  id: string;
  rt: { id: string; code: string };
  headName: string;
  nikMasked: string;
  /** null sampai akun aplikasi diaktifkan. */
  phone: string | null;
  houseNo: string | null;
  street: string | null;
  residenceStatus: ResidenceStatus | null;
  memberCount: number;
  status: "ACTIVE" | "MOVED";
  /** STAFF = disiapkan pengurus; SELF = dibuat dari pendaftaran aplikasi. */
  registeredVia: "STAFF" | "SELF";
  completeness: { complete: boolean; missing: { key: string; label: string }[] };
  /** null = warga belum daftar di aplikasi. approval PENDING = menunggu persetujuan RT. */
  account: {
    active: boolean;
    mustChangePassword: boolean;
    lastLoginAt: string | null;
    createdAt: string;
    approval: "PENDING" | "APPROVED" | "REJECTED";
    rejectReason: string | null;
    reviewedAt: string | null;
  } | null;
  createdAt: string;
};

export type HouseholdDetail = HouseholdListItem & {
  kkNumberMasked: string | null;
  headDob: string | null;
  job: string | null;
  hasKtp: boolean;
  /** childNo = anak ke-berapa (null untuk selain anak). */
  members: { id: string; name: string; relation: Relation; dob: string | null; childNo: number | null }[];
  rental: { ownerName: string; ownerPhone: string | null; startDate: string | null; endDate: string } | null;
  movedAt: string | null;
  moveNote: string | null;
  updatedAt: string;
};

export type LetterFlow = "RT_RW" | "RW_ONLY" | "RT_ONLY";
export type TemplateField = {
  key: string;
  label: string;
  required: boolean;
  type: "text" | "textarea" | "date" | "number";
  maxLength?: number;
};
export type LetterTemplate = {
  id: string;
  name: string;
  description: string | null;
  source: "DOCX" | "EDITOR";
  fileName: string | null;
  flow: LetterFlow;
  active: boolean;
  variableCount: number;
  variables: string[];
  standardVariables: string[];
  fields: TemplateField[];
  warnings: string[];
  usageCount: number;
  createdAt: string;
  updatedAt: string;
  htmlBody?: string | null;
};
export type StandardVariable = { key: string; token: string; label: string; group: string; image: boolean };

export type ActivityItem = {
  id: string;
  action: string;
  entity: string;
  at: string;
  actor: { id: string; name: string; role: string; position: "KETUA" | "SEKRETARIS" | "BENDAHARA" | "STAF" | null; title: string | null; rt: { code: string } | null } | null;
};
export type ActivityList = { data: ActivityItem[]; meta: { page: number; pageSize: number; total: number; all: boolean } };

/** Kotak notifikasi pengurus (`GET /me/notifications`). */
export type StaffNotificationType =
  | "EMERGENCY_NEW"
  | "LETTER_WAITING"
  | "COMPLAINT_NEW"
  | "DEPOSIT_SUBMITTED"
  | "REGISTRATION_NEW"
  | "PASSWORD_RESET_REQUEST";

export type StaffNotification = {
  id: string;
  type: StaffNotificationType | string;
  title: string;
  body: string;
  refId: string | null;
  read: boolean;
  createdAt: string;
};

export type StaffNotificationList = {
  data: StaffNotification[];
  meta: { page: number; pageSize: number; total: number; unread: number };
};

export type SessionInfo = {
  id: string;
  userAgent: string | null;
  ip: string | null;
  createdAt: string;
  lastUsedAt: string;
  expiresAt: string;
  current: boolean;
};

export type LetterSettings = {
  letterNumberFormat: string;
  letterNumberExample: string;
  letterNumberTokens: Record<string, string>;
  hasStamp: boolean;
  /** Tinggi TTD RT & RW di surat (cm). */
  signatureHeightCm: number;
  /** Sisi cap RW di surat (cm). */
  stampSizeCm: number;
  /** Geser dari titik penanda (cm): + kanan / + bawah. Posisi TTD berlaku untuk RT & RW. */
  signatureOffsetXCm: number;
  signatureOffsetYCm: number;
  stampOffsetXCm: number;
  stampOffsetYCm: number;
  sizeLimits: {
    signatureHeightCm: { min: number; max: number; default: number };
    stampSizeCm: { min: number; max: number; default: number };
    offsetCm: { min: number; max: number; default: number };
    signatureWidthRatio: number;
  };
  updatedAt: string;
};

export type LetterStatus = "WAIT_RT" | "WAIT_RW" | "REVISION_CITIZEN" | "SIGNED" | "REJECTED";
export type LetterListItem = {
  id: string;
  code: string;
  template: { id: string; name: string; flow: LetterFlow };
  applicant: { householdId: string; name: string; nikMasked: string };
  rt: { id: string; code: string };
  status: LetterStatus;
  number: string | null;
  rtSigned: { by: string | null; at: string } | null;
  /** onBehalf = disahkan Sekretaris RW a.n. Ketua RW. */
  rwSigned: { by: string | null; at: string; onBehalf?: boolean } | null;
  /** Kelengkapan sudah diperiksa di tahap RW (Sekretaris RW). */
  rwChecked: { by: string | null; at: string } | null;
  needsAction: boolean;
  hasDocument: boolean;
  createdAt: string;
  updatedAt: string;
  version: number;
};
export type LetterDetail = LetterListItem & {
  template: { id: string; name: string; flow: LetterFlow; source?: "DOCX" | "HTML" | "EXTERNAL_PDF"; deleted: boolean };
  fields: { key: string; label: string; type: TemplateField["type"]; value: string }[];
  attachments: { key: string; name: string; type: string; size: number | null }[];
  events: { action: "SUBMIT" | "RESUBMIT" | "SIGN_RT" | "SIGN_RW" | "CHECK_RW" | "REVISE" | "REJECT"; note: string | null; at: string; actor: string }[];
  finalizedAt: string | null;
  document: { docx: boolean; pdf: boolean };
  hasSourcePdf?: boolean;
  canSign: boolean;
  canRevise: boolean;
  canReject: boolean;
  canCheck: boolean;
  hasSignature: boolean;
};

export type ComplaintStatus = "NEW" | "IN_PROGRESS" | "DONE" | "REJECTED";
export type ComplaintCategory = "ENVIRONMENT" | "CLEANLINESS" | "INFRASTRUCTURE" | "SERVICE" | "FACILITY" | "SECURITY" | "OTHER";
/** Jenis masukan: kritik & saran (tanpa kategori, langsung ditanggapi) atau laporan. */
export type ComplaintType = "CRITIQUE" | "SUGGESTION" | "REPORT";
export type ComplaintListItem = {
  id: string;
  code: string;
  title: string;
  type: ComplaintType;
  typeLabel: string;
  category: ComplaintCategory;
  categoryLabel: string;
  status: ComplaintStatus;
  rt: { id: string; code: string };
  reporter: { householdId: string; name: string };
  photoCount: number;
  needsAction: boolean;
  createdAt: string;
  closedAt: string | null;
  version: number;
};
export type ComplaintDetail = Omit<ComplaintListItem, "reporter"> & {
  description: string;
  location: string | null;
  reporter: { householdId: string; name: string; phone: string | null; address: string | null };
  photos: string[];
  events: { action: "SUBMIT" | "PROCESS" | "RESOLVE" | "REJECT"; note: string | null; photos: string[]; at: string; actor: string }[];
  canProcess: boolean;
  canResolve: boolean;
  canReject: boolean;
};
export type ComplaintList = Paginated<ComplaintListItem> & { meta: { counts: Record<ComplaintStatus, number> } };

export type AnnouncementCategory = "GENERAL" | "EVENT" | "ENVIRONMENT" | "ADMINISTRATION" | "SECURITY";
export type Announcement = {
  id: string;
  title: string;
  body: string;
  category: AnnouncementCategory;
  categoryLabel: string;
  from: { type: "RW"; rt: null } | { type: "RT"; rt: { id: string; code: string } };
  targets: { all: boolean; rts: { id: string; code: string }[] };
  author: string;
  hasImage: boolean;
  readCount: number;
  recipientCount: number;
  publishedAt: string;
  editedAt: string | null;
  version: number;
  canEdit: boolean;
  canDelete: boolean;
};
export type AnnouncementList = Paginated<Announcement> & { meta: { canSend: boolean } };

// ───────────── Keuangan RW: kas & setoran RT ─────────────

export type DueSchedule = "MONTHLY" | "YEARLY" | "ONCE";
/** PER_RT = nominal tetap per RT; PER_HOUSEHOLD = rincian item per KK × jumlah KK aktif RT. */
export type DueBasis = "PER_RT" | "PER_HOUSEHOLD";
/** Item per KK: amount = nominal bawaan semua RT; rtAmounts = nominal khusus RT tertentu (Rp 0 = tidak ditagih di RT itu). */
export type DueComponent = { label: string; amount: number; rtAmounts?: { rtId: string; rt?: string; amount: number }[] };
export type ItemStatus = "PAID" | "PENDING" | "OVERDUE" | "UNPAID" | "FUTURE" | "NOT_BILLED";
export type DepositStatus = "PENDING" | "RECORDED" | "REJECTED" | "CANCELLED" | "VOID";
export type PaymentMethod = "CASH" | "TRANSFER";

export type DueRate = {
  id: string;
  effectiveFrom: string;
  amounts: { rtId: string; rt: string; amount: number }[];
  components: DueComponent[];
  /** Iuran per KK: nominal per KK bawaan (jumlah item). */
  perHousehold: number | null;
  /** Iuran per KK yang nominalnya berbeda per RT: nominal per KK tiap RT (kosong bila semua RT sama). */
  perRt: { rtId: string; rt: string; perHousehold: number }[];
  /** Iuran per RT: jumlah nominal semua RT per periode. */
  total: number | null;
  canDelete: boolean;
};
export type Due = {
  id: string;
  name: string;
  description: string | null;
  schedule: DueSchedule;
  basis: DueBasis;
  startPeriod: string;
  endPeriod: string | null;
  dueDay: number | null;
  dueMonth: number | null;
  dueDate: string | null;
  status: "ACTIVE" | "ENDED" | "UPCOMING";
  currentRate: DueRate | null;
  version: number;
  createdAt: string;
};
export type DueSummary = { period: string; billed: number; billedAmount: number; paid: number; inArrears: number; arrearsAmount: number; collected: number };
export type DueList = { data: (Due & { summary: DueSummary })[]; meta: { current: string; rts: number } };
export type DueDetail = Due & {
  rates: DueRate[];
  /** Tagihan periode berjalan per RT. */
  currentBilling: { rtId: string; rt: string; period: string; status: ItemStatus; households: number | null; perHousehold: number | null; amount: number }[];
  hasDeposits: boolean;
  canDelete: boolean;
};
export type BillItem = {
  period: string;
  label: string;
  status: ItemStatus;
  amount: number;
  /** Iuran per KK: jumlah KK yang ditagihkan & nominal per KK. */
  households: number | null;
  perHousehold: number | null;
  dueDate: string | null;
  paidAt: string | null;
  depositId: string | null;
};
export type ArrearsInfo = { count: number; amount: number; oldest: string | null; label: string };
export type DueStatusRow = {
  rtId: string;
  rt: string;
  name: string | null;
  amount: number;
  households: number | null;
  perHousehold: number | null;
  items: BillItem[];
  arrears: ArrearsInfo;
  /** Tunggakan di luar rentang yang ditampilkan (mis. tahun lalu); years = tahun-tahunnya. */
  otherArrears: ArrearsInfo & { years: number[] };
  /** Total yang sudah lunas dari RT ini untuk iuran ini (semua periode). */
  paidTotal: number;
};
export type DueStatusResponse = {
  due: Due;
  data: DueStatusRow[];
  meta: {
    from: string;
    to: string;
    current: string;
    /** Tahun yang ditampilkan & tahun mulai iuran (batas pilihan tahun). */
    year: number;
    firstYear: number;
    /** Ringkasan tunggakan semua tahun. */
    summary: { rts: number; paidUp: number; inArrears: number; arrearsAmount: number };
  };
};
export type Deposit = {
  id: string;
  code: string;
  rt: { id: string; code: string };
  items: { dueId: string; dueName: string; period: string; label: string; amount: number; households: number | null }[];
  itemsLabel: string;
  amount: number;
  method: PaymentMethod;
  status: DepositStatus;
  paidAt: string;
  hasProof: boolean;
  proofType: string | null;
  note: string | null;
  /** RT = dikirim pengurus RT (perlu verifikasi), RW = dicatat langsung Admin RW. */
  submittedVia: "RT" | "RW";
  recordedBy: string;
  reviewNote: string | null;
  reviewedBy: string | null;
  reviewedAt: string | null;
  voidNote: string | null;
  voidedBy: string | null;
  voidedAt: string | null;
  createdAt: string;
  version: number;
};
export type RtBills = {
  rt: { id: string; code: string; name: string | null };
  dues: {
    id: string;
    name: string;
    description: string | null;
    schedule: DueSchedule;
    /** Iuran per KK: rincian item per KK yang berlaku untuk RT ini. */
    breakdown: { label: string; amount: number }[] | null;
    current: BillItem;
    payable: BillItem[];
    arrears: ArrearsInfo;
  }[];
  totals: { arrearsCount: number; arrearsAmount: number; pending: number };
  deposits: Deposit[];
};
export type MyBills = RtBills & { payTo: { bankName: string | null; accountNumber: string | null; accountName: string | null; note: string | null } };
export type CashTransaction = {
  id: string;
  type: "IN" | "OUT";
  source: "MANUAL" | "DEPOSIT";
  amount: number;
  description: string;
  date: string;
  hasProof: boolean;
  proofType: string | null;
  createdBy: string;
  depositId: string | null;
  locked: boolean;
  canEdit: boolean;
  createdAt: string;
  version: number;
};
export type TransactionList = Paginated<CashTransaction> & { meta: { income: number; expense: number; lastClosed: string | null } };
export type FinanceSummary = {
  balance: number;
  billingStart: string;
  thisMonth: { period: string; income: number; expense: number };
  cashflow: { period: string; income: number; expense: number }[];
  deposits: { dues: number; rts: number; inArrears: number; arrearsAmount: number; pendingVerification: number };
  lastClosed: string | null;
  openPeriodsToClose: number;
};
export type FinanceMonth = {
  period: string;
  opening: number;
  income: number;
  expense: number;
  closing: number;
  closed: { at: string; by: string } | null;
  canClose: boolean;
  canReopen: boolean;
};
export type FinanceReports = { data: FinanceMonth[]; meta: { current: string; lastClosed: string | null; years: number[] } };
export type FinanceSettings = {
  billingStart: string;
  openingBalance: number;
  bankName: string | null;
  accountNumber: string | null;
  accountName: string | null;
  paymentNote: string | null;
  canEditStart: boolean;
  updatedAt: string;
};
