# Book Issue Return System

**Vasireddy Venkatadri International Technological University - Dept. of CSE**

A full-stack library management web application built with React, TypeScript, Tailwind CSS, Cloud Firestore, and Firebase Authentication.

---

## Viewing Your Data in the Firebase Console

All catalog books, student members, issue/return transactions, student requests, user accounts, and activity logs are persisted in Cloud Firestore under the provisioned database instance.

1. Open the [Firebase Console](https://console.firebase.google.com/).
2. Select project **`gen-lang-client-0394213674`**.
3. In the left navigation menu, go to **Build → Firestore Database**.
4. Switch the database selector at the top of the data viewer to **`ai-studio-0a82b232-ba7e-4ebe-98b9-c3be6a0fd08f`** (instead of `(default)`).
5. You will see the live collections:
   - `books/{Book_ID}` — `Title`, `Author`, `Publisher`, `Availability` (`Available` | `Issued`)
   - `students/{Student_ID}` — `Student_Name`, `Department`, `Email`
   - `transactions/{Transaction_ID}` — `Book_ID`, `Student_ID`, `Student_Email`, `Issue_Date`, `Due_Date`, `Return_Date`, `Status` (`Issued` | `Returned`)
   - `users/{uid}` — `uid`, `name`, `email`, `role` (`admin` | `librarian` | `student`), `studentId`, `active`
   - `requests/{id}` — `Book_ID`, `Student_ID`, `userId`, `Status` (`Pending` | `Approved` | `Rejected`), `createdAt`
   - `activityLog/{id}` — `user`, `userId`, `action`, `timestamp`
   - `roleAssignments/{id}` — Admin pre-assigned roles by email
   - `meta/bootstrap` — First-administrator bootstrap lock

Direct link to your Firestore Data Viewer:
`https://console.firebase.google.com/project/gen-lang-client-0394213674/firestore/databases/ai-studio-0a82b232-ba7e-4ebe-98b9-c3be6a0fd08f/data`

---

## Authentication Setup

- **Google Sign-In** is enabled automatically and works immediately.
- **Email/Password Sign-In** is supported in the login UI. To activate it in Firebase Console:
  1. Go to **Build → Authentication → Sign-in method**.
  2. Click **Add new provider → Email/Password**, toggle **Enable**, and click **Save**.

---

## Role Bootstrap & Sample Data

- The **very first user** who signs in is automatically assigned the **Administrator** role.
- When the database is empty, the Administrator Dashboard displays a **Load Sample Data** button that seeds 20 CSE textbooks, 10 students across CSE tracks, and 8 transactions (including 2 overdue loans).
- Admins can assign **Librarian** accounts by email on the **Users & Logs** page—even before that librarian signs in for the first time.
- Students whose sign-in email matches a registered student record are linked automatically; unlinked students can browse the Search Catalog until an Admin or Librarian links their account.
