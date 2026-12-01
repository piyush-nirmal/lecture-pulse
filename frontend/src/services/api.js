import { API_CONFIG, getDiceBearAvatar } from '../config/apiConfig';

const API_BASE = API_CONFIG.backendApiBase;

let currentRole = 'professor';
let currentUserId = 'prof_admin';

export function setCurrentAuth(role, userId) {
  currentRole = role;
  currentUserId = userId || (role === 'student' ? 'stu_current' : 'prof_admin');
}

export function getCurrentRole() {
  return currentRole;
}

function getHeaders() {
  return {
    'Content-Type': 'application/json',
    'x-user-role': currentRole,
    'x-user-id': currentUserId,
  };
}

export async function fetchHealth() {
  const res = await fetch(`${API_BASE}/health`, { headers: getHeaders() });
  return res.json();
}

export async function fetchActiveSession() {
  const res = await fetch(`${API_BASE}/session/active`, { headers: getHeaders() });
  return res.json();
}

export async function joinSessionByCode(code) {
  const res = await fetch(`${API_BASE}/session/join`, {
    method: 'POST',
    headers: getHeaders(),
    body: JSON.stringify({ code }),
  });
  const data = await res.json();
  if (!res.ok) {
    throw new Error(data.error || 'Failed to join lab.');
  }
  return data;
}

export async function fetchStudents(q = '') {
  const url = q ? `${API_BASE}/students?q=${encodeURIComponent(q)}` : `${API_BASE}/students`;
  const res = await fetch(url, { headers: getHeaders() });
  if (res.status === 403) {
    const data = await res.json();
    throw new Error(data.error || 'Access Denied: Only professors can view the class list.');
  }
  return res.json();
}

export async function loginStudent(name, email) {
  const res = await fetch(`${API_BASE}/students/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ name, email }),
  });
  const data = await res.json();
  if (!res.ok) {
    throw new Error(data.error || 'Failed to log in as student.');
  }
  return data;
}

export async function createStudent(data) {
  const res = await fetch(`${API_BASE}/students`, {
    method: 'POST',
    headers: getHeaders(),
    body: JSON.stringify(data),
  });
  if (res.status === 403) {
    const errData = await res.json();
    throw new Error(errData.error || 'Access Denied: Only professors can add students.');
  }
  return res.json();
}

export async function updateStudent(id, data) {
  const res = await fetch(`${API_BASE}/students/${id}`, {
    method: 'PUT',
    headers: getHeaders(),
    body: JSON.stringify(data),
  });
  if (res.status === 403) {
    const errData = await res.json();
    throw new Error(errData.error || 'Access Denied: Only professors can update students.');
  }
  return res.json();
}

export async function deleteStudent(id) {
  const res = await fetch(`${API_BASE}/students/${id}`, {
    method: 'DELETE',
    headers: getHeaders(),
  });
  if (res.status === 403) {
    const errData = await res.json();
    throw new Error(errData.error || 'Access Denied: Only professors can delete students.');
  }
  return res.json();
}

export async function sendTelemetryStatus(studentId, status) {
  const res = await fetch(`${API_BASE}/telemetry/status`, {
    method: 'POST',
    headers: getHeaders(),
    body: JSON.stringify({ studentId, status }),
  });
  return res.json();
}

export async function sendTelemetryNote(studentId, note) {
  const res = await fetch(`${API_BASE}/telemetry/note`, {
    method: 'POST',
    headers: getHeaders(),
    body: JSON.stringify({ studentId, note }),
  });
  return res.json();
}

export async function fetchCheckpoints() {
  const res = await fetch(`${API_BASE}/checkpoints`, { headers: getHeaders() });
  return res.json();
}

export async function advanceCheckpoint(stepNumber) {
  const res = await fetch(`${API_BASE}/checkpoints/advance`, {
    method: 'POST',
    headers: getHeaders(),
    body: JSON.stringify({ stepNumber }),
  });
  if (res.status === 403) {
    const errData = await res.json();
    throw new Error(errData.error || 'Access Denied: Only professors can change class steps.');
  }
  return res.json();
}

export async function createWizardSession(data) {
  const res = await fetch(`${API_BASE}/wizard/session`, {
    method: 'POST',
    headers: getHeaders(),
    body: JSON.stringify(data),
  });
  if (res.status === 403) {
    const errData = await res.json();
    throw new Error(errData.error || 'Access Denied: Only professors can create labs.');
  }
  return res.json();
}

export async function fetchStream() {
  const res = await fetch(`${API_BASE}/stream`, { headers: getHeaders() });
  return res.json();
}

export async function addStreamPost(data) {
  const res = await fetch(`${API_BASE}/stream`, {
    method: 'POST',
    headers: getHeaders(),
    body: JSON.stringify(data),
  });
  return res.json();
}

export async function diagnoseError(errorLog) {
  const res = await fetch(`${API_BASE}/ai/diagnose`, {
    method: 'POST',
    headers: getHeaders(),
    body: JSON.stringify({ errorLog }),
  });
  return res.json();
}

export async function fetchChatMessages(sessionId = 'general') {
  const res = await fetch(`${API_BASE}/chat?sessionId=${encodeURIComponent(sessionId || 'general')}`, {
    headers: getHeaders(),
  });
  return res.json();
}

// -------------------------------------------------------------
// FILE HANDLING: CLOUD UPLOAD & DOWNLOAD HELPERS
// -------------------------------------------------------------

export function downloadClassProgressCsv() {
  window.open(`${API_BASE}/export/csv`, '_blank');
}

export function downloadStarterCodeTemplate() {
  window.open(`${API_BASE}/download/starter`, '_blank');
}

export async function uploadSubmissionFile(filename, fileData) {
  const res = await fetch(`${API_BASE}/upload/submission`, {
    method: 'POST',
    headers: getHeaders(),
    body: JSON.stringify({ filename, fileData }),
  });
  return res.json();
}

export async function uploadProjectFiles(sessionId, studentId, studentName, files) {
  const res = await fetch(`${API_BASE}/upload/project`, {
    method: 'POST',
    headers: getHeaders(),
    body: JSON.stringify({ sessionId, studentId, studentName, files }),
  });
  const data = await res.json();
  if (!res.ok) {
    throw new Error(data.error || 'Failed to upload project files.');
  }
  return data;
}

export async function fetchMySubmission(sessionId, studentId) {
  const params = new URLSearchParams({
    sessionId: sessionId || 'general',
    studentId: studentId || 'stu_current',
  });
  const res = await fetch(`${API_BASE}/submissions/mine?${params.toString()}`, {
    headers: getHeaders(),
  });
  const data = await res.json();
  if (!res.ok) {
    throw new Error(data.error || 'No saved submission found.');
  }
  return data;
}

// -------------------------------------------------------------
// EXTERNAL APIS (2-3 External API Integrations)
// -------------------------------------------------------------

// External API 1: GitHub REST API (public repo templates)
export async function fetchGitHubRepoDetails() {
  try {
    const res = await fetch(API_CONFIG.githubRepoApi);
    const data = await res.json();
    return {
      name: data.full_name || 'facebook/react',
      stars: data.stargazers_count || 220000,
      description: data.description || 'The library for web and native user interfaces.',
      license: data.license?.spdx_id || 'MIT',
    };
  } catch (err) {
    return { name: 'facebook/react', stars: 228000, description: 'React Open Source Ecosystem', license: 'MIT' };
  }
}

// External API 2: External Educational Tech Quotes API
export async function fetchExternalTechQuote() {
  try {
    const res = await fetch(API_CONFIG.techQuoteApi);
    const data = await res.json();
    return { quote: data.quote, author: data.author };
  } catch (err) {
    return { quote: 'Simplicity is prerequisite for reliability.', author: 'Edsger W. Dijkstra' };
  }
}

// External API 3: DiceBear Avatar Generator API
export function getExternalDiceBearAvatar(seed) {
  return getDiceBearAvatar(seed);
}
