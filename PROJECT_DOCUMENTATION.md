# Smart Time-Table Management System - Project Overview

## 1. What This Project Does
The **Smart Time-Table Management System** is an enterprise-grade Software as a Service (SaaS) application designed to automate and optimize the creation of academic timetables for colleges and universities.

Creating timetables manually is a complex, time-consuming process prone to human error (e.g., assigning a professor to two different classes at the same time). This project solves that problem by using a **Constraint-Satisfaction Scheduling Engine** (and eventually an AI Assistant) to automatically generate **100% conflict-free timetables** while respecting strict institutional rules (workload limits, room availability, lab constraints, etc.).

---

## 2. The Three Views (Roles)

The system is built on a Role-Based Access Control (RBAC) architecture, catering to three primary types of users:

### A. Admin View (The Core Coordinator)
The Admin has full control over the system's master data and is responsible for triggering the timetable generation.
- **Master Data Management:** Can perform CRUD (Create, Read, Update, Delete) operations on 15+ modules including Semesters, Divisions, Batches, Subjects, Faculty, Classrooms, and Laboratories.
- **Rules Configuration:** Sets up working days, time slots, holidays, and faculty maximum daily/weekly workload limits.
- **Timetable Generation:** Uses the "AI Scheduling Engine" to automatically generate the master timetable.
- **Conflict Resolution:** If the engine finds impossible constraints (e.g., not enough rooms for the requested lectures), the Admin views these "Pending Conflicts" and adjusts the rules.

### B. Faculty View (The Teachers)
Faculty members have a personalized, focused dashboard.
- **Personal Timetable:** Can view their daily and weekly lecture schedule. They only see where they need to be and what subject they are teaching.
- **Availability Settings:** Can submit their preferred availability or block out specific time slots (e.g., "Not available on Friday afternoons").
- **Workload Tracking:** Can see how many lectures they are assigned versus their maximum allowed workload.

### C. Student View (The End Users)
Students have a simple, read-only interface to stay informed.
- **Class Timetable:** Students log in to see the timetable specifically generated for their Division and Batch.
- **Real-time Updates:** If the Admin makes a change (e.g., a teacher is absent and a lecture is swapped), the student's view updates instantly.

---

## 3. What Has Been Made Until Now

Significant progress has been made on the core architecture, backend systems, and the Admin frontend UI.

### ✅ Backend Architecture & Database (PostgreSQL)
- **Enterprise Schema Design:** Completely overhauled the `schema.prisma` file to support an advanced relational database. 
- **18 Data Models Created:** Built database tables for `AcademicYear`, `Semester`, `Division`, `Batch`, `LabBatch`, `WorkingDay`, `TimeSlot`, `Holiday`, `FacultyAvailability`, `FacultySubject` (allocations), and a dedicated `TimetableConflict` model.
- **Dynamic CRUD Factory:** Developed a highly scalable `crudFactory.ts` in Express.js. This engine automatically generates REST API endpoints (`GET`, `POST`, `PUT`, `DELETE`) for all 18 Master Data modules, complete with pagination and search capabilities, drastically reducing backend boilerplate code.

### ✅ The Scheduling Engine (Algorithm)
- **Core Engine Built:** Implemented `backend/src/services/SchedulingEngine.ts`.
- **Constraint Satisfaction Heuristics:** Wrote the chronological slot-filling algorithm that successfully checks for and prevents:
  - **Double-booking of Faculty:** (A teacher cannot be in two places at once).
  - **Double-booking of Rooms:** (Two classes cannot happen in the same room).
  - **Division Conflicts:** (A specific class/division cannot have two lectures at the same time).
  - **Room Type Matching:** (Practical subjects are strictly assigned to `LABORATORY` room types).
  - **Workload Limits:** (Ensures faculty do not exceed their daily maximum lectures).
- **Conflict Tracking:** Built the logic to catch unresolvable blocks and push them to the database as actionable conflicts instead of crashing the generation process.

### ✅ Frontend Admin Panel (React UI)
- **Dashboard Refactor:** Upgraded `AdminDashboard.tsx` to include an advanced metrics overview with 10 key statistic cards (Total Students, Faculty, Rooms, Pending Conflicts, etc.).
- **Comprehensive Sidebar Navigation:** Implemented dynamic routing for all required Admin modules (Divisions, Classrooms, Faculty, Workload, etc.).
- **Smart Generic UI Component:** Created `GenericCrudUI.tsx`, a robust, dynamic table component. It handles Search, Add, and Delete operations. 
- **Local State Persistence:** Configured the frontend to save mock data directly into the browser's `localStorage`. This allows the Admin UI to be fully interactive and testable immediately, even without the local PostgreSQL database running. 
- **State Bleeding Bug Fixed:** Resolved a React component lifecycle bug ensuring that data entered into one module (e.g., Faculty) does not leak into another (e.g., Divisions).

### ⏳ Pending/Upcoming Tasks (Phase 3 & 4)
- Developing the **AI Assistant Engine** to auto-resolve timetable conflicts.
- Building out the **Faculty Dashboard** and **Student Dashboard** React pages.
- Implementing PDF/Excel Export functionalities for the generated timetables.
