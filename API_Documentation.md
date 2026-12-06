
# API Documentation
## Book Issue and Return System

### 1. Introduction
The Book Issue and Return System uses Firebase services to manage authentication and store project data. Firebase Authentication and Cloud Firestore are used in the application.

### 2. APIs and Services Used

**1. Firebase Authentication**

Firebase Authentication is used to provide secure user login and authentication.

Features:
- Google Sign-In
- Email and Password Sign-In
- User authentication
- User account management

**2. Cloud Firestore**

Cloud Firestore is used as the database to store and manage application data.

The application maintains the following collections:

- books – Stores book details and availability.
- students – Stores student information.
- transactions – Stores book issue and return details.
- users – Stores user accounts and roles.
- requests – Stores student book requests.
- activityLog – Stores user activity details.
- roleAssignments – Stores administrator-assigned roles.

### 3. Main Functionalities

- User Login and Authentication
- Book Management
- Student Management
- Book Issue and Return
- Book Search and Availability
- Transaction History
- User Role Management
- Activity Tracking

### 4. API Integration

The application integrates Firebase Authentication and Cloud Firestore through the Firebase SDK.

Firebase Authentication handles user authentication, while Cloud Firestore handles database operations such as storing, retrieving, updating and managing project information.

### 5. Conclusion

Firebase services provide authentication and database functionality for the Book Issue and Return System. These integrations help maintain user information, book records and transaction details efficiently.
