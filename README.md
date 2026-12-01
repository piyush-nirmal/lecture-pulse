# LecturePulse — Live Class Progress & Lab Platform

A modern real-time lecture pacing and lab assistant platform built with React 18, Node.js, Socket.IO, and Firebase Cloud Firestore.

---

## 👥 Role-Based Access Control (RBAC)

The platform enforces strict role separation between **Professors** and **Students**:

| Capability | Professor (`professor`) | Student (`student`) |
|---|:---:|:---:|
| **Live Class View** | Full instructor dashboard, class pacing metrics, real-time question feed | Focused student assistant, step instructions |
| **Step Progression** | Advance to next step, return to previous step | Read-only step tracking |
| **Report Status** | Monitor all student signals | One-click status pings: **Done**, **Working**, **Need Help** |
| **Questions & Help** | View and triage incoming student questions | Submit questions / errors directly to professor |
| **Class List (CRUD)** | Add, edit, delete, and search students | **Access Denied** (403 Forbidden) |
| **Create a Lab** | 3-step lab creation and launch | **Access Denied** (403 Forbidden) |

*You can test both roles in real time using the **Role Switcher** in the top navigation bar.*

---

## 💬 Plain-English Microcopy Standards

All academic and technical jargon has been replaced with intuitive, action-oriented language:

- `Lab Wizard` $\rightarrow$ **Create a Lab**
- `Student Roster / CRUD` $\rightarrow$ **Class List**
- `Live Console` $\rightarrow$ **Live Class**
- `Telemetry Signals` $\rightarrow$ **Live Progress**
- `Checkpoints` $\rightarrow$ **Steps / Tasks**
- `Advance Checkpoint` $\rightarrow$ **Next Step**
- `Done and ready` $\rightarrow$ **Done**
- `Still coding` $\rightarrow$ **Working**
- `Stuck or need help` $\rightarrow$ **Need Help**
- `Error report drawer` $\rightarrow$ **Ask your professor a question**

---

## 🗑️ Zero Dummy Data & Real Empty States

All hardcoded mock data, fake student arrays, and placeholder sessions have been removed:
- The system starts completely clean.
- If no lab has been started, a helpful empty state guides the professor: *"No active lab in progress. Click 'Create a Lab' to start a new live class."*
- If no students are enrolled, the Class List displays: *"No students in the class list yet. Click 'Add Student' to get started."*
- All operations read and write to **Firebase Cloud Firestore** (or the zero-config in-memory store if offline).

---

## 📁 3-Tier Architecture

```text
/ (Root)
├── frontend/                  # React 18 / Tailwind / Vite client
│   ├── src/
│   │   ├── components/        # Navbar, ProfessorDashboard, FloatingWidget, StudentModal
│   │   ├── pages/             # LiveSession, ClassroomFeed (Class List), LabWizard (Create a Lab), ProjectReport
│   │   ├── services/          # api.js (sends x-user-role headers) & socket.js
│   │   └── App.jsx            # State & Role Management
│   └── vite.config.js
├── backend/                   # Node.js / Express / Socket.IO API
│   ├── config/                # firebase.js & socket.js
│   ├── controllers/           # sessionController, studentController, telemetryController, aiController
│   ├── middleware/            # authMiddleware (Strict RBAC) & errorHandler
│   ├── routes/                # api.js
│   └── server.js
├── database/
│   └── schema/
│       └── firestore.rules    # Cloud Firestore security rules
└── package.json
```

---

## 🚀 Running the Project

```powershell
# 1. Start Backend API & Socket.IO (Port 5000)
npm run backend

# 2. In a second terminal, start Frontend Dev Server (Port 5173)
npm run frontend
```
