# Security Specification — Book Issue Return System

## 1. Data Invariants
1. **Default Deny**: No unauthenticated or unverified user can read or write any document in Firestore.
2. **RBAC Enforcement**:
   - Roles (`admin`, `librarian`, `student`) live strictly in `/users/{uid}` and cannot be self-escalated by any user.
   - Only the very first verified user (via atomic creation of `/meta/bootstrap`) or the runtime-bootstrapped admin email (`karthiknarayanam25@gmail.com`) may obtain `role: "admin"` on initial registration.
   - Pre-assigned roles in `/roleAssignments/{assignmentId}` can only be created/deleted by an `admin` and are verified by exact email match on first sign-in.
   - Disabled accounts (`active == false`) lose write and operational access immediately.
3. **Catalog & Referential Integrity**:
   - Every `Book_ID`, `Student_ID`, and `Transaction_ID` matches `^[a-zA-Z0-9_\-]+$` (length 1..128).
   - A book cannot be deleted while `Availability == "Issued"`.
   - A transaction with `Status == "Issued"` can only be created if the referenced `Book_ID` and `Student_ID` exist, the book is currently `"Available"`, AND the book's `Availability` is atomically updated to `"Issued"` in the same transaction (`getAfter`).
   - A transaction with `Status == "Issued"` transitions to `"Returned"` ONLY when `Return_Date` is set to a valid `YYYY-MM-DD` date AND the referenced book's `Availability` is atomically updated to `"Available"` (`getAfter`).
   - Terminal State Locking: Once a transaction is `"Returned"` or a request is `"Approved"` / `"Rejected"`, non-admin updates are blocked.
4. **PII Isolation**:
   - Student records (`/students/{studentId}`) and user accounts (`/users/{uid}`) contain email PII.
   - Regular students may only read/query their own student record (matching verified email), their own user profile (`uid == request.auth.uid`), their own transactions (`Student_Email == verified email`), and their own requests (`userId == request.auth.uid`).
5. **Audit Immutability**:
   - `/activityLog/{logId}` entries require `timestamp == request.time`, `userId == request.auth.uid`, and can never be updated or deleted.

## 2. The "Dirty Dozen" Adversarial Payloads
1. **Self-Admin Escalation on Signup**: Student creates `/users/{uid}` with `role: "admin"` after `/meta/bootstrap` already exists -> MUST FAIL (`PERMISSION_DENIED`).
2. **Self-Role Update**: Student updates `/users/{uid}` changing `role: "student"` to `role: "librarian"` -> MUST FAIL (`PERMISSION_DENIED`).
3. **Shadow Field Injection (Books)**: Librarian creates `/books/BK001` with extra ghost field `isFeatured: true` -> MUST FAIL (`PERMISSION_DENIED`).
4. **Email Spoofing**: Unauthenticated or unverified user (`email_verified: false`) with email `karthiknarayanam25@gmail.com` attempts to read `/users` -> MUST FAIL (`PERMISSION_DENIED`).
5. **PII Scraping (Students)**: Student calls `getDocs(collection(db, 'students'))` without filtering to own email -> MUST FAIL (`PERMISSION_DENIED`).
6. **Cross-Student Transaction Read**: Student A queries `/transactions` with `where('Student_Email', '==', 'studentb@vvitu.edu')` -> MUST FAIL (`PERMISSION_DENIED`).
7. **Orphan Transaction Creation**: Librarian creates `/transactions/TX999` referencing non-existent `Book_ID: "NO_SUCH_BOOK"` -> MUST FAIL (`PERMISSION_DENIED`).
8. **Out-of-Sync Book Issue**: Librarian creates `/transactions/TX100` (`Status: "Issued"`) WITHOUT atomically setting `/books/BK001.Availability = "Issued"` -> MUST FAIL (`PERMISSION_DENIED`).
9. **Double Issue Race**: Librarian creates `/transactions/TX101` for a book whose current `Availability == "Issued"` -> MUST FAIL (`PERMISSION_DENIED`).
10. **Delete Issued Book**: Librarian calls `deleteDoc(/books/BK001)` while `Availability == "Issued"` -> MUST FAIL (`PERMISSION_DENIED`).
11. **Terminal State Re-Open**: Librarian updates a `"Returned"` transaction back to `"Issued"` -> MUST FAIL (`PERMISSION_DENIED`).
12. **Resource / ID Poisoning & Client Timestamp Spoofing**: Student submits `/requests/../../../evil` or sets `createdAt` to a forged past timestamp instead of `request.time` -> MUST FAIL (`PERMISSION_DENIED`).
