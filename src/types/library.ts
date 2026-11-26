export type UserRole = 'admin' | 'librarian' | 'student';

export type BookAvailability = 'Available' | 'Issued';

export type TransactionStatus = 'Issued' | 'Returned';

export type RequestStatus = 'Pending' | 'Approved' | 'Rejected';

/** Configurable loan period in days (default: 14 days from issue date). */
export const DEFAULT_LOAN_DAYS = 14;

/** Available university CSE department options for student registration. */
export const DEPARTMENTS = [
  'CSE',
  'CSE (AI)',
  'CSE (Data Science)',
  'CSE (Cyber Security)',
  'CSE (IoT)',
] as const;

export interface Book {
  Book_ID: string;
  Title: string;
  Author: string;
  Publisher: string;
  Availability: BookAvailability;
}

export interface Student {
  Student_ID: string;
  Student_Name: string;
  Department: string;
  Email: string;
}

export interface Transaction {
  Transaction_ID: string;
  Book_ID: string;
  Student_ID: string;
  Student_Email: string;
  Issue_Date: string; // YYYY-MM-DD
  Due_Date: string;   // YYYY-MM-DD
  Return_Date: string; // "" when Issued, YYYY-MM-DD when Returned
  Status: TransactionStatus;
}

export interface UserAccount {
  uid: string;
  name: string;
  email: string;
  role: UserRole;
  studentId: string;
  active: boolean;
}

export interface BookRequest {
  id: string;
  Book_ID: string;
  Student_ID: string;
  userId: string;
  Status: RequestStatus;
  createdAt: Date | null;
}

export interface ActivityLogEntry {
  id: string;
  user: string;
  userId: string;
  action: string;
  timestamp: Date | null;
}

export interface RoleAssignment {
  id: string;
  email: string;
  role: UserRole;
  studentId: string;
  createdBy: string;
  createdAt: Date | null;
}

export type AppRoute =
  | 'dashboard'
  | 'search'
  | 'books'
  | 'members'
  | 'issue'
  | 'requests'
  | 'return'
  | 'reports'
  | 'users';
