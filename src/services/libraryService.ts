import { User as FirebaseUser } from 'firebase/auth';
import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  onSnapshot,
  orderBy,
  query,
  runTransaction,
  serverTimestamp,
  setDoc,
  Timestamp,
  Unsubscribe,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import { auth, db } from '../firebase/firebase';
import { handleFirestoreError, OperationType } from '../firebase/firestoreError';
import {
  ActivityLogEntry,
  Book,
  BookRequest,
  DEFAULT_LOAN_DAYS,
  RoleAssignment,
  Student,
  Transaction,
  UserAccount,
  UserRole,
} from '../types/library';
import { buildSampleTransactions, SAMPLE_BOOKS, SAMPLE_STUDENTS } from './sampleData';
import {
  addDaysISO,
  FIELD_LIMITS,
  generateTransactionId,
  getTodayISO,
  isValidDateString,
  isValidEmail,
  isValidId,
  normalizeEmail,
  sanitizeId,
  sanitizeText,
  toEmailKey,
} from './validation';

const BOOTSTRAP_ADMIN_EMAIL = 'karthiknarayanam25@gmail.com';

// =============================================================================
// Activity Log Helper (Append-only Audit Trail)
// =============================================================================

export async function logActivity(userLabel: string, action: string): Promise<void> {
  const uid = auth.currentUser?.uid;
  if (!uid) return;
  try {
    await addDoc(collection(db, 'activityLog'), {
      user: sanitizeText(userLabel || auth.currentUser?.email || 'User', FIELD_LIMITS.EMAIL_MAX),
      userId: uid,
      action: sanitizeText(action, FIELD_LIMITS.ACTION_MAX),
      timestamp: serverTimestamp(),
    });
  } catch (error) {
    // Logging should never crash a primary operation, but record in console for diagnostics
    console.warn('Activity log write skipped:', error);
  }
}

export function subscribeActivityLog(
  onData: (entries: ActivityLogEntry[]) => void,
  onError: (error: Error) => void
): Unsubscribe {
  const q = query(collection(db, 'activityLog'), orderBy('timestamp', 'desc'), limit(150));
  return onSnapshot(
    q,
    (snap) => {
      const entries: ActivityLogEntry[] = snap.docs.map((d) => {
        const data = d.data();
        const ts = data.timestamp as Timestamp | null;
        return {
          id: d.id,
          user: String(data.user || ''),
          userId: String(data.userId || ''),
          action: String(data.action || ''),
          timestamp: ts ? ts.toDate() : null,
        };
      });
      onData(entries);
    },
    (err) => {
      try {
        handleFirestoreError(err, OperationType.LIST, 'activityLog');
      } catch (wrapped) {
        onError(wrapped as Error);
      }
    }
  );
}

// =============================================================================
// User Profile Sync & First-User Admin Bootstrap
// =============================================================================

export async function syncUserProfileOnSignIn(firebaseUser: FirebaseUser): Promise<UserAccount> {
  const uid = firebaseUser.uid;
  const email = normalizeEmail(firebaseUser.email || '');
  const displayName = sanitizeText(
    firebaseUser.displayName || email.split('@')[0] || 'Library User',
    FIELD_LIMITS.USER_NAME_MAX
  );

  if (!email) {
    throw new Error('Signed-in account does not have a valid email address.');
  }

  const userRef = doc(db, 'users', uid);

  try {
    const existingSnap = await getDoc(userRef);

    if (existingSnap.exists()) {
      const data = existingSnap.data() as UserAccount;
      // Auto-link student record if user is a student and not yet linked
      if (data.active && data.role === 'student' && !data.studentId) {
        const matchedStudentId = await findStudentIdByEmail(email);
        if (matchedStudentId) {
          await updateDoc(userRef, { studentId: matchedStudentId });
          const updated: UserAccount = { ...data, studentId: matchedStudentId };
          await logActivity(email, `Signed in and linked to student ${matchedStudentId}`);
          return updated;
        }
      }
      if (data.active) {
        await logActivity(email, `Signed in (${data.role})`);
      }
      return data;
    }

    // First-time sign-in: check bootstrap singleton
    const bootstrapRef = doc(db, 'meta', 'bootstrap');
    const bootstrapSnap = await getDoc(bootstrapRef);

    if (!bootstrapSnap.exists()) {
      // Very first user ever -> bootstrap as Administrator atomically
      const createdAccount: UserAccount = {
        uid,
        name: displayName,
        email,
        role: 'admin',
        studentId: '',
        active: true,
      };
      await runTransaction(db, async (tx) => {
        const check = await tx.get(bootstrapRef);
        if (!check.exists()) {
          tx.set(bootstrapRef, {
            firstAdminUid: uid,
            createdAt: serverTimestamp(),
          });
          tx.set(userRef, createdAccount);
        } else {
          // Concurrent race lost: fall back to standard role resolution outside
          throw new Error('BOOTSTRAP_ALREADY_EXISTS');
        }
      });
      await logActivity(email, 'Signed in (Bootstrapped first Administrator)');
      return createdAccount;
    }

    // Subsequent sign-in: resolve role (runtime admin / pre-assigned role / student)
    let assignedRole: UserRole = email === BOOTSTRAP_ADMIN_EMAIL ? 'admin' : 'student';
    let preAssignedStudentId = '';

    const assignmentRef = doc(db, 'roleAssignments', toEmailKey(email));
    try {
      const assignmentSnap = await getDoc(assignmentRef);
      if (assignmentSnap.exists()) {
        const assignData = assignmentSnap.data();
        if (assignData.email === email && ['admin', 'librarian', 'student'].includes(assignData.role)) {
          assignedRole = assignData.role as UserRole;
          preAssignedStudentId = typeof assignData.studentId === 'string' ? assignData.studentId : '';
        }
      }
    } catch {
      // Ignore if no pre-assignment exists
    }

    // Auto-match registered student by email if applicable
    let matchedStudentId = '';
    if (assignedRole === 'student') {
      matchedStudentId = await findStudentIdByEmail(email);
      if (!matchedStudentId && preAssignedStudentId) {
        // Verify student doc matches email before self-linking under security rules
        try {
          const stSnap = await getDoc(doc(db, 'students', preAssignedStudentId));
          if (stSnap.exists() && stSnap.data().Email === email) {
            matchedStudentId = preAssignedStudentId;
          }
        } catch {
          matchedStudentId = '';
        }
      }
    }

    const newAccount: UserAccount = {
      uid,
      name: displayName,
      email,
      role: assignedRole,
      studentId: matchedStudentId,
      active: true,
    };

    await setDoc(userRef, newAccount);
    await logActivity(email, `First sign-in registered as ${assignedRole}`);
    return newAccount;
  } catch (error) {
    if (error instanceof Error && error.message === 'BOOTSTRAP_ALREADY_EXISTS') {
      return syncUserProfileOnSignIn(firebaseUser);
    }
    handleFirestoreError(error, OperationType.WRITE, `users/${uid}`);
  }
}

async function findStudentIdByEmail(email: string): Promise<string> {
  try {
    const q = query(collection(db, 'students'), where('Email', '==', normalizeEmail(email)));
    const snap = await getDocs(q);
    if (!snap.empty) {
      return snap.docs[0].id;
    }
    return '';
  } catch {
    return '';
  }
}

export function subscribeUserProfile(
  uid: string,
  onData: (account: UserAccount | null) => void,
  onError: (error: Error) => void
): Unsubscribe {
  return onSnapshot(
    doc(db, 'users', uid),
    (snap) => {
      if (!snap.exists()) {
        onData(null);
        return;
      }
      onData(snap.data() as UserAccount);
    },
    (err) => {
      try {
        handleFirestoreError(err, OperationType.GET, `users/${uid}`);
      } catch (wrapped) {
        onError(wrapped as Error);
      }
    }
  );
}

// =============================================================================
// Books Data Service
// =============================================================================

export function subscribeBooks(
  onData: (books: Book[]) => void,
  onError: (error: Error) => void
): Unsubscribe {
  return onSnapshot(
    collection(db, 'books'),
    (snap) => {
      const list: Book[] = snap.docs
        .map((d) => {
          const data = d.data();
          return {
            Book_ID: d.id,
            Title: String(data.Title || ''),
            Author: String(data.Author || ''),
            Publisher: String(data.Publisher || ''),
            Availability: (data.Availability === 'Issued' ? 'Issued' : 'Available') as Book['Availability'],
          };
        })
        .sort((a, b) => a.Book_ID.localeCompare(b.Book_ID));
      onData(list);
    },
    (err) => {
      try {
        handleFirestoreError(err, OperationType.LIST, 'books');
      } catch (wrapped) {
        onError(wrapped as Error);
      }
    }
  );
}

export async function addBook(
  input: { Book_ID: string; Title: string; Author: string; Publisher: string },
  actorLabel: string
): Promise<Book> {
  const Book_ID = sanitizeId(input.Book_ID);
  const Title = sanitizeText(input.Title, FIELD_LIMITS.BOOK_TITLE_MAX);
  const Author = sanitizeText(input.Author, FIELD_LIMITS.BOOK_AUTHOR_MAX);
  const Publisher = sanitizeText(input.Publisher, FIELD_LIMITS.BOOK_PUBLISHER_MAX);

  if (!isValidId(Book_ID)) {
    throw new Error('Book ID is required and may only contain letters, numbers, hyphens, and underscores.');
  }
  if (!Title || !Author || !Publisher) {
    throw new Error('All book fields (Book ID, Title, Author, Publisher) are required.');
  }

  const bookRef = doc(db, 'books', Book_ID);

  try {
    await runTransaction(db, async (tx) => {
      const existing = await tx.get(bookRef);
      if (existing.exists()) {
        throw new Error(`Book ID "${Book_ID}" already exists in the catalog.`);
      }
      tx.set(bookRef, {
        Title,
        Author,
        Publisher,
        Availability: 'Available',
      });
    });

    await logActivity(actorLabel, `Added book ${Book_ID} ("${Title}")`);
    return { Book_ID, Title, Author, Publisher, Availability: 'Available' };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `books/${Book_ID}`);
  }
}

export async function updateBook(
  bookId: string,
  updates: { Title: string; Author: string; Publisher: string },
  actorLabel: string
): Promise<void> {
  const Book_ID = sanitizeId(bookId);
  const Title = sanitizeText(updates.Title, FIELD_LIMITS.BOOK_TITLE_MAX);
  const Author = sanitizeText(updates.Author, FIELD_LIMITS.BOOK_AUTHOR_MAX);
  const Publisher = sanitizeText(updates.Publisher, FIELD_LIMITS.BOOK_PUBLISHER_MAX);

  if (!isValidId(Book_ID)) {
    throw new Error('Invalid Book ID.');
  }
  if (!Title || !Author || !Publisher) {
    throw new Error('Title, Author, and Publisher are all required.');
  }

  try {
    await updateDoc(doc(db, 'books', Book_ID), { Title, Author, Publisher });
    await logActivity(actorLabel, `Updated book ${Book_ID} ("${Title}")`);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `books/${Book_ID}`);
  }
}

export async function deleteBook(bookId: string, actorLabel: string): Promise<void> {
  const Book_ID = sanitizeId(bookId);
  const bookRef = doc(db, 'books', Book_ID);

  try {
    let deletedTitle = Book_ID;
    await runTransaction(db, async (tx) => {
      const snap = await tx.get(bookRef);
      if (!snap.exists()) {
        throw new Error(`Book "${Book_ID}" was not found.`);
      }
      const data = snap.data();
      if (data.Availability === 'Issued') {
        throw new Error('Cannot delete a book that is currently issued. Please return it first.');
      }
      deletedTitle = String(data.Title || Book_ID);
      tx.delete(bookRef);
    });
    await logActivity(actorLabel, `Deleted book ${Book_ID} ("${deletedTitle}")`);
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `books/${Book_ID}`);
  }
}

// =============================================================================
// Students / Members Data Service
// =============================================================================

export function subscribeStudents(
  onData: (students: Student[]) => void,
  onError: (error: Error) => void
): Unsubscribe {
  return onSnapshot(
    collection(db, 'students'),
    (snap) => {
      const list: Student[] = snap.docs
        .map((d) => {
          const data = d.data();
          return {
            Student_ID: d.id,
            Student_Name: String(data.Student_Name || ''),
            Department: String(data.Department || ''),
            Email: String(data.Email || ''),
          };
        })
        .sort((a, b) => a.Student_ID.localeCompare(b.Student_ID));
      onData(list);
    },
    (err) => {
      try {
        handleFirestoreError(err, OperationType.LIST, 'students');
      } catch (wrapped) {
        onError(wrapped as Error);
      }
    }
  );
}

export function subscribeMyStudentRecord(
  email: string,
  onData: (student: Student | null) => void,
  onError: (error: Error) => void
): Unsubscribe {
  const norm = normalizeEmail(email);
  const q = query(collection(db, 'students'), where('Email', '==', norm));
  return onSnapshot(
    q,
    (snap) => {
      if (snap.empty) {
        onData(null);
        return;
      }
      const d = snap.docs[0];
      const data = d.data();
      onData({
        Student_ID: d.id,
        Student_Name: String(data.Student_Name || ''),
        Department: String(data.Department || ''),
        Email: String(data.Email || ''),
      });
    },
    (err) => {
      try {
        handleFirestoreError(err, OperationType.LIST, 'students');
      } catch (wrapped) {
        onError(wrapped as Error);
      }
    }
  );
}

export async function addStudent(
  input: { Student_ID: string; Student_Name: string; Department: string; Email: string },
  actorLabel: string
): Promise<Student> {
  const Student_ID = sanitizeId(input.Student_ID);
  const Student_Name = sanitizeText(input.Student_Name, FIELD_LIMITS.STUDENT_NAME_MAX);
  const Department = sanitizeText(input.Department, FIELD_LIMITS.DEPARTMENT_MAX);
  const Email = normalizeEmail(input.Email);

  if (!isValidId(Student_ID)) {
    throw new Error('Student ID is required and may only contain letters, numbers, hyphens, and underscores.');
  }
  if (!Student_Name || !Department) {
    throw new Error('Student Name and Department are required.');
  }
  if (!isValidEmail(Email)) {
    throw new Error('Please enter a valid email address.');
  }

  try {
    // Check duplicate email
    const emailQuery = query(collection(db, 'students'), where('Email', '==', Email));
    const emailMatches = await getDocs(emailQuery);
    if (!emailMatches.empty) {
      throw new Error(`Email "${Email}" is already registered to student ${emailMatches.docs[0].id}.`);
    }

    const studentRef = doc(db, 'students', Student_ID);
    await runTransaction(db, async (tx) => {
      const existing = await tx.get(studentRef);
      if (existing.exists()) {
        throw new Error(`Student ID "${Student_ID}" is already registered.`);
      }
      tx.set(studentRef, { Student_Name, Department, Email });
    });

    await logActivity(actorLabel, `Registered student ${Student_ID} (${Student_Name})`);
    return { Student_ID, Student_Name, Department, Email };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `students/${Student_ID}`);
  }
}

export async function updateStudent(
  studentId: string,
  updates: { Student_Name: string; Department: string; Email: string },
  actorLabel: string
): Promise<void> {
  const Student_ID = sanitizeId(studentId);
  const Student_Name = sanitizeText(updates.Student_Name, FIELD_LIMITS.STUDENT_NAME_MAX);
  const Department = sanitizeText(updates.Department, FIELD_LIMITS.DEPARTMENT_MAX);
  const Email = normalizeEmail(updates.Email);

  if (!isValidId(Student_ID) || !Student_Name || !Department) {
    throw new Error('Student Name and Department are required.');
  }
  if (!isValidEmail(Email)) {
    throw new Error('Please enter a valid email address.');
  }

  try {
    // Prevent duplicate emails across other students
    const emailQuery = query(collection(db, 'students'), where('Email', '==', Email));
    const emailMatches = await getDocs(emailQuery);
    const conflict = emailMatches.docs.find((d) => d.id !== Student_ID);
    if (conflict) {
      throw new Error(`Email "${Email}" is already registered to student ${conflict.id}.`);
    }

    const studentRef = doc(db, 'students', Student_ID);
    const currentSnap = await getDoc(studentRef);
    if (!currentSnap.exists()) {
      throw new Error(`Student "${Student_ID}" does not exist.`);
    }
    const previousEmail = String(currentSnap.data().Email || '');

    const batch = writeBatch(db);
    batch.update(studentRef, { Student_Name, Department, Email });

    // Keep Student_Email denormalized in sync on all transactions for this student
    if (previousEmail !== Email) {
      const txSnap = await getDocs(
        query(collection(db, 'transactions'), where('Student_ID', '==', Student_ID))
      );
      txSnap.docs.forEach((txDoc) => {
        batch.update(txDoc.ref, { Student_Email: Email });
      });
    }

    await batch.commit();
    await logActivity(actorLabel, `Updated student ${Student_ID} (${Student_Name})`);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `students/${Student_ID}`);
  }
}

export async function deleteStudent(studentId: string, actorLabel: string): Promise<void> {
  const Student_ID = sanitizeId(studentId);

  try {
    // Referential integrity: block deletion if student has any unreturned book
    const activeLoansSnap = await getDocs(
      query(
        collection(db, 'transactions'),
        where('Student_ID', '==', Student_ID),
        where('Status', '==', 'Issued')
      )
    );
    if (!activeLoansSnap.empty) {
      throw new Error(
        `Cannot delete student ${Student_ID}: they currently have ${activeLoansSnap.size} unreturned book(s).`
      );
    }

    const studentRef = doc(db, 'students', Student_ID);
    const snap = await getDoc(studentRef);
    if (!snap.exists()) {
      throw new Error(`Student "${Student_ID}" was not found.`);
    }
    const name = String(snap.data().Student_Name || Student_ID);

    await deleteDoc(studentRef);
    await logActivity(actorLabel, `Deleted student ${Student_ID} (${name})`);
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `students/${Student_ID}`);
  }
}

// =============================================================================
// Transactions: Atomic Issue & Return Service
// =============================================================================

function mapTransactionDoc(id: string, data: Record<string, unknown>): Transaction {
  return {
    Transaction_ID: id,
    Book_ID: String(data.Book_ID || ''),
    Student_ID: String(data.Student_ID || ''),
    Student_Email: String(data.Student_Email || ''),
    Issue_Date: String(data.Issue_Date || ''),
    Due_Date: String(data.Due_Date || ''),
    Return_Date: String(data.Return_Date || ''),
    Status: data.Status === 'Returned' ? 'Returned' : 'Issued',
  };
}

export function subscribeTransactions(
  onData: (txs: Transaction[]) => void,
  onError: (error: Error) => void
): Unsubscribe {
  return onSnapshot(
    collection(db, 'transactions'),
    (snap) => {
      const list = snap.docs
        .map((d) => mapTransactionDoc(d.id, d.data()))
        .sort((a, b) => {
          const cmp = b.Issue_Date.localeCompare(a.Issue_Date);
          return cmp !== 0 ? cmp : b.Transaction_ID.localeCompare(a.Transaction_ID);
        });
      onData(list);
    },
    (err) => {
      try {
        handleFirestoreError(err, OperationType.LIST, 'transactions');
      } catch (wrapped) {
        onError(wrapped as Error);
      }
    }
  );
}

export function subscribeMyTransactions(
  email: string,
  onData: (txs: Transaction[]) => void,
  onError: (error: Error) => void
): Unsubscribe {
  const norm = normalizeEmail(email);
  const q = query(collection(db, 'transactions'), where('Student_Email', '==', norm));
  return onSnapshot(
    q,
    (snap) => {
      const list = snap.docs
        .map((d) => mapTransactionDoc(d.id, d.data()))
        .sort((a, b) => {
          const cmp = b.Issue_Date.localeCompare(a.Issue_Date);
          return cmp !== 0 ? cmp : b.Transaction_ID.localeCompare(a.Transaction_ID);
        });
      onData(list);
    },
    (err) => {
      try {
        handleFirestoreError(err, OperationType.LIST, 'transactions');
      } catch (wrapped) {
        onError(wrapped as Error);
      }
    }
  );
}

/**
 * Atomically issues an available book to an existing student using a Firestore transaction.
 * Guarantees book Availability and transaction creation can never go out of sync and
 * prevents concurrent double-issuing by two librarians.
 */
export async function issueBook(
  params: {
    bookId: string;
    studentId: string;
    issueDate?: string;
    loanDays?: number;
  },
  actorLabel: string
): Promise<Transaction> {
  const Book_ID = sanitizeId(params.bookId);
  const Student_ID = sanitizeId(params.studentId);
  const Issue_Date = params.issueDate && isValidDateString(params.issueDate) ? params.issueDate : getTodayISO();
  const Due_Date = addDaysISO(Issue_Date, params.loanDays ?? DEFAULT_LOAN_DAYS);

  if (!isValidId(Book_ID)) {
    throw new Error('Please select a valid book.');
  }
  if (!isValidId(Student_ID)) {
    throw new Error('Please select a valid registered student.');
  }

  const txId = generateTransactionId();
  const bookRef = doc(db, 'books', Book_ID);
  const studentRef = doc(db, 'students', Student_ID);
  const txRef = doc(db, 'transactions', txId);

  try {
    let createdTx: Transaction | null = null;
    await runTransaction(db, async (tx) => {
      const [bookSnap, studentSnap] = await Promise.all([tx.get(bookRef), tx.get(studentRef)]);

      if (!bookSnap.exists()) {
        throw new Error(`Book "${Book_ID}" does not exist in the catalog.`);
      }
      if (!studentSnap.exists()) {
        throw new Error(`Student "${Student_ID}" is not registered.`);
      }

      const bookData = bookSnap.data();
      if (bookData.Availability !== 'Available') {
        throw new Error('Book is currently unavailable.');
      }

      const studentEmail = normalizeEmail(String(studentSnap.data().Email || ''));
      const payload = {
        Book_ID,
        Student_ID,
        Student_Email: studentEmail,
        Issue_Date,
        Due_Date,
        Return_Date: '',
        Status: 'Issued' as const,
      };

      tx.set(txRef, payload);
      tx.update(bookRef, { Availability: 'Issued' });

      createdTx = { Transaction_ID: txId, ...payload };
    });

    await logActivity(actorLabel, `Issued book ${Book_ID} to student ${Student_ID} (${txId})`);
    return createdTx!;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `transactions/${txId}`);
  }
}

/**
 * Atomically returns an issued book by Transaction_ID or Book_ID.
 * Records Return_Date = today, Status = "Returned", and flips Book Availability to "Available".
 */
export async function returnBook(
  identifier: string,
  actorLabel: string
): Promise<Transaction> {
  const cleanId = sanitizeId(identifier);
  if (!isValidId(cleanId)) {
    throw new Error('Please enter a valid Transaction ID or Book ID.');
  }

  try {
    // Resolve target active transaction ID (supports direct Transaction_ID or Book_ID lookup)
    let targetTxId = '';
    const directRef = doc(db, 'transactions', cleanId);
    const directSnap = await getDoc(directRef);

    if (directSnap.exists()) {
      if (directSnap.data().Status !== 'Issued') {
        throw new Error(`Transaction "${cleanId}" has already been returned.`);
      }
      targetTxId = directSnap.id;
    } else {
      const byBookSnap = await getDocs(
        query(
          collection(db, 'transactions'),
          where('Book_ID', '==', cleanId),
          where('Status', '==', 'Issued')
        )
      );
      if (byBookSnap.empty) {
        throw new Error(`No active issued loan found for ID "${cleanId}".`);
      }
      targetTxId = byBookSnap.docs[0].id;
    }

    const Return_Date = getTodayISO();
    const txRef = doc(db, 'transactions', targetTxId);

    let returnedTx: Transaction | null = null;
    await runTransaction(db, async (tx) => {
      const txSnap = await tx.get(txRef);
      if (!txSnap.exists()) {
        throw new Error(`Transaction "${targetTxId}" no longer exists.`);
      }
      const data = txSnap.data();
      if (data.Status !== 'Issued') {
        throw new Error(`Transaction "${targetTxId}" is already marked as Returned.`);
      }

      const bookId = String(data.Book_ID);
      const bookRef = doc(db, 'books', bookId);
      const bookSnap = await tx.get(bookRef);
      if (!bookSnap.exists()) {
        throw new Error(`Referenced book "${bookId}" does not exist.`);
      }

      tx.update(txRef, { Return_Date, Status: 'Returned' });
      tx.update(bookRef, { Availability: 'Available' });

      returnedTx = mapTransactionDoc(targetTxId, {
        ...data,
        Return_Date,
        Status: 'Returned',
      });
    });

    await logActivity(
      actorLabel,
      `Returned book ${returnedTx!.Book_ID} from student ${returnedTx!.Student_ID} (${targetTxId})`
    );
    return returnedTx!;
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `transactions/${cleanId}`);
  }
}

// =============================================================================
// Student Book Requests Service
// =============================================================================

function mapRequestDoc(id: string, data: Record<string, unknown>): BookRequest {
  const ts = data.createdAt as Timestamp | null;
  return {
    id,
    Book_ID: String(data.Book_ID || ''),
    Student_ID: String(data.Student_ID || ''),
    userId: String(data.userId || ''),
    Status:
      data.Status === 'Approved'
        ? 'Approved'
        : data.Status === 'Rejected'
          ? 'Rejected'
          : 'Pending',
    createdAt: ts ? ts.toDate() : null,
  };
}

export function subscribeAllRequests(
  onData: (requests: BookRequest[]) => void,
  onError: (error: Error) => void
): Unsubscribe {
  return onSnapshot(
    collection(db, 'requests'),
    (snap) => {
      const list = snap.docs
        .map((d) => mapRequestDoc(d.id, d.data()))
        .sort((a, b) => (b.createdAt?.getTime() || 0) - (a.createdAt?.getTime() || 0));
      onData(list);
    },
    (err) => {
      try {
        handleFirestoreError(err, OperationType.LIST, 'requests');
      } catch (wrapped) {
        onError(wrapped as Error);
      }
    }
  );
}

export function subscribeMyRequests(
  uid: string,
  onData: (requests: BookRequest[]) => void,
  onError: (error: Error) => void
): Unsubscribe {
  const q = query(collection(db, 'requests'), where('userId', '==', uid));
  return onSnapshot(
    q,
    (snap) => {
      const list = snap.docs
        .map((d) => mapRequestDoc(d.id, d.data()))
        .sort((a, b) => (b.createdAt?.getTime() || 0) - (a.createdAt?.getTime() || 0));
      onData(list);
    },
    (err) => {
      try {
        handleFirestoreError(err, OperationType.LIST, 'requests');
      } catch (wrapped) {
        onError(wrapped as Error);
      }
    }
  );
}

export async function createBookRequest(
  params: { bookId: string; studentId: string; userId: string },
  actorLabel: string
): Promise<void> {
  const Book_ID = sanitizeId(params.bookId);
  const Student_ID = sanitizeId(params.studentId);

  if (!isValidId(Book_ID) || !isValidId(Student_ID)) {
    throw new Error('Your account must be linked to a Student ID before requesting books.');
  }

  try {
    const bookSnap = await getDoc(doc(db, 'books', Book_ID));
    if (!bookSnap.exists()) {
      throw new Error('Requested book does not exist.');
    }
    if (bookSnap.data().Availability !== 'Available') {
      throw new Error('Book is currently unavailable.');
    }

    // Prevent duplicate pending requests by the same student for the same book
    const existingPending = await getDocs(
      query(
        collection(db, 'requests'),
        where('userId', '==', params.userId),
        where('Book_ID', '==', Book_ID),
        where('Status', '==', 'Pending')
      )
    );
    if (!existingPending.empty) {
      throw new Error('You already have a pending request for this book.');
    }

    await addDoc(collection(db, 'requests'), {
      Book_ID,
      Student_ID,
      userId: params.userId,
      Status: 'Pending',
      createdAt: serverTimestamp(),
    });

    await logActivity(actorLabel, `Requested book ${Book_ID} (Student ${Student_ID})`);
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, 'requests');
  }
}

/**
 * Approves a student request: atomically checks availability, updates request to Approved,
 * sets Book Availability to Issued, and creates the Transaction record.
 */
export async function approveBookRequest(
  requestId: string,
  actorLabel: string
): Promise<Transaction> {
  const reqRef = doc(db, 'requests', requestId);
  const txId = generateTransactionId();
  const txRef = doc(db, 'transactions', txId);
  const Issue_Date = getTodayISO();
  const Due_Date = addDaysISO(Issue_Date, DEFAULT_LOAN_DAYS);

  try {
    let createdTx: Transaction | null = null;
    await runTransaction(db, async (tx) => {
      const reqSnap = await tx.get(reqRef);
      if (!reqSnap.exists()) {
        throw new Error('Request record no longer exists.');
      }
      const reqData = reqSnap.data();
      if (reqData.Status !== 'Pending') {
        throw new Error(`This request has already been ${reqData.Status.toLowerCase()}.`);
      }

      const Book_ID = String(reqData.Book_ID);
      const Student_ID = String(reqData.Student_ID);
      const bookRef = doc(db, 'books', Book_ID);
      const studentRef = doc(db, 'students', Student_ID);

      const [bookSnap, studentSnap] = await Promise.all([tx.get(bookRef), tx.get(studentRef)]);
      if (!bookSnap.exists()) {
        throw new Error(`Book "${Book_ID}" does not exist.`);
      }
      if (!studentSnap.exists()) {
        throw new Error(`Student "${Student_ID}" does not exist.`);
      }
      if (bookSnap.data().Availability !== 'Available') {
        throw new Error('Book is currently unavailable.');
      }

      const studentEmail = normalizeEmail(String(studentSnap.data().Email || ''));
      const txPayload = {
        Book_ID,
        Student_ID,
        Student_Email: studentEmail,
        Issue_Date,
        Due_Date,
        Return_Date: '',
        Status: 'Issued' as const,
      };

      tx.update(reqRef, { Status: 'Approved' });
      tx.update(bookRef, { Availability: 'Issued' });
      tx.set(txRef, txPayload);

      createdTx = { Transaction_ID: txId, ...txPayload };
    });

    await logActivity(
      actorLabel,
      `Approved request & issued book ${createdTx!.Book_ID} to ${createdTx!.Student_ID} (${txId})`
    );
    return createdTx!;
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `requests/${requestId}`);
  }
}

export async function rejectBookRequest(requestId: string, actorLabel: string): Promise<void> {
  const reqRef = doc(db, 'requests', requestId);
  try {
    const snap = await getDoc(reqRef);
    if (!snap.exists()) {
      throw new Error('Request not found.');
    }
    if (snap.data().Status !== 'Pending') {
      throw new Error('Only pending requests can be rejected.');
    }
    await updateDoc(reqRef, { Status: 'Rejected' });
    await logActivity(
      actorLabel,
      `Rejected borrow request for book ${snap.data().Book_ID} (${snap.data().Student_ID})`
    );
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `requests/${requestId}`);
  }
}

// =============================================================================
// Users & Role Pre-Assignments Service (Admin / Staff)
// =============================================================================

export function subscribeUsers(
  onData: (users: UserAccount[]) => void,
  onError: (error: Error) => void
): Unsubscribe {
  return onSnapshot(
    collection(db, 'users'),
    (snap) => {
      const list: UserAccount[] = snap.docs
        .map((d) => d.data() as UserAccount)
        .sort((a, b) => a.name.localeCompare(b.name));
      onData(list);
    },
    (err) => {
      try {
        handleFirestoreError(err, OperationType.LIST, 'users');
      } catch (wrapped) {
        onError(wrapped as Error);
      }
    }
  );
}

export function subscribeRoleAssignments(
  onData: (assignments: RoleAssignment[]) => void,
  onError: (error: Error) => void
): Unsubscribe {
  return onSnapshot(
    collection(db, 'roleAssignments'),
    (snap) => {
      const list: RoleAssignment[] = snap.docs
        .map((d) => {
          const data = d.data();
          const ts = data.createdAt as Timestamp | null;
          return {
            id: d.id,
            email: String(data.email || ''),
            role: (['admin', 'librarian', 'student'].includes(data.role) ? data.role : 'student') as UserRole,
            studentId: String(data.studentId || ''),
            createdBy: String(data.createdBy || ''),
            createdAt: ts ? ts.toDate() : null,
          };
        })
        .sort((a, b) => a.email.localeCompare(b.email));
      onData(list);
    },
    (err) => {
      try {
        handleFirestoreError(err, OperationType.LIST, 'roleAssignments');
      } catch (wrapped) {
        onError(wrapped as Error);
      }
    }
  );
}

export async function assignRoleByEmail(
  params: { email: string; role: UserRole; studentId?: string },
  adminUid: string,
  actorLabel: string
): Promise<{ updatedExistingUser: boolean }> {
  const email = normalizeEmail(params.email);
  const studentId = params.studentId ? sanitizeId(params.studentId) : '';

  if (!isValidEmail(email)) {
    throw new Error('Please enter a valid email address.');
  }

  try {
    // Check if user already signed in previously
    const existingUsersSnap = await getDocs(
      query(collection(db, 'users'), where('email', '==', email))
    );

    if (!existingUsersSnap.empty) {
      const userDocSnap = existingUsersSnap.docs[0];
      await updateDoc(userDocSnap.ref, {
        role: params.role,
        ...(studentId ? { studentId } : {}),
      });
      await logActivity(actorLabel, `Updated role for ${email} to ${params.role}`);
      return { updatedExistingUser: true };
    }

    // Store pre-assignment so it applies automatically on their first sign-in
    const assignmentId = toEmailKey(email);
    const ref = doc(db, 'roleAssignments', assignmentId);
    const existingAssign = await getDoc(ref);
    if (existingAssign.exists()) {
      await updateDoc(ref, { role: params.role, studentId });
    } else {
      await setDoc(ref, {
        email,
        role: params.role,
        studentId,
        createdBy: adminUid,
        createdAt: serverTimestamp(),
      });
    }

    await logActivity(actorLabel, `Pre-assigned ${params.role} role to ${email}`);
    return { updatedExistingUser: false };
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, 'roleAssignments');
  }
}

export async function deleteRoleAssignment(assignmentId: string, actorLabel: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'roleAssignments', assignmentId));
    await logActivity(actorLabel, `Removed pre-assigned role (${assignmentId})`);
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `roleAssignments/${assignmentId}`);
  }
}

export async function updateUserAccount(
  uid: string,
  updates: Partial<Pick<UserAccount, 'role' | 'active' | 'studentId' | 'name'>>,
  actorLabel: string
): Promise<void> {
  const userRef = doc(db, 'users', uid);

  try {
    const userSnap = await getDoc(userRef);
    if (!userSnap.exists()) {
      throw new Error('User account not found.');
    }
    const current = userSnap.data() as UserAccount;
    const cleanUpdates: Record<string, unknown> = {};

    if (updates.role !== undefined) cleanUpdates.role = updates.role;
    if (updates.active !== undefined) cleanUpdates.active = updates.active;
    if (updates.name !== undefined) {
      cleanUpdates.name = sanitizeText(updates.name, FIELD_LIMITS.USER_NAME_MAX);
    }

    if (updates.studentId !== undefined) {
      const cleanStudentId = updates.studentId ? sanitizeId(updates.studentId) : '';
      if (cleanStudentId) {
        const studentRef = doc(db, 'students', cleanStudentId);
        const studentSnap = await getDoc(studentRef);
        if (!studentSnap.exists()) {
          throw new Error(`Student ID "${cleanStudentId}" does not exist.`);
        }

        // Sync student Email & their transactions' Student_Email to this user's email
        // if no other student already owns that email, ensuring seamless RBAC access
        const currentStudentEmail = String(studentSnap.data().Email || '');
        if (currentStudentEmail !== current.email) {
          const conflictSnap = await getDocs(
            query(collection(db, 'students'), where('Email', '==', current.email))
          );
          const hasOtherOwner = conflictSnap.docs.some((d) => d.id !== cleanStudentId);
          if (!hasOtherOwner) {
            const batch = writeBatch(db);
            batch.update(studentRef, { Email: current.email });
            const txSnap = await getDocs(
              query(collection(db, 'transactions'), where('Student_ID', '==', cleanStudentId))
            );
            txSnap.docs.forEach((txDoc) => {
              batch.update(txDoc.ref, { Student_Email: current.email });
            });
            await batch.commit();
          }
        }
      }
      cleanUpdates.studentId = cleanStudentId;
    }

    await updateDoc(userRef, cleanUpdates);
    await logActivity(
      actorLabel,
      `Updated user ${current.email} (${Object.keys(cleanUpdates).join(', ')})`
    );
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `users/${uid}`);
  }
}

// =============================================================================
// Admin-Only Sample Data Seeder
// =============================================================================

export async function seedSampleData(actorLabel: string): Promise<{
  booksAdded: number;
  studentsAdded: number;
  transactionsAdded: number;
}> {
  try {
    // Batch 1: Create all 20 CSE books (Availability: Available) + 10 students
    const batch1 = writeBatch(db);
    for (const book of SAMPLE_BOOKS) {
      batch1.set(doc(db, 'books', book.Book_ID), {
        Title: book.Title,
        Author: book.Author,
        Publisher: book.Publisher,
        Availability: 'Available',
      });
    }
    for (const student of SAMPLE_STUDENTS) {
      batch1.set(doc(db, 'students', student.Student_ID), {
        Student_Name: student.Student_Name,
        Department: student.Department,
        Email: normalizeEmail(student.Email),
      });
    }
    await batch1.commit();

    // Batch 2: Create historical Returned transactions + active Issued (incl. 2 overdue) transactions
    // and atomically flip the issued books to Availability: "Issued"
    const txs = buildSampleTransactions();
    const batch2 = writeBatch(db);
    for (const t of txs) {
      batch2.set(doc(db, 'transactions', t.Transaction_ID), {
        Book_ID: t.Book_ID,
        Student_ID: t.Student_ID,
        Student_Email: normalizeEmail(t.Student_Email),
        Issue_Date: t.Issue_Date,
        Due_Date: t.Due_Date,
        Return_Date: t.Return_Date,
        Status: t.Status,
      });
      if (t.Status === 'Issued') {
        batch2.update(doc(db, 'books', t.Book_ID), { Availability: 'Issued' });
      }
    }
    await batch2.commit();

    await logActivity(
      actorLabel,
      `Loaded sample CSE dataset (${SAMPLE_BOOKS.length} books, ${SAMPLE_STUDENTS.length} students, ${txs.length} transactions)`
    );

    return {
      booksAdded: SAMPLE_BOOKS.length,
      studentsAdded: SAMPLE_STUDENTS.length,
      transactionsAdded: txs.length,
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, 'books/students/transactions');
  }
}
