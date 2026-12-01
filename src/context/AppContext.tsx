'use client';

import React, { createContext, useContext, useState, useEffect, useRef } from 'react';
import {
  Role,
  User,
  StudentProfile,
  EventItem,
  Registration,
  CreditTransaction,
  Announcement,
  CertificateItem,
  AuditLogItem,
  EventStatus,
  CreditCategory,
  WorkspaceItem,
  WorkspaceItemType,
  CLUBS,
} from '@/types';
import { isVenueTimeAvailable } from '@/lib/venue-availability';

interface DbEvent {
  id: string;
  title: string;
  type: EventItem['type'];
  description: string;
  date: string;
  time: string;
  venue: string;
  club: string;
  coordinator: string;
  deadline: string;
  capacity: number;
  registeredCount: number;
  fee: string | number;
  creditRequirement: number;
  creditsAwarded: number;
  creditCategory: CreditCategory;
  status: string;
  published: boolean;
  isCompleted: boolean;
  completionDate: string | null;
  requiresStudentApproval: boolean;
  staffId: string;
  staff?: { name: string; department: string };
  managementComments: string | null;
}

interface DbRegistration {
  id: string;
  eventId: string;
  event: { title: string };
  studentId: string;
  student: {
    name: string;
    identifier: string;
    department: string;
    studentProfile: { registerNumber: string } | null;
  };
  bookingStatus: string;
  paymentStatus: string;
  amountPaid: string | null;
  passCode: string;
  registeredAt: string;
  attendance: { attended: boolean } | null;
  bookingApproval: { remarks: string | null } | null;
}

interface DbApiData {
  users: Array<{ id: string }>;
  events: DbEvent[];
  registrations: DbRegistration[];
  creditAccounts: Array<{
    studentId: string;
    currentBalance: number;
    transactions: Array<{
      id: string;
      timestamp: string;
      amount: number;
      type: CreditTransaction['type'];
      description: string;
      eventId: string | null;
    }>;
  }>;
  announcements: Array<{
    id: string;
    title: string;
    content: string;
    category: Announcement['category'];
    createdAt: string;
    author: string;
  }>;
  certificates: Array<Omit<CertificateItem, 'eventTitle'> & { eventTitle?: string }>;
  workspaces: Array<{
    eventId: string;
    items: Array<Omit<WorkspaceItem, 'eventId' | 'url'> & { url: string | null }>;
  }>;
}

interface DbApiResponse {
  success: boolean;
  error?: string;
  data?: DbApiData;
}

interface AppContextType {
  currentRole: Role;
  setCurrentRole: (role: Role) => void;
  activeClub: (typeof CLUBS)[number];
  setActiveClub: (club: (typeof CLUBS)[number]) => void;
  currentUser: User;
  studentProfile: StudentProfile;
  events: EventItem[];
  registrations: Registration[];
  creditBalance: number;
  creditTransactions: CreditTransaction[];
  announcements: Announcement[];
  certificates: CertificateItem[];
  auditLogs: AuditLogItem[];
  workspaceEventIds: string[];
  workspaceItems: WorkspaceItem[];
  
  // Actions
  raiseEvent: (event: Omit<EventItem, 'id' | 'registeredCount' | 'isCompleted' | 'published'>) => { success: boolean; message: string };
  updateEvent: (id: string, updates: Partial<EventItem>) => Promise<{ success: boolean; message: string }>;
  reviewEvent: (id: string, status: EventStatus, comments?: string) => Promise<{ success: boolean; message: string }>;
  completeEvent: (id: string) => { success: boolean; message: string };
  toggleAttendance: (registrationId: string) => void;
  generateCertificates: (eventId: string) => number;
  bookEvent: (eventId: string, paymentMethod: 'credits' | 'fee') => { success: boolean; message: string };
  cancelBooking: (registrationId: string) => { success: boolean; message: string };
  reviewBooking: (registrationId: string, status: 'Confirmed' | 'Cancelled', remarks?: string) => void;
  toggleEventPublish: (eventId: string) => void;
  addWorkspaceItem: (eventId: string, type: WorkspaceItemType, title: string, content: string, url?: string) => void;
}

const DEFAULT_USERS: Record<Role, User> = {
  STUDENT: {
    id: 'usr_student_1',
    name: 'IKLASH AHAMED N',
    identifier: '9923008152',
    email: 'iklash.it23@klu.ac.in',
    role: 'STUDENT',
    department: 'B.Tech. / Information Technology',
  },
  STAFF: {
    id: 'usr_staff_1',
    name: 'Dr. S. Hemaswathi',
    identifier: '7373000708',
    email: 'hemaswathi@klu.ac.in',
    role: 'STAFF',
    department: 'Information Technology',
  },
  CLUB: {
    id: 'usr_club_ai',
    name: 'AI & Data Science Club',
    identifier: 'CLUB-AI',
    email: 'ai.club@klu.ac.in',
    role: 'CLUB',
    department: 'Student Clubs',
  },
  MANAGEMENT: {
    id: 'usr_mgmt_1',
    name: 'Dr. R. Venkataraman (Dean/Admin)',
    identifier: 'ADM-8801',
    email: 'dean.academics@klu.ac.in',
    role: 'MANAGEMENT',
    department: 'Academic & Event Affairs',
  },
};

const CLUB_USERS: Record<(typeof CLUBS)[number], User> = {
  'AI & Data Science Club': DEFAULT_USERS.CLUB,
  'Coding Club': {
    id: 'usr_club_coding',
    name: 'Coding Club',
    identifier: 'CLUB-CODE',
    email: 'coding.club@klu.ac.in',
    role: 'CLUB',
    department: 'Student Clubs',
  },
  'Robotics Club': {
    id: 'usr_club_robotics',
    name: 'Robotics Club',
    identifier: 'CLUB-ROBOTICS',
    email: 'robotics.club@klu.ac.in',
    role: 'CLUB',
    department: 'Student Clubs',
  },
  'Cultural Club': {
    id: 'usr_club_cultural',
    name: 'Cultural Club',
    identifier: 'CLUB-CULTURE',
    email: 'cultural.club@klu.ac.in',
    role: 'CLUB',
    department: 'Student Clubs',
  },
};

const DEFAULT_STUDENT_PROFILE: StudentProfile = {
  registerNumber: '9923008152',
  aadharNumber: '645858492682',
  name: 'IKLASH AHAMED N',
  degree: 'B.Tech. / Information Technology',
  batch: '2023',
  section: 'C',
  abcId: '773082314321',
  facultyAdvisor: 'Dr. S. Hemaswathi (7373000708)',
  dob: '15/05/2006',
  gender: 'Male',
  nationalityReligion: 'Indian / Islam / BC-Muslim',
  address: '27, ramasamy street, muthoorani, karaikudi, Sivagangai, Tamilnadu, India - 630001',
};

const INITIAL_EVENTS: EventItem[] = [
  {
    id: 'evt_1',
    title: 'National Level AI & Deep Learning Hackathon 2026',
    type: 'Hackathon',
    description: '36-hour continuous hackathon on building generative AI solutions for smart governance and healthcare problems.',
    date: '2026-11-15',
    time: '09:00 AM - 09:00 PM',
    venue: 'Computing Hub Lab 3 & Auditorium',
    club: 'AI & Data Science Club',
    coordinator: 'Dr. S. Hemaswathi',
    deadline: '2026-11-10',
    capacity: 120,
    registeredCount: 88,
    fee: 150,
    creditRequirement: 0,
    creditsAwarded: 2,
    creditCategory: 'EE',
    status: 'Approved',
    published: true,
    isCompleted: false,
    requiresStudentApproval: false,
    staffId: 'usr_staff_1',
    staffName: 'Dr. S. Hemaswathi',
    department: 'Information Technology',
  },
  {
    id: 'evt_2',
    title: 'Full Stack Cloud Native Development with Next.js & Kubernetes',
    type: 'Workshop',
    description: 'Hands-on training session covering containerization, edge functions, and continuous integration workflows.',
    date: '2026-10-20', // past date to demonstrate completion
    time: '10:00 AM - 04:00 PM',
    venue: 'Seminar Hall 2, IT Block',
    club: 'Coding Club',
    coordinator: 'Dr. S. Hemaswathi',
    deadline: '2026-10-18',
    capacity: 60,
    registeredCount: 52,
    fee: 0,
    creditRequirement: 2,
    creditsAwarded: 1,
    creditCategory: 'UE',
    status: 'Approved',
    published: true,
    isCompleted: true,
    completionDate: '2026-10-20',
    requiresStudentApproval: false,
    staffId: 'usr_staff_1',
    staffName: 'Dr. S. Hemaswathi',
    department: 'Information Technology',
  },
  {
    id: 'evt_3',
    title: 'Cybersecurity PRBM Statement & Threat Modeling Symposium',
    type: 'Workshop',
    description: 'Faculty-guided presentation on zero-day vulnerability discovery, network penetration testing, and ethical guidelines.',
    date: '2026-11-28',
    time: '02:00 PM - 05:00 PM',
    venue: 'Digital Conference Room A',
    club: 'AI & Data Science Club',
    coordinator: 'Dr. S. Hemaswathi',
    deadline: '2026-11-25',
    capacity: 80,
    registeredCount: 14,
    fee: 100,
    creditRequirement: 0,
    creditsAwarded: 1,
    creditCategory: 'PE',
    status: 'Pending',
    published: false,
    isCompleted: false,
    requiresStudentApproval: true,
    staffId: 'usr_staff_1',
    staffName: 'Dr. S. Hemaswathi',
    department: 'Information Technology',
    managementComments: 'Under initial review by Academic Dean.',
  },
  {
    id: 'evt_4',
    title: 'Internet of Things (IoT) Sensor Interfacing Lab Masterclass',
    type: 'Workshop',
    description: 'Microcontroller firmware development, sensor telemetry over MQTT, and AWS IoT core pipeline.',
    date: '2026-12-05',
    time: '09:30 AM - 03:30 PM',
    venue: 'Embedded Systems Lab 4',
    club: 'Robotics Club',
    coordinator: 'Dr. S. Hemaswathi',
    deadline: '2026-11-30',
    capacity: 45,
    registeredCount: 0,
    fee: 0,
    creditRequirement: 2,
    creditsAwarded: 2,
    creditCategory: 'EE',
    status: 'Changes Requested',
    published: false,
    isCompleted: false,
    requiresStudentApproval: false,
    staffId: 'usr_staff_1',
    staffName: 'Dr. S. Hemaswathi',
    department: 'Information Technology',
    managementComments: 'Please clarify component kit procurement budget and verify lab availability with ECE department head.',
  },
  {
    id: 'demo_cert_evt_1',
    title: 'Applied Machine Learning Project Showcase',
    type: 'Workshop',
    description: 'Student teams present applied machine learning projects and receive faculty feedback.',
    date: '2026-10-02',
    time: '10:00 AM - 01:00 PM',
    venue: 'Computing Lab 1',
    club: 'AI & Data Science Club',
    coordinator: 'Dr. S. Hemaswathi',
    deadline: '2026-09-29',
    capacity: 50,
    registeredCount: 1,
    fee: 0,
    creditRequirement: 0,
    creditsAwarded: 1,
    creditCategory: 'EE',
    status: 'Approved',
    published: false,
    isCompleted: true,
    completionDate: '2026-10-02',
    requiresStudentApproval: false,
    staffId: 'usr_staff_1',
    staffName: 'Dr. S. Hemaswathi',
    department: 'Information Technology',
  },
  {
    id: 'demo_cert_evt_2',
    title: 'Robotics and Automation Design Sprint',
    type: 'Hackathon',
    description: 'A practical design sprint focused on robotics, sensors, and automation.',
    date: '2026-10-09',
    time: '09:00 AM - 04:00 PM',
    venue: 'Embedded Systems Lab 2',
    club: 'Robotics Club',
    coordinator: 'Dr. S. Hemaswathi',
    deadline: '2026-10-06',
    capacity: 50,
    registeredCount: 1,
    fee: 0,
    creditRequirement: 0,
    creditsAwarded: 1,
    creditCategory: 'PE',
    status: 'Approved',
    published: false,
    isCompleted: true,
    completionDate: '2026-10-09',
    requiresStudentApproval: false,
    staffId: 'usr_staff_1',
    staffName: 'Dr. S. Hemaswathi',
    department: 'Information Technology',
  },
  {
    id: 'demo_cert_evt_3',
    title: 'Cloud Security and DevOps Essentials',
    type: 'Workshop',
    description: 'An introductory workshop on secure cloud deployment and DevOps practices.',
    date: '2026-10-16',
    time: '10:00 AM - 02:00 PM',
    venue: 'Seminar Hall 1, IT Block',
    club: 'Coding Club',
    coordinator: 'Dr. S. Hemaswathi',
    deadline: '2026-10-13',
    capacity: 50,
    registeredCount: 1,
    fee: 0,
    creditRequirement: 0,
    creditsAwarded: 1,
    creditCategory: 'UE',
    status: 'Approved',
    published: false,
    isCompleted: true,
    completionDate: '2026-10-16',
    requiresStudentApproval: false,
    staffId: 'usr_staff_1',
    staffName: 'Dr. S. Hemaswathi',
    department: 'Information Technology',
  },
  {
    id: 'demo_cert_evt_4',
    title: 'Campus Innovation and Leadership Forum',
    type: 'Workshop',
    description: 'A forum for students to develop and present campus improvement ideas.',
    date: '2026-10-23',
    time: '11:00 AM - 03:00 PM',
    venue: 'University Auditorium',
    club: 'Cultural Club',
    coordinator: 'Dr. S. Hemaswathi',
    deadline: '2026-10-20',
    capacity: 50,
    registeredCount: 1,
    fee: 0,
    creditRequirement: 0,
    creditsAwarded: 1,
    creditCategory: 'EE',
    status: 'Approved',
    published: false,
    isCompleted: true,
    completionDate: '2026-10-23',
    requiresStudentApproval: false,
    staffId: 'usr_staff_1',
    staffName: 'Dr. S. Hemaswathi',
    department: 'Information Technology',
  },
];

const INITIAL_REGISTRATIONS: Registration[] = [
  {
    id: 'reg_1',
    eventId: 'evt_2',
    eventTitle: 'Full Stack Cloud Native Development with Next.js & Kubernetes',
    studentId: 'usr_student_1',
    studentName: 'IKLASH AHAMED N',
    registerNumber: '9923008152',
    department: 'B.Tech. / Information Technology',
    bookingStatus: 'Confirmed',
    paymentStatus: 'Credits Deducted',
    amountOrCreditsPaid: '2 Credits',
    passCode: 'PASS-IT-9923-EVT2',
    registeredAt: '2026-10-15',
    attended: true,
  },
  {
    id: 'reg_2',
    eventId: 'evt_1',
    eventTitle: 'National Level AI & Deep Learning Hackathon 2026',
    studentId: 'usr_student_1',
    studentName: 'IKLASH AHAMED N',
    registerNumber: '9923008152',
    department: 'B.Tech. / Information Technology',
    bookingStatus: 'Confirmed',
    paymentStatus: 'Paid',
    amountOrCreditsPaid: '₹150.00',
    passCode: 'PASS-IT-9923-EVT1',
    registeredAt: '2026-10-25',
    attended: false,
  },
  ...[
    {
      id: 'demo_cert_reg_1',
      eventId: 'demo_cert_evt_1',
      eventTitle: 'Applied Machine Learning Project Showcase',
      registeredAt: '2026-09-25',
    },
    {
      id: 'demo_cert_reg_2',
      eventId: 'demo_cert_evt_2',
      eventTitle: 'Robotics and Automation Design Sprint',
      registeredAt: '2026-10-01',
    },
    {
      id: 'demo_cert_reg_3',
      eventId: 'demo_cert_evt_3',
      eventTitle: 'Cloud Security and DevOps Essentials',
      registeredAt: '2026-10-08',
    },
    {
      id: 'demo_cert_reg_4',
      eventId: 'demo_cert_evt_4',
      eventTitle: 'Campus Innovation and Leadership Forum',
      registeredAt: '2026-10-15',
    },
  ].map((registration) => ({
    ...registration,
    studentId: 'usr_student_1',
    studentName: 'IKLASH AHAMED N',
    registerNumber: '9923008152',
    department: 'B.Tech. / Information Technology',
    bookingStatus: 'Confirmed' as const,
    paymentStatus: 'Free' as const,
    amountOrCreditsPaid: 'Free',
    passCode: `PASS-${registration.id}`,
    attended: true,
  })),
];

const INITIAL_CERTIFICATES: CertificateItem[] = [
  {
    id: 'cert_1',
    verificationId: 'CERT-KLU-2026-88412',
    eventId: 'evt_2',
    eventTitle: 'Full Stack Cloud Native Development with Next.js & Kubernetes',
    studentId: 'usr_student_1',
    studentName: 'IKLASH AHAMED N',
    registerNumber: '9923008152',
    issueDate: '2026-10-22',
    department: 'B.Tech. / Information Technology',
    gradeOrRemarks: 'Distinction / Completed with 100% Attendance',
  },
  {
    id: 'cert_2',
    verificationId: 'CERT-KLU-2026-31847',
    eventId: 'sample_evt_2',
    eventTitle: 'National Level AI & Deep Learning Hackathon 2026',
    studentId: 'usr_student_1',
    studentName: 'IKLASH AHAMED N',
    registerNumber: '9923008152',
    issueDate: '2026-11-18',
    department: 'B.Tech. / Information Technology',
    gradeOrRemarks: 'Certificate of Participation',
  },
  {
    id: 'cert_3',
    verificationId: 'CERT-KLU-2026-52961',
    eventId: 'sample_evt_3',
    eventTitle: 'Internet of Things Sensor Interfacing Workshop',
    studentId: 'usr_student_1',
    studentName: 'IKLASH AHAMED N',
    registerNumber: '9923008152',
    issueDate: '2026-09-12',
    department: 'B.Tech. / Information Technology',
    gradeOrRemarks: 'Successfully Completed',
  },
  {
    id: 'cert_4',
    verificationId: 'CERT-KLU-2026-74603',
    eventId: 'sample_evt_4',
    eventTitle: 'Web Development Skills Workshop',
    studentId: 'usr_student_1',
    studentName: 'IKLASH AHAMED N',
    registerNumber: '9923008152',
    issueDate: '2026-08-20',
    department: 'B.Tech. / Information Technology',
    gradeOrRemarks: 'Certificate of Participation',
  },
  {
    id: 'cert_5',
    verificationId: 'CERT-KLU-2026-91528',
    eventId: 'sample_evt_5',
    eventTitle: 'Robotics and Automation Hackathon',
    studentId: 'usr_student_1',
    studentName: 'IKLASH AHAMED N',
    registerNumber: '9923008152',
    issueDate: '2026-07-14',
    department: 'B.Tech. / Information Technology',
    gradeOrRemarks: 'Successfully Completed',
  },
];

const INITIAL_CREDIT_TRANSACTIONS: CreditTransaction[] = [
  {
    id: 'tx_1',
    date: '2026-10-01',
    amount: 50,
    type: 'CREDIT',
    description: 'Semester Academic Activity Credit Allocation',
  },
  {
    id: 'tx_2',
    date: '2026-10-15',
    amount: 2,
    type: 'DEBIT',
    description: 'Registration fee for Cloud Native Development Workshop',
    eventId: 'evt_2',
  },
  {
    id: 'tx_3',
    date: '2026-10-22',
    amount: 1,
    type: 'CREDIT',
    description: 'Completion reward for Cloud Native Workshop',
    eventId: 'evt_2',
  },
];

const INITIAL_ANNOUNCEMENTS: Announcement[] = [
  {
    id: 'ann_1',
    title: 'Students can access SIS outside the campus using address: http://sis.kalasalingam.ac.in/',
    content: 'Ensure you connect via college VPN or registered IP for secure semester hall ticket downloads and portal services.',
    category: 'GENERAL',
    date: '2026-10-28',
    author: 'Office of COE',
  },
  {
    id: 'ann_2',
    title: 'Registrations Open: National Level AI & Deep Learning Hackathon 2026',
    content: 'Limited 120 seats available. Cash prizes up to ₹50,000 for top 3 teams. Students earn 2 extra academic activity credits.',
    category: 'EVENT',
    date: '2026-10-27',
    author: 'Department of IT',
  },
  {
    id: 'ann_3',
    title: 'Notice regarding suggestions related to Academic Activities',
    content: 'Students can send emails regarding any suggestions related to Academic Activities to coe@klu.ac.in.',
    category: 'URGENT',
    date: '2026-10-25',
    author: 'Academic Dean',
  },
];

const INITIAL_AUDIT_LOGS: AuditLogItem[] = [
  {
    id: 'log_1',
    action: 'EVENT_APPROVED',
    actorName: 'Dr. R. Venkataraman (Dean)',
    actorRole: 'MANAGEMENT',
    details: 'Approved event "National Level AI & Deep Learning Hackathon 2026" with 120 capacity.',
    timestamp: '2026-10-12 11:30 AM',
  },
  {
    id: 'log_2',
    action: 'CERTIFICATE_GENERATED',
    actorName: 'Dr. S. Hemaswathi',
    actorRole: 'STAFF',
    details: 'Generated 52 certificates for "Full Stack Cloud Native Development" workshop.',
    timestamp: '2026-10-22 04:15 PM',
  },
];

const AppContext = createContext<AppContextType | undefined>(undefined);

export function AppProvider({ children }: { children: React.ReactNode }) {
  const [currentRole, setCurrentRole] = useState<Role>('STUDENT');
  const [activeClub, setActiveClub] = useState<(typeof CLUBS)[number]>(CLUBS[0]);
  const [events, setEvents] = useState<EventItem[]>(INITIAL_EVENTS);
  const [registrations, setRegistrations] = useState<Registration[]>(INITIAL_REGISTRATIONS);
  const [creditBalance, setCreditBalance] = useState<number>(49); // 50 - 2 + 1
  const [creditTransactions, setCreditTransactions] = useState<CreditTransaction[]>(INITIAL_CREDIT_TRANSACTIONS);
  const [announcements, setAnnouncements] = useState<Announcement[]>(INITIAL_ANNOUNCEMENTS);
  const [certificates, setCertificates] = useState<CertificateItem[]>(INITIAL_CERTIFICATES);
  const [auditLogs, setAuditLogs] = useState<AuditLogItem[]>(INITIAL_AUDIT_LOGS);
  const [workspaceEventIds, setWorkspaceEventIds] = useState<string[]>(
    INITIAL_EVENTS.map((event) => event.id)
  );
  const [workspaceItems, setWorkspaceItems] = useState<WorkspaceItem[]>([]);
  const localProposalIds = useRef(new Set<string>());
  const [databaseMode, setDatabaseMode] = useState<'loading' | 'database' | 'local'>('loading');

  const currentUser = currentRole === 'CLUB' ? CLUB_USERS[activeClub] : DEFAULT_USERS[currentRole];

  // Live Aiven PostgreSQL Synchronization
  useEffect(() => {
    async function loadDbData() {
      try {
        const res = await fetch('/api/data');
        const json = await res.json() as DbApiResponse;
        if (!res.ok || !json.success || !json.data) {
          throw new Error(json.error || 'Could not load persisted portal data.');
        }
        const data = json.data;
        setDatabaseMode(data.events.length > 0 ? 'database' : 'local');
          const {
            events: dbEvents,
            registrations: dbRegistrations,
            creditAccounts,
            announcements: dbAnn,
            certificates: dbCerts,
          } = data;
          if (dbEvents.length > 0) {
            const databaseEvents: EventItem[] = dbEvents.map((e) => ({
                id: e.id,
                title: e.title,
                type: e.type === 'Hackathon' ? 'Hackathon' : 'Workshop',
                description: e.description,
                date: e.date,
                time: e.time,
                venue: e.venue,
                club: CLUBS.find((clubName) => clubName === e.club) ?? CLUBS[0],
                coordinator: e.coordinator || e.staff?.name || 'Event Coordinator',
                deadline: e.deadline,
                capacity: e.capacity,
                registeredCount: e.registeredCount,
                fee: Number(e.fee),
                creditRequirement: e.creditRequirement === 0 ? 0 : e.creditRequirement === 1 ? 1 : 2,
                creditsAwarded: e.creditsAwarded === 1 ? 1 : 2,
                creditCategory: e.creditCategory === 'UE' || e.creditCategory === 'PE' ? e.creditCategory : 'EE',
                status:
                  e.status === 'APPROVED'
                    ? 'Approved'
                    : e.status === 'CHANGES_REQUESTED'
                    ? 'Changes Requested'
                    : e.status === 'REJECTED'
                    ? 'Rejected'
                    : 'Pending',
                published: e.published,
                isCompleted: e.isCompleted,
                completionDate: e.completionDate ?? undefined,
                requiresStudentApproval: e.requiresStudentApproval,
                staffId: e.staffId,
                staffName: e.staff?.name || 'Dr. S. Hemaswathi',
                department: e.staff?.department || 'Information Technology',
                managementComments: e.managementComments ?? undefined,
              }));
            const databaseEventIds = new Set(databaseEvents.map((event) => event.id));
            setEvents((previous) => [
              ...previous.filter((event) => (
                (localProposalIds.current.has(event.id) || event.id.startsWith('demo_cert_evt_')) &&
                !databaseEventIds.has(event.id)
              )),
              ...databaseEvents,
            ]);
          }
          if (creditAccounts.length > 0) {
            const studentAcct = creditAccounts.find((account) => account.studentId === 'usr_student_1');
            if (studentAcct) {
              setCreditBalance(studentAcct.currentBalance);
              if (studentAcct.transactions && studentAcct.transactions.length > 0) {
                setCreditTransactions(
                  studentAcct.transactions.map((transaction) => ({
                    id: transaction.id,
                    date: new Date(transaction.timestamp).toISOString().split('T')[0],
                    amount: transaction.amount,
                    type: transaction.type,
                    description: transaction.description,
                    eventId: transaction.eventId || undefined,
                  }))
                );
              }
            }
          }
          const databaseRegistrations = dbRegistrations.map((registration): Registration => ({
              id: registration.id,
              eventId: registration.eventId,
              eventTitle: registration.event.title,
              studentId: registration.studentId,
              studentName: registration.student.name,
              registerNumber: registration.student.studentProfile?.registerNumber || registration.student.identifier,
              department: registration.student.department,
              bookingStatus: registration.bookingStatus === 'CONFIRMED'
                ? 'Confirmed'
                : registration.bookingStatus === 'CANCELLED' ? 'Cancelled' : 'Pending Approval',
              paymentStatus: registration.paymentStatus === 'Paid' ? 'Paid'
                : registration.paymentStatus === 'Credits Deducted' ? 'Credits Deducted' : 'Free',
              amountOrCreditsPaid: registration.amountPaid || 'Free',
              passCode: registration.passCode,
              registeredAt: new Date(registration.registeredAt).toISOString().split('T')[0],
              attended: registration.attendance?.attended ?? false,
              managementApprovalRemarks: registration.bookingApproval?.remarks || undefined,
            }));
          const databaseRegistrationIds = new Set(databaseRegistrations.map((registration) => registration.id));
          setRegistrations([
            ...INITIAL_REGISTRATIONS.filter((registration) => (
              registration.id.startsWith('demo_cert_reg_') &&
              !databaseRegistrationIds.has(registration.id)
            )),
            ...databaseRegistrations,
          ]);
          if (dbAnn.length > 0) {
            setAnnouncements(
              dbAnn.map((announcement) => ({
                id: announcement.id,
                title: announcement.title,
                content: announcement.content,
                category: announcement.category,
                date: new Date(announcement.createdAt).toISOString().split('T')[0],
                author: announcement.author,
              }))
            );
          }
          if (dbCerts.length > 0) {
            const databaseCertificates = dbCerts.map((certificate) => ({
                id: certificate.id,
                verificationId: certificate.verificationId,
                eventId: certificate.eventId,
                eventTitle: certificate.eventTitle || 'Certified University Event',
                studentId: certificate.studentId,
                studentName: certificate.studentName,
                registerNumber: certificate.registerNumber,
                issueDate: certificate.issueDate,
                department: certificate.department,
                gradeOrRemarks: certificate.gradeOrRemarks,
              }));
            const knownVerificationIds = new Set(databaseCertificates.map((certificate) => certificate.verificationId));
            setCertificates([
              ...databaseCertificates,
              ...INITIAL_CERTIFICATES.filter((certificate) => !knownVerificationIds.has(certificate.verificationId)),
            ].slice(0, 5));
          }
          setWorkspaceEventIds((previous) => {
            const databaseWorkspaceIds = data.workspaces.map((workspace) => workspace.eventId);
            return dbEvents.length > 0
              ? databaseWorkspaceIds
              : Array.from(new Set([...previous, ...databaseWorkspaceIds]));
          });
          setWorkspaceItems(
            data.workspaces.flatMap((workspace) =>
              workspace.items.map((item) => ({
                id: item.id,
                eventId: workspace.eventId,
                type: item.type as WorkspaceItemType,
                title: item.title,
                content: item.content,
                url: item.url || undefined,
                author: item.author,
                createdAt: item.createdAt,
              }))
            )
          );
      } catch (err) {
        console.warn('Fallback to local state:', err);
        setDatabaseMode('local');
      }
    }
    loadDbData();
  }, []);

  const logAction = (action: string, details: string) => {
    const newLog: AuditLogItem = {
      id: `log_${Date.now()}`,
      action,
      actorName: currentUser.name,
      actorRole: currentRole,
      details,
      timestamp: new Date().toLocaleString(),
    };
    setAuditLogs((prev) => [newLog, ...prev]);
  };

  const raiseEvent: AppContextType['raiseEvent'] = (eventData) => {
    if (!isVenueTimeAvailable(eventData, events)) {
      return {
        success: false,
        message: 'That venue is already requested for an overlapping event. Choose another venue or time.',
      };
    }

    const localEventId = `local_evt_${Date.now()}`;
    localProposalIds.current.add(localEventId);
    const newEvent: EventItem = {
      ...eventData,
      id: localEventId,
      registeredCount: 0,
      isCompleted: false,
      published: false,
      staffId: currentUser.id,
      staffName: currentUser.name,
      department: currentUser.department,
    };
    setEvents((prev) => [newEvent, ...prev]);
    setWorkspaceEventIds((previous) => previous.includes(localEventId) ? previous : [...previous, localEventId]);
    logAction('RAISE_EVENT_PROPOSAL', `Submitted approval request for "${newEvent.title}"`);

    if (databaseMode !== 'database') {
      return { success: true, message: `Event "${newEvent.title}" submitted for academic approval in demo mode.` };
    }

    // Synchronize to Aiven PostgreSQL in background
    fetch('/api/events', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        action: 'CREATE_PROPOSAL',
        ...eventData,
        staffId: currentUser.id,
        actorName: currentUser.name,
        actorRole: currentRole,
      }),
    })
      .then(async (response) => {
        const result = await response.json();
        if (!response.ok) throw new Error(result.error || 'Could not save event proposal.');
        if (result.event?.id) {
          localProposalIds.current.delete(newEvent.id);
          localProposalIds.current.add(result.event.id);
          setEvents((previous) => previous.map((event) => event.id === newEvent.id ? { ...event, id: result.event.id } : event));
          setWorkspaceEventIds((previous) => [
            ...previous.filter((workspaceEventId) => workspaceEventId !== newEvent.id),
            result.event.id,
          ]);
        }
      })
      .catch((error: unknown) => console.error('Could not persist event proposal:', error));
    return { success: true, message: `Event "${newEvent.title}" submitted for academic approval.` };
  };

  const updateEvent: AppContextType['updateEvent'] = async (id, updates) => {
    if (databaseMode !== 'database') {
      setEvents((previous) => previous.map((event) => (
        event.id === id ? { ...event, ...updates, status: 'Pending', published: false } : event
      )));
      logAction('EVENT_UPDATED', `Resubmitted event proposal "${updates.title || id}" in demo mode.`);
      return { success: true, message: 'Proposal resubmitted in demo mode.' };
    }

    try {
      const response = await fetch('/api/events', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'RESUBMIT_PROPOSAL',
          eventId: id,
          ...updates,
          staffId: currentUser.id,
          actorName: currentUser.name,
        }),
      });
      const result = await response.json() as { success: boolean; error?: string; event?: { id: string } };
      if (!response.ok || !result.success) {
        return { success: false, message: result.error || 'Could not resubmit the proposal.' };
      }

      const persistedId = result.event?.id ?? id;
      if (persistedId !== id) {
        localProposalIds.current.delete(id);
        localProposalIds.current.add(persistedId);
      }
      setEvents((previous) => previous.map((event) => (
        event.id === id ? { ...event, id: persistedId, ...updates, status: 'Pending', published: false } : event
      )));
      logAction('EVENT_UPDATED', `Resubmitted event proposal "${updates.title || id}" for management approval.`);
      return { success: true, message: 'Proposal resubmitted for management approval.' };
    } catch (error: unknown) {
      console.error('Could not resubmit event proposal:', error);
      return { success: false, message: 'Could not reach the server to resubmit the proposal.' };
    }
  };

  const reviewEvent: AppContextType['reviewEvent'] = async (id, status, comments) => {
    const event = events.find((item) => item.id === id);
    const reviewComment = comments?.trim() ?? '';
    if (status === 'Changes Requested' && !reviewComment) {
      return { success: false, message: 'Explain what changes are required before requesting revisions.' };
    }
    if (status === 'Approved' && event && !isVenueTimeAvailable(event, events, id)) {
      logAction('EVENT_APPROVAL_BLOCKED', `Venue conflict prevented approval for "${event.title}".`);
      return {
        success: false,
        message: 'Approval blocked: another pending or approved event overlaps this venue and time.',
      };
    }

    if (!event) return { success: false, message: 'Event not found in the current event list.' };

    if (databaseMode !== 'database') {
      setEvents((previous) => previous.map((item) => item.id === id
        ? { ...item, status, managementComments: reviewComment || item.managementComments, published: status === 'Approved' }
        : item));
      setWorkspaceEventIds((previous) => previous.includes(id) ? previous : [...previous, id]);
      logAction('EVENT_REVIEWED', `Marked event "${id}" as ${status} in demo mode.`);
      return { success: true, message: `Event ${status.toLowerCase()} in demo mode.` };
    }

    try {
      const response = await fetch('/api/events', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'REVIEW_EVENT',
          eventId: id,
          event,
          status: status.toUpperCase().replace(/ /g, '_'),
          remarks: reviewComment,
          reviewerId: currentUser.id,
          reviewerName: currentUser.name,
        }),
      });
      const result = await response.json() as {
        success: boolean;
        error?: string;
        event?: { id: string };
      };
      if (!response.ok || !result.success) {
        return { success: false, message: result.error || 'Could not save event decision.' };
      }

      const persistedId = result.event?.id ?? id;
      if (persistedId !== id) {
        localProposalIds.current.delete(id);
        localProposalIds.current.add(persistedId);
      }
      setEvents((previous) => previous.map((item) => item.id === id
        ? { ...item, id: persistedId, status, managementComments: reviewComment || item.managementComments, published: status === 'Approved' }
        : item));
      setWorkspaceEventIds((previous) => [
        ...previous.filter((workspaceEventId) => workspaceEventId !== id),
        persistedId,
      ]);
      logAction('EVENT_REVIEWED', `Marked event "${persistedId}" as ${status}. Notes: ${reviewComment || 'None'}`);
      return { success: true, message: `Event ${status.toLowerCase()}.` };
    } catch (error: unknown) {
      console.error('Could not persist event decision:', error);
      return { success: false, message: 'Could not reach the server to save the event decision.' };
    }
  };

  const completeEvent: AppContextType['completeEvent'] = (id) => {
    const evt = events.find((e) => e.id === id);
    if (!evt) return { success: false, message: 'Event not found.' };

    const eventDate = new Date(evt.date);
    const today = new Date();
    today.setHours(0, 0, 0, 0);

    // Business rule: Event must have finished
    if (eventDate > today) {
      return {
        success: false,
        message: 'Validation failed: Cannot complete an upcoming event before its scheduled date.',
      };
    }

    setEvents((prev) =>
      prev.map((e) =>
        e.id === id
          ? { ...e, isCompleted: true, completionDate: new Date().toISOString().split('T')[0] }
          : e
      )
    );
    logAction('EVENT_COMPLETED', `Marked "${evt.title}" as completed. Attendance locked.`);
    return { success: true, message: 'Event successfully marked as completed!' };
  };

  const toggleAttendance: AppContextType['toggleAttendance'] = (registrationId) => {
    setRegistrations((prev) =>
      prev.map((r) => {
        if (r.id === registrationId) {
          const newStatus = !r.attended;
          return { ...r, attended: newStatus };
        }
        return r;
      })
    );
  };

  const generateCertificates: AppContextType['generateCertificates'] = (eventId) => {
    const evt = events.find((e) => e.id === eventId);
    if (!evt || !evt.isCompleted) return 0;

    const attendedRegistrations = registrations.filter(
      (r) => r.eventId === eventId && r.attended
    );

    let generatedCount = 0;
    const newCertificates: CertificateItem[] = [];

    attendedRegistrations.forEach((reg) => {
      const alreadyHas = certificates.some(
        (c) => c.eventId === eventId && c.studentId === reg.studentId
      );
      if (!alreadyHas) {
        newCertificates.push({
          id: `cert_${Date.now()}_${Math.floor(Math.random() * 1000)}`,
          verificationId: `CERT-KLU-2026-${Math.floor(10000 + Math.random() * 90000)}`,
          eventId: evt.id,
          eventTitle: evt.title,
          studentId: reg.studentId,
          studentName: reg.studentName,
          registerNumber: reg.registerNumber,
          issueDate: new Date().toISOString().split('T')[0],
          department: reg.department,
          gradeOrRemarks: 'Participated & Successfully Completed with Verified Attendance',
        });
        generatedCount++;
      }
    });

    if (newCertificates.length > 0) {
      setCertificates((prev) => [...newCertificates, ...prev]);
      logAction('CERTIFICATES_ISSUED', `Generated ${generatedCount} certificates for "${evt.title}"`);
    }

    return generatedCount;
  };

  const bookEvent: AppContextType['bookEvent'] = (eventId, paymentMethod) => {
    const evt = events.find((e) => e.id === eventId);
    if (!evt) return { success: false, message: 'Event not found.' };

    if (!evt.published || evt.status !== 'Approved') {
      return { success: false, message: 'This event is not published or approved for booking.' };
    }
    if (!workspaceEventIds.includes(eventId)) {
      return { success: false, message: 'This event workspace is not available yet.' };
    }

    if (evt.registeredCount >= evt.capacity) {
      return { success: false, message: 'Event capacity is full. Registrations closed.' };
    }

    const alreadyBooked = registrations.some(
      (r) => r.eventId === eventId && r.studentId === currentUser.id && r.bookingStatus !== 'Cancelled'
    );
    if (alreadyBooked) {
      return { success: false, message: 'You have already booked this event.' };
    }

    // Payment or Credit checks
    let paymentDesc = 'Free';
    if (paymentMethod === 'credits' && evt.creditRequirement > 0) {
      if (creditBalance < evt.creditRequirement) {
        return { success: false, message: `Insufficient credits. Required: ${evt.creditRequirement}, Available: ${creditBalance}` };
      }
      setCreditBalance((prev) => prev - evt.creditRequirement);
      paymentDesc = `${evt.creditRequirement} Credits`;
      
      const tx: CreditTransaction = {
        id: `tx_${Date.now()}`,
        date: new Date().toISOString().split('T')[0],
        amount: evt.creditRequirement,
        type: 'DEBIT',
        description: `Registration deduction for ${evt.title}`,
        eventId: evt.id,
      };
      setCreditTransactions((prev) => [tx, ...prev]);
    } else if (evt.fee > 0) {
      paymentDesc = `₹${evt.fee}.00 (Demo Paid)`;
    }

    const initialBookingStatus = 'Confirmed';
    const passCode = `PASS-${DEFAULT_STUDENT_PROFILE.section}-${currentUser.identifier.slice(-4)}-${Math.floor(1000 + Math.random() * 9000)}`;

    const newReg: Registration = {
      id: `reg_${Date.now()}`,
      eventId: evt.id,
      eventTitle: evt.title,
      studentId: currentUser.id,
      studentName: currentUser.name,
      registerNumber: currentUser.identifier,
      department: currentUser.department,
      bookingStatus: initialBookingStatus,
      paymentStatus: paymentMethod === 'credits' ? 'Credits Deducted' : evt.fee > 0 ? 'Paid' : 'Free',
      amountOrCreditsPaid: paymentDesc,
      passCode,
      registeredAt: new Date().toISOString().split('T')[0],
      attended: false,
    };

    setRegistrations((prev) => [newReg, ...prev]);
    setEvents((prev) =>
      prev.map((e) => (e.id === eventId ? { ...e, registeredCount: e.registeredCount + 1 } : e))
    );

    logAction('EVENT_REGISTERED', `Student ${currentUser.name} (${currentUser.identifier}) booked "${evt.title}"`);
    if (databaseMode !== 'database') {
      return {
        success: true,
        message: 'Registration confirmed in demo mode. You can now access the event workspace and digital pass.',
      };
    }

    fetch('/api/bookings', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'BOOK_EVENT', eventId, studentId: currentUser.id, paymentMethod }),
    })
      .then(async (response) => {
        const result = await response.json();
        if (!response.ok) throw new Error(result.error || 'Could not save event registration.');
      })
      .catch((error: unknown) => console.error('Could not persist event registration:', error));
    return {
      success: true,
      message: 'Registration confirmed! You can now access the event workspace and digital pass.',
    };
  };

  const cancelBooking: AppContextType['cancelBooking'] = (registrationId) => {
    const reg = registrations.find((r) => r.id === registrationId);
    if (!reg) return { success: false, message: 'Booking not found.' };

    const evt = events.find((e) => e.id === reg.eventId);
    if (evt && evt.isCompleted) {
      return { success: false, message: 'Cannot cancel booking for a completed event.' };
    }

    setRegistrations((prev) =>
      prev.map((r) => (r.id === registrationId ? { ...r, bookingStatus: 'Cancelled' } : r))
    );

    if (evt) {
      setEvents((prev) =>
        prev.map((e) => (e.id === evt.id ? { ...e, registeredCount: Math.max(0, e.registeredCount - 1) } : e))
      );
    }

    logAction('BOOKING_CANCELLED', `Cancelled booking for event ID: ${reg.eventId}`);
    return { success: true, message: 'Booking successfully cancelled.' };
  };

  const reviewBooking: AppContextType['reviewBooking'] = (registrationId, status, remarks) => {
    setRegistrations((prev) =>
      prev.map((r) =>
        r.id === registrationId
          ? { ...r, bookingStatus: status, managementApprovalRemarks: remarks }
          : r
      )
    );
    logAction('STUDENT_BOOKING_REVIEWED', `Marked booking ID ${registrationId} as ${status}. Remarks: ${remarks || 'None'}`);
  };

  const toggleEventPublish: AppContextType['toggleEventPublish'] = (eventId) => {
    setEvents((prev) =>
      prev.map((e) => {
        if (e.id === eventId) {
          if (e.status !== 'Approved') return e;
          return { ...e, published: !e.published };
        }
        return e;
      })
    );
  };

  const addWorkspaceItem: AppContextType['addWorkspaceItem'] = (eventId, type, title, content, url) => {
    if (!workspaceEventIds.includes(eventId)) {
      throw new Error('Workspace items can only be added after event approval.');
    }
    const item: WorkspaceItem = {
      id: `workspace_item_${Date.now()}`,
      eventId,
      type,
      title: title.trim(),
      content: content.trim(),
      url: url?.trim() || undefined,
      author: currentUser.name,
      createdAt: new Date().toISOString(),
    };
    setWorkspaceItems((previous) => [item, ...previous]);
    logAction('WORKSPACE_ITEM_ADDED', `Added ${type.toLowerCase()} "${item.title}" to an event workspace.`);
    if (databaseMode !== 'database') return;

    fetch('/api/workspaces', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        eventId,
        type,
        title: item.title,
        content: item.content,
        url: item.url,
        author: item.author,
      }),
    })
      .then(async (response) => {
        const result = await response.json();
        if (!response.ok) throw new Error(result.error || 'Could not save workspace item.');
      })
      .catch((error: unknown) => console.error('Could not persist workspace item:', error));
  };

  return (
    <AppContext.Provider
      value={{
        currentRole,
        setCurrentRole,
        activeClub,
        setActiveClub,
        currentUser,
        studentProfile: DEFAULT_STUDENT_PROFILE,
        events,
        registrations,
        creditBalance,
        creditTransactions,
        announcements,
        certificates,
        auditLogs,
        workspaceEventIds,
        workspaceItems,
        raiseEvent,
        updateEvent,
        reviewEvent,
        completeEvent,
        toggleAttendance,
        generateCertificates,
        bookEvent,
        cancelBooking,
        reviewBooking,
        toggleEventPublish,
        addWorkspaceItem,
      }}
    >
      {children}
    </AppContext.Provider>
  );
}

export function useApp() {
  const context = useContext(AppContext);
  if (!context) {
    throw new Error('useApp must be used within an AppProvider');
  }
  return context;
}
