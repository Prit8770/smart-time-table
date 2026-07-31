# Smart Time-Table Management System 📅🤖

![Version](https://img.shields.io/badge/version-1.0.0-blue.svg)
![License](https://img.shields.io/badge/license-MIT-green.svg)
![Node.js](https://img.shields.io/badge/Node.js-v18+-green.svg)
![React](https://img.shields.io/badge/React-18.x-blue.svg)
![PostgreSQL](https://img.shields.io/badge/PostgreSQL-14+-blue.svg)

An enterprise-grade Software as a Service (SaaS) application designed to automate, optimize, and manage academic timetables for colleges and universities. Powered by a constraint-satisfaction scheduling engine, it ensures 100% conflict-free timetable generation while strictly adhering to institutional rules.

---

## 🌟 Features

### 🏢 **Enterprise Master Data Management**
Manage over 15+ comprehensive data modules essential for academic scheduling:
- Academic Years, Semesters, Divisions, and Batches.
- Departments, Faculty, and Students.
- Classrooms and Laboratories.
- Working Days, Time Slots, and Holidays.
- Faculty Subject Allocations and Workload configurations.

### 🧠 **AI-Powered Scheduling Engine**
- **Conflict Prevention:** Automatically prevents faculty double-booking, room overlaps, and division clashes.
- **Rule Adherence:** Strictly adheres to faculty daily/weekly workload limits and prefers designated laboratory rooms for practical subjects.
- **Conflict Tracking:** Intelligently logs unresolvable edge cases to a dedicated `TimetableConflict` database for manual or AI-assisted resolution.

### 👥 **Role-Based Access Control (RBAC)**
- **Admin Panel:** Complete system control, metrics dashboard, master data CRUD, and timetable generation tools.
- **Faculty Dashboard (WIP):** Personalized schedules, workload tracking, and availability configurations.
- **Student Dashboard (WIP):** Clean, real-time read-only views of their respective batch/division timetables.

### ⚡ **Modern Technology Stack**
- **Frontend:** React.js, Tailwind CSS, Lucide React (Icons).
- **Backend:** Node.js, Express.js.
- **Database:** PostgreSQL with Prisma ORM.
- **API Design:** RESTful architecture with a scalable dynamic generic CRUD factory.

---

## 🏗️ Project Structure

```text
smart-time-table/
├── backend/
│   ├── prisma/             # Database schema and configuration
│   ├── src/
│   │   ├── controllers/    # Dynamic Generic CRUD Factory
│   │   ├── routes/         # Express API route handlers
│   │   ├── services/       # Core Scheduling Engine logic
│   │   └── index.ts        # Server entry point
│   ├── .env                # Backend environment variables
│   └── package.json
│
├── frontend/
│   ├── src/
│   │   ├── components/     # Reusable UI components (Layout, StatCards, etc.)
│   │   ├── pages/          # Admin Dashboard, GenericCrudUI, etc.
│   │   ├── App.tsx         # Frontend routing logic
│   │   └── main.tsx        # React DOM rendering
│   └── package.json
│
└── README.md
```

---

## 🚀 Getting Started

### Prerequisites
- [Node.js](https://nodejs.org/) (v18 or higher)
- [PostgreSQL](https://www.postgresql.org/) (Running locally or via Docker)

### 1. Database Setup
Ensure PostgreSQL is running. Configure your environment variables in `backend/.env`:
```env
DATABASE_URL="postgresql://user:password@localhost:5432/smart_timetable?schema=public"
```

### 2. Backend Initialization
```bash
cd backend
npm install
npx prisma db push
npx prisma generate
npm run dev
```

### 3. Frontend Initialization
```bash
cd frontend
npm install
npm run dev
```
The Admin Dashboard will be available at `http://localhost:5173`.

---

## 🤝 Contributing
Contributions, issues, and feature requests are welcome! 
Feel free to check the [issues page](https://github.com/Prit8770/smart-time-table/issues) if you want to contribute.

## 📝 License
This project is licensed under the MIT License.
