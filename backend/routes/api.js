import express from 'express';
import {
  getHealth,
  getActiveSessionData,
  getCheckpointsList,
  createCheckpointHandler,
  updateCheckpointHandler,
  deleteCheckpointHandler,
  advanceCheckpointHandler,
  createWizardSessionHandler,
  getStreamPostsHandler,
  addStreamPostHandler,
  getChatHistoryHandler,
  joinSessionByCodeHandler,
} from '../controllers/sessionController.js';
import {
  getStudents,
  createStudentHandler,
  updateStudentHandler,
  deleteStudentHandler,
  loginStudentHandler,
} from '../controllers/studentController.js';
import {
  updateStatus,
  updateNote,
} from '../controllers/telemetryController.js';
import { diagnoseError } from '../controllers/aiController.js';
import {
  exportClassCsv,
  uploadSubmission,
  downloadStarterCode,
  uploadProjectHandler,
  getSubmissionsHandler,
  getMySubmissionHandler,
} from '../controllers/fileController.js';
import { runCode, getRuntimes } from '../controllers/codeController.js';
import { requireProfessor } from '../middleware/authMiddleware.js';

export const router = express.Router();

// 1. Health Status
router.get('/health', getHealth);

// 2. Live Class & Progress (Open to authenticated roles)
router.get('/session/active', getActiveSessionData);
router.post('/session/join', joinSessionByCodeHandler);

// 3. Students / Class List (Strictly Professor-Only for full list & management)
router.post('/students/login', loginStudentHandler);
router.get('/students', requireProfessor, getStudents);
router.post('/students', requireProfessor, createStudentHandler);
router.put('/students/:id', requireProfessor, updateStudentHandler);
router.delete('/students/:id', requireProfessor, deleteStudentHandler);

// 4. Live Progress Updates & Questions (Open for students reporting their work)
router.post('/telemetry/status', updateStatus);
router.post('/telemetry/note', updateNote);

// 5. Steps / Milestones Management (Professor-Only modifications)
router.get('/checkpoints', getCheckpointsList);
router.post('/checkpoints', requireProfessor, createCheckpointHandler);
router.put('/checkpoints/:id', requireProfessor, updateCheckpointHandler);
router.delete('/checkpoints/:id', requireProfessor, deleteCheckpointHandler);
router.post('/checkpoints/advance', requireProfessor, advanceCheckpointHandler);

// 6. Create a Lab (Strictly Professor-Only)
router.post('/wizard/session', requireProfessor, createWizardSessionHandler);

// 7. Class Stream & Announcements + Chat History
router.get('/stream', getStreamPostsHandler);
router.post('/stream', requireProfessor, addStreamPostHandler);
router.get('/chat', getChatHistoryHandler);

// 8. AI Error Diagnostics
router.post('/ai/diagnose', diagnoseError);

// 9. File Handling: Cloud Uploads & Downloads
router.get('/export/csv', exportClassCsv);
router.post('/upload/submission', uploadSubmission);
router.post('/upload/project', uploadProjectHandler);
router.get('/submissions/mine', getMySubmissionHandler);
router.get('/submissions', requireProfessor, getSubmissionsHandler);
router.get('/download/starter', downloadStarterCode);

// 10. Code Execution Proxy (Wandbox) — open to all roles
router.post('/code/run', runCode);
router.get('/code/runtimes', getRuntimes);

export default router;

