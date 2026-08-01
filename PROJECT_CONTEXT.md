# Project Context

## Directory Structure

```text
smart-time-table/
├── AI_INTEGRATION_PLAN.md
├── PROJECT_CONTEXT.md
├── PROJECT_DOCUMENTATION.md
├── README.md
├── backend
│   ├── .gitignore
│   ├── package-lock.json
│   ├── package.json
│   ├── prisma
│   │   └── schema.prisma
│   ├── prisma.config.d.ts
│   ├── prisma.config.d.ts.map
│   ├── prisma.config.js.map
│   ├── prisma.config.ts
│   ├── skills-lock.json
│   ├── src
│   │   ├── controllers
│   │   │   └── crudFactory.ts
│   │   ├── index.ts
│   │   ├── middleware
│   │   │   └── auth.ts
│   │   ├── routes
│   │   │   ├── api.ts
│   │   │   ├── auth.ts
│   │   │   ├── department.ts
│   │   │   └── generate.ts
│   │   └── services
│   │       ├── SchedulingEngine.ts
│   │       └── timetableService.ts
│   └── tsconfig.json
└── frontend
    ├── .gitignore
    ├── .oxlintrc.json
    ├── README.md
    ├── index.html
    ├── package-lock.json
    ├── package.json
    ├── public
    │   ├── favicon.svg
    │   └── icons.svg
    ├── src
    │   ├── App.css
    │   ├── App.tsx
    │   ├── assets
    │   │   ├── hero.png
    │   │   ├── react.svg
    │   │   └── vite.svg
    │   ├── components
    │   │   └── Layout.tsx
    │   ├── context
    │   │   └── AuthContext.tsx
    │   ├── index.css
    │   ├── main.tsx
    │   └── pages
    │       ├── AdminAuth.tsx
    │       ├── AdminDashboard.tsx
    │       ├── AdminSemesters.tsx
    │       ├── AdminSubjects.tsx
    │       ├── FacultyAuth.tsx
    │       ├── FacultyDashboard.tsx
    │       ├── LandingPage.tsx
    │       ├── StudentAuth.tsx
    │       ├── StudentDashboard.tsx
    │       └── admin
    │           └── GenericCrudUI.tsx
    ├── tsconfig.app.json
    ├── tsconfig.json
    ├── tsconfig.node.json
    └── vite.config.ts
```

## Key Technologies & Architecture
- **Frontend**: React, Vite, TypeScript
- **Backend**: Node.js, Express, TypeScript, Prisma ORM
- **Database**: PostgreSQL (Supabase)

## Key Files Overview
### Root
- `PROJECT_DOCUMENTATION.md`: Contains the overall project plan, RBAC specifications, and features.
- `AI_INTEGRATION_PLAN.md`: Design doc for the AI layers (intake, conflict repair, conversational edits, explanations), the solver upgrades they depend on, and model/provider selection. Not yet implemented.

### Backend (`/backend`)
- `/src/index.ts`: Entry point for the Express server.
- `/src/routes/*`: Express route handlers for the API.
- `/src/controllers/crudFactory.ts`: Generic CRUD controller for models.
- `/src/services/SchedulingEngine.ts`: Core algorithm for timetable generation.
- `/prisma/schema.prisma`: Database schema definition using Prisma.

### Frontend (`/frontend`)
- `/src/App.tsx`: Main React application component containing routing.
- `/src/pages/*`: React components for individual pages (Admin Dashboard, Faculty Auth, etc.).
- `/src/context/AuthContext.tsx`: React context for managing user authentication state.
- `/src/pages/admin/GenericCrudUI.tsx`: Reusable UI component for CRUD operations in the admin panel.
