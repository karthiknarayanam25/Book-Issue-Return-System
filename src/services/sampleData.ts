import { Book, Student } from '../types/library';
import { addDaysISO, getTodayISO } from './validation';

export const SAMPLE_BOOKS: Omit<Book, 'Availability'>[] = [
  { Book_ID: 'CSE-101', Title: 'Introduction to Algorithms (4th Edition)', Author: 'Thomas H. Cormen, Charles E. Leiserson, Ronald L. Rivest', Publisher: 'MIT Press' },
  { Book_ID: 'CSE-102', Title: 'Database System Concepts (7th Edition)', Author: 'Abraham Silberschatz, Henry F. Korth, S. Sudarshan', Publisher: 'McGraw-Hill Education' },
  { Book_ID: 'CSE-103', Title: 'Operating System Concepts (10th Edition)', Author: 'Abraham Silberschatz, Peter B. Galvin, Greg Gagne', Publisher: 'Wiley' },
  { Book_ID: 'CSE-104', Title: 'Computer Networking: A Top-Down Approach', Author: 'James F. Kurose, Keith W. Ross', Publisher: 'Pearson' },
  { Book_ID: 'CSE-105', Title: 'Artificial Intelligence: A Modern Approach', Author: 'Stuart Russell, Peter Norvig', Publisher: 'Pearson' },
  { Book_ID: 'CSE-106', Title: 'Fluent Python: Clear, Concise, and Effective Programming', Author: 'Luciano Ramalho', Publisher: "O'Reilly Media" },
  { Book_ID: 'CSE-107', Title: 'Software Engineering: A Practitioner’s Approach', Author: 'Roger S. Pressman, Bruce R. Maxim', Publisher: 'McGraw-Hill Education' },
  { Book_ID: 'CSE-108', Title: 'Data Structures and Algorithm Analysis in C++', Author: 'Mark Allen Weiss', Publisher: 'Pearson' },
  { Book_ID: 'CSE-109', Title: 'Hands-On Machine Learning with Scikit-Learn & TensorFlow', Author: 'Aurélien Géron', Publisher: "O'Reilly Media" },
  { Book_ID: 'CSE-110', Title: 'Compilers: Principles, Techniques, and Tools', Author: 'Alfred V. Aho, Monica S. Lam, Ravi Sethi', Publisher: 'Pearson' },
  { Book_ID: 'CSE-111', Title: 'Designing Data-Intensive Applications', Author: 'Martin Kleppmann', Publisher: "O'Reilly Media" },
  { Book_ID: 'CSE-112', Title: 'Computer Organization and Design (RISC-V Edition)', Author: 'David A. Patterson, John L. Hennessy', Publisher: 'Morgan Kaufmann' },
  { Book_ID: 'CSE-113', Title: 'Python for Data Analysis (3rd Edition)', Author: 'Wes McKinney', Publisher: "O'Reilly Media" },
  { Book_ID: 'CSE-114', Title: 'Deep Learning', Author: 'Ian Goodfellow, Yoshua Bengio, Aaron Courville', Publisher: 'MIT Press' },
  { Book_ID: 'CSE-115', Title: 'Clean Code: A Handbook of Agile Software Craftsmanship', Author: 'Robert C. Martin', Publisher: 'Prentice Hall' },
  { Book_ID: 'CSE-116', Title: 'Cryptography and Network Security: Principles and Practice', Author: 'William Stallings', Publisher: 'Pearson' },
  { Book_ID: 'CSE-117', Title: 'Fundamentals of Database Systems (7th Edition)', Author: 'Ramez Elmasri, Shamkant B. Navathe', Publisher: 'Pearson' },
  { Book_ID: 'CSE-118', Title: 'Discrete Mathematics and Its Applications', Author: 'Kenneth H. Rosen', Publisher: 'McGraw-Hill Education' },
  { Book_ID: 'CSE-119', Title: 'Introduction to the Theory of Computation', Author: 'Michael Sipser', Publisher: 'Cengage Learning' },
  { Book_ID: 'CSE-120', Title: 'Pattern Recognition and Machine Learning', Author: 'Christopher M. Bishop', Publisher: 'Springer' },
];

export const SAMPLE_STUDENTS: Student[] = [
  { Student_ID: '22BQ1A0501', Student_Name: 'Ananya Reddy', Department: 'CSE', Email: 'ananya.reddy@vvitu.edu.in' },
  { Student_ID: '22BQ1A0508', Student_Name: 'Rohan Sharma', Department: 'CSE', Email: 'rohan.sharma@vvitu.edu.in' },
  { Student_ID: '22BQ1A0514', Student_Name: 'Priya Chowdary', Department: 'CSE', Email: 'priya.chowdary@vvitu.edu.in' },
  { Student_ID: '22BQ1A0523', Student_Name: 'Siddharth Rao', Department: 'CSE', Email: 'siddharth.rao@vvitu.edu.in' },
  { Student_ID: '22BQ1A4204', Student_Name: 'Meghana Naidu', Department: 'CSE (AI)', Email: 'meghana.naidu@vvitu.edu.in' },
  { Student_ID: '22BQ1A4211', Student_Name: 'Karthik Varma', Department: 'CSE (AI)', Email: 'karthik.varma@vvitu.edu.in' },
  { Student_ID: '22BQ1A4219', Student_Name: 'Divya Lakshmi', Department: 'CSE (AI)', Email: 'divya.lakshmi@vvitu.edu.in' },
  { Student_ID: '22BQ1A4403', Student_Name: 'Harsha Vardhan', Department: 'CSE (Data Science)', Email: 'harsha.vardhan@vvitu.edu.in' },
  { Student_ID: '22BQ1A4409', Student_Name: 'Sneha Goud', Department: 'CSE (Data Science)', Email: 'sneha.goud@vvitu.edu.in' },
  { Student_ID: '22BQ1A4415', Student_Name: 'Nikhil Sai', Department: 'CSE (Data Science)', Email: 'nikhil.sai@vvitu.edu.in' },
];

export interface SampleTransactionSeed {
  Transaction_ID: string;
  Book_ID: string;
  Student_ID: string;
  Student_Email: string;
  Issue_Date: string;
  Due_Date: string;
  Return_Date: string;
  Status: 'Issued' | 'Returned';
}

export function buildSampleTransactions(): SampleTransactionSeed[] {
  const today = getTodayISO();

  return [
    // Past returned transactions
    {
      Transaction_ID: 'TXN-SEED-001',
      Book_ID: 'CSE-106',
      Student_ID: '22BQ1A0501',
      Student_Email: 'ananya.reddy@vvitu.edu.in',
      Issue_Date: addDaysISO(today, -35),
      Due_Date: addDaysISO(today, -21),
      Return_Date: addDaysISO(today, -24),
      Status: 'Returned',
    },
    {
      Transaction_ID: 'TXN-SEED-002',
      Book_ID: 'CSE-102',
      Student_ID: '22BQ1A4403',
      Student_Email: 'harsha.vardhan@vvitu.edu.in',
      Issue_Date: addDaysISO(today, -28),
      Due_Date: addDaysISO(today, -14),
      Return_Date: addDaysISO(today, -16),
      Status: 'Returned',
    },
    {
      Transaction_ID: 'TXN-SEED-003',
      Book_ID: 'CSE-115',
      Student_ID: '22BQ1A0514',
      Student_Email: 'priya.chowdary@vvitu.edu.in',
      Issue_Date: addDaysISO(today, -18),
      Due_Date: addDaysISO(today, -4),
      Return_Date: addDaysISO(today, -6),
      Status: 'Returned',
    },
    // Active ON-TIME issued books
    {
      Transaction_ID: 'TXN-SEED-004',
      Book_ID: 'CSE-101',
      Student_ID: '22BQ1A0501',
      Student_Email: 'ananya.reddy@vvitu.edu.in',
      Issue_Date: addDaysISO(today, -5),
      Due_Date: addDaysISO(today, 9),
      Return_Date: '',
      Status: 'Issued',
    },
    {
      Transaction_ID: 'TXN-SEED-005',
      Book_ID: 'CSE-109',
      Student_ID: '22BQ1A4204',
      Student_Email: 'meghana.naidu@vvitu.edu.in',
      Issue_Date: addDaysISO(today, -3),
      Due_Date: addDaysISO(today, 11),
      Return_Date: '',
      Status: 'Issued',
    },
    {
      Transaction_ID: 'TXN-SEED-006',
      Book_ID: 'CSE-113',
      Student_ID: '22BQ1A4409',
      Student_Email: 'sneha.goud@vvitu.edu.in',
      Issue_Date: addDaysISO(today, -7),
      Due_Date: addDaysISO(today, 7),
      Return_Date: '',
      Status: 'Issued',
    },
    // Active OVERDUE issued books (at least 2 overdue as required)
    {
      Transaction_ID: 'TXN-SEED-007',
      Book_ID: 'CSE-103',
      Student_ID: '22BQ1A0508',
      Student_Email: 'rohan.sharma@vvitu.edu.in',
      Issue_Date: addDaysISO(today, -22),
      Due_Date: addDaysISO(today, -8),
      Return_Date: '',
      Status: 'Issued',
    },
    {
      Transaction_ID: 'TXN-SEED-008',
      Book_ID: 'CSE-105',
      Student_ID: '22BQ1A4211',
      Student_Email: 'karthik.varma@vvitu.edu.in',
      Issue_Date: addDaysISO(today, -19),
      Due_Date: addDaysISO(today, -5),
      Return_Date: '',
      Status: 'Issued',
    },
  ];
}
