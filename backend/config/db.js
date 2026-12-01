// Database Configuration Layer (Firebase Cloud Firestore / NoSQL)
// Re-exports all Firebase Firestore operations

export {
  initDb,
  getDbStatus,
  getActiveSession,
  getCheckpoints,
  createCheckpoint,
  updateCheckpoint,
  deleteCheckpoint,
  advanceCheckpoint,
  getStudentsWithTelemetry,
  createStudent,
  updateStudent,
  deleteStudent,
  updateStudentStatus,
  updateStudentErrorNote,
  createLabSession,
  getStreamPosts,
  addStreamPost,
  getChatMessages,
  saveChatMessage,
  saveProjectSubmission,
  getProjectSubmissions,
} from './firebase.js';
