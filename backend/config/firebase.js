import dotenv from 'dotenv';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Load backend/.env
dotenv.config({ path: path.join(__dirname, '..', '.env') });

let admin = null;
let firestoreDb = null; // Admin SDK
let webDb = null;       // Web SDK Firestore
let firebaseActive = false;

// Modular Firebase Web SDK helpers
let fApp = null;
let fDb = null;
let fCollection = null;
let fDoc = null;
let fGetDocs = null;
let fGetDoc = null;
let fSetDoc = null;
let fAddDoc = null;
let fUpdateDoc = null;
let fDeleteDoc = null;
let fQuery = null;
let fWhere = null;

// Clean In-Memory Store (Zero Dummy Data - 100% Real User State)
const memoryStore = {
  classrooms: [],
  sessions: [],
  checkpoints: [],
  students: [],
  telemetry: [],
  stream_posts: [],
  chats: [],
  submissions: [],
};

// Initialize Firebase SDK & Cloud Firestore
export async function initDb() {
  try {
    const keyPath = process.env.FIREBASE_SERVICE_ACCOUNT_KEY || path.join(__dirname, '..', 'serviceAccountKey.json');
    const hasKeyFile = fs.existsSync(keyPath);
    const hasEnvCredentials = process.env.FIREBASE_PROJECT_ID && process.env.FIREBASE_CLIENT_EMAIL && process.env.FIREBASE_PRIVATE_KEY;
    const hasWebConfig = process.env.FIREBASE_API_KEY && process.env.FIREBASE_PROJECT_ID;

    if (hasKeyFile || hasEnvCredentials) {
      // 1. Firebase Admin SDK
      const fbAdminModule = await import('firebase-admin');
      admin = fbAdminModule.default || fbAdminModule;
      let credentialConfig;
      if (hasKeyFile) {
        const serviceAccount = JSON.parse(fs.readFileSync(keyPath, 'utf8'));
        credentialConfig = admin.credential.cert(serviceAccount);
      } else {
        credentialConfig = admin.credential.cert({
          projectId: process.env.FIREBASE_PROJECT_ID,
          clientEmail: process.env.FIREBASE_CLIENT_EMAIL,
          privateKey: (process.env.FIREBASE_PRIVATE_KEY || '').replace(/\\n/g, '\n'),
        });
      }

      if (!admin.apps.length) {
        admin.initializeApp({
          credential: credentialConfig,
          databaseURL: process.env.FIREBASE_DATABASE_URL || undefined,
        });
      }

      firestoreDb = admin.firestore();
      await firestoreDb.collection('sessions').limit(1).get();
      firebaseActive = true;
      console.log('===============================================');
      console.log('[Firebase] Connected successfully to Cloud Firestore (Admin SDK)');
      console.log(`[Firebase] Project: ${process.env.FIREBASE_PROJECT_ID || 'Configured via Key File'}`);
      console.log('===============================================');
    } else if (hasWebConfig) {
      // 2. Firebase Web Modular SDK
      const { initializeApp } = await import('firebase/app');
      const firestore = await import('firebase/firestore');

      fCollection = firestore.collection;
      fDoc = firestore.doc;
      fGetDocs = firestore.getDocs;
      fGetDoc = firestore.getDoc;
      fSetDoc = firestore.setDoc;
      fAddDoc = firestore.addDoc;
      fUpdateDoc = firestore.updateDoc;
      fDeleteDoc = firestore.deleteDoc;
      fQuery = firestore.query;
      fWhere = firestore.where;

      const firebaseConfig = {
        apiKey: process.env.FIREBASE_API_KEY,
        authDomain: process.env.FIREBASE_AUTH_DOMAIN || `${process.env.FIREBASE_PROJECT_ID}.firebaseapp.com`,
        projectId: process.env.FIREBASE_PROJECT_ID,
        storageBucket: process.env.FIREBASE_STORAGE_BUCKET || `${process.env.FIREBASE_PROJECT_ID}.firebasestorage.app`,
        messagingSenderId: process.env.FIREBASE_MESSAGING_SENDER_ID,
        appId: process.env.FIREBASE_APP_ID,
        measurementId: process.env.FIREBASE_MEASUREMENT_ID,
      };

      fApp = initializeApp(firebaseConfig);
      webDb = firestore.getFirestore(fApp);

      // Verify connection by reading sessions collection
      await fGetDocs(fCollection(webDb, 'sessions'));
      firebaseActive = true;

      console.log('===============================================');
      console.log('[Firebase] Connected successfully to Cloud Firestore (Web SDK)');
      console.log(`[Firebase] Project: ${process.env.FIREBASE_PROJECT_ID}`);
      console.log('===============================================');
    } else {
      throw new Error('No Firebase credentials found in backend/.env or serviceAccountKey.json');
    }
  } catch (err) {
    firebaseActive = false;
    console.log('===============================================');
    console.warn('[Firebase Notice] Cloud Firestore connection:');
    console.warn(`  ${err.message}`);
    console.warn('[Firebase Notice] Active Mode: Zero-config in-memory store (starts empty with real user data).');
    console.log('===============================================');
  }
}

// Return database engine status
export function getDbStatus() {
  return {
    engine: 'Firebase Cloud Firestore',
    connected: firebaseActive,
    project: process.env.FIREBASE_PROJECT_ID || 'lecturepulse-live',
    activeDriver: firebaseActive
      ? firestoreDb
        ? 'Firebase Admin SDK (Cloud Firestore)'
        : 'Firebase Web Modular SDK (Cloud Firestore)'
      : 'In-Memory Store (Empty initial state, live user writes)',
  };
}

// -------------------------------------------------------------
// SESSIONS & STEPS OPERATIONS
// -------------------------------------------------------------

export async function getActiveSession(sessionCode) {
  // 1. Try Web SDK
  if (firebaseActive && webDb) {
    try {
      const q = sessionCode
        ? fQuery(fCollection(webDb, 'sessions'), fWhere('session_code', '==', String(sessionCode)))
        : fQuery(fCollection(webDb, 'sessions'), fWhere('is_active', '==', true));
      const snap = await fGetDocs(q);
      if (!snap.empty) {
        return { id: snap.docs[0].id, ...snap.docs[0].data() };
      }
    } catch (e) {
      console.error('[Firebase Error] getActiveSession (Web SDK)', e.message);
    }
  }

  // 2. Try Admin SDK
  if (firebaseActive && firestoreDb) {
    try {
      let query = firestoreDb.collection('sessions');
      if (sessionCode) {
        query = query.where('session_code', '==', sessionCode);
      } else {
        query = query.where('is_active', '==', true);
      }
      const snap = await query.limit(1).get();
      if (!snap.empty) {
        return { id: snap.docs[0].id, ...snap.docs[0].data() };
      }
    } catch (e) {
      console.error('[Firebase Error] getActiveSession (Admin SDK)', e.message);
    }
  }

  // Fallback to memory
  if (sessionCode) {
    return memoryStore.sessions.find((s) => String(s.session_code) === String(sessionCode)) || null;
  }
  return memoryStore.sessions.find((s) => s.is_active) || memoryStore.sessions[0] || null;
}

export async function getCheckpoints(sessionId) {
  if (!sessionId) return [];

  // 1. Try Web SDK
  if (firebaseActive && webDb) {
    try {
      const q = fQuery(fCollection(webDb, 'checkpoints'), fWhere('session_id', '==', sessionId));
      const snap = await fGetDocs(q);
      if (!snap.empty) {
        const list = snap.docs.map((d) => ({ id: d.id, ...d.data() }));
        return list.sort((a, b) => a.step_number - b.step_number);
      }
    } catch (e) {
      console.error('[Firebase Error] getCheckpoints (Web SDK)', e.message);
    }
  }

  // 2. Try Admin SDK
  if (firebaseActive && firestoreDb) {
    try {
      const snap = await firestoreDb
        .collection('checkpoints')
        .where('session_id', '==', sessionId)
        .get();
      if (!snap.empty) {
        const list = snap.docs.map((doc) => ({ id: doc.id, ...doc.data() }));
        return list.sort((a, b) => a.step_number - b.step_number);
      }
    } catch (e) {
      console.error('[Firebase Error] getCheckpoints (Admin SDK)', e.message);
    }
  }

  return memoryStore.checkpoints.filter((c) => c.session_id === sessionId);
}

export async function createCheckpoint(data) {
  const { sessionId, stepNumber, totalSteps, title, description, targetMinutes = 10 } = data;
  const newCheckpoint = {
    id: `step_${Date.now()}_${Math.random().toString(36).substr(2, 4)}`,
    session_id: sessionId,
    step_number: parseInt(stepNumber, 10),
    total_steps: parseInt(totalSteps, 10),
    title,
    description: description || '',
    target_minutes: parseInt(targetMinutes, 10),
  };

  // 1. Try Web SDK
  if (firebaseActive && webDb) {
    try {
      const docRef = await fAddDoc(fCollection(webDb, 'checkpoints'), newCheckpoint);
      newCheckpoint.id = docRef.id;
    } catch (e) {
      console.error('[Firebase Error] createCheckpoint (Web SDK)', e.message);
    }
  } else if (firebaseActive && firestoreDb) {
    try {
      const docRef = await firestoreDb.collection('checkpoints').add(newCheckpoint);
      newCheckpoint.id = docRef.id;
    } catch (e) {
      console.error('[Firebase Error] createCheckpoint (Admin SDK)', e.message);
    }
  }

  memoryStore.checkpoints.push(newCheckpoint);
  return newCheckpoint;
}

export async function updateCheckpoint(id, data) {
  const { title, description, targetMinutes } = data;
  const updateData = {};
  if (title !== undefined) updateData.title = title;
  if (description !== undefined) updateData.description = description;
  if (targetMinutes !== undefined) updateData.target_minutes = parseInt(targetMinutes, 10);

  if (firebaseActive && webDb) {
    try {
      await fUpdateDoc(fDoc(webDb, 'checkpoints', String(id)), updateData);
    } catch (e) {
      console.error('[Firebase Error] updateCheckpoint (Web SDK)', e.message);
    }
  } else if (firebaseActive && firestoreDb) {
    try {
      await firestoreDb.collection('checkpoints').doc(String(id)).update(updateData);
    } catch (e) {
      console.error('[Firebase Error] updateCheckpoint (Admin SDK)', e.message);
    }
  }

  const cp = memoryStore.checkpoints.find((c) => String(c.id) === String(id));
  if (cp) {
    Object.assign(cp, updateData);
  }
  return cp;
}

export async function deleteCheckpoint(id) {
  if (firebaseActive && webDb) {
    try {
      await fDeleteDoc(fDoc(webDb, 'checkpoints', String(id)));
    } catch (e) {
      console.error('[Firebase Error] deleteCheckpoint (Web SDK)', e.message);
    }
  } else if (firebaseActive && firestoreDb) {
    try {
      await firestoreDb.collection('checkpoints').doc(String(id)).delete();
    } catch (e) {
      console.error('[Firebase Error] deleteCheckpoint (Admin SDK)', e.message);
    }
  }

  const idx = memoryStore.checkpoints.findIndex((c) => String(c.id) === String(id));
  if (idx !== -1) {
    memoryStore.checkpoints.splice(idx, 1);
    return true;
  }
  return false;
}

export async function advanceCheckpoint(sessionId, stepNumber) {
  if (!sessionId) return null;

  if (firebaseActive && webDb) {
    try {
      await fUpdateDoc(fDoc(webDb, 'sessions', sessionId), {
        current_step: stepNumber,
      });
    } catch (e) {
      console.error('[Firebase Error] advanceCheckpoint (Web SDK)', e.message);
    }
  } else if (firebaseActive && firestoreDb) {
    try {
      await firestoreDb.collection('sessions').doc(sessionId).update({
        current_step: stepNumber,
      });
    } catch (e) {
      console.error('[Firebase Error] advanceCheckpoint (Admin SDK)', e.message);
    }
  }

  const session = memoryStore.sessions.find((s) => s.id === sessionId);
  if (session) {
    session.current_step = stepNumber;
  }
  return session;
}

// -------------------------------------------------------------
// STUDENTS & LIVE PROGRESS
// -------------------------------------------------------------

export async function getStudentsWithTelemetry(sessionId, searchQuery = '') {
  const q = searchQuery ? searchQuery.toLowerCase().trim() : '';

  // 1. Try Web SDK
  if (firebaseActive && webDb) {
    try {
      const stuSnap = await fGetDocs(fCollection(webDb, 'students'));
      let teleMap = new Map();
      if (sessionId) {
        try {
          const teleSnap = await fGetDocs(
            fQuery(fCollection(webDb, 'telemetry'), fWhere('session_id', '==', sessionId))
          );
          teleSnap.docs.forEach((doc) => {
            const d = doc.data();
            teleMap.set(d.student_id, d);
          });
        } catch (e) {
          console.warn('[Firebase] telemetry query notice', e.message);
        }
      }

      let list = stuSnap.docs.map((doc) => {
        const student = { id: doc.id, ...doc.data() };
        const tele = teleMap.get(student.id);
        return {
          id: student.id,
          name: student.name || 'Unnamed Student',
          email: student.email || '',
          avatar: student.avatar || `https://api.dicebear.com/7.x/bottts/svg?seed=${encodeURIComponent(student.name || 'Student')}`,
          status: tele ? tele.status : 'working',
          timeOnStepMinutes: tele ? tele.time_on_step_minutes || 0 : 0,
          errorNote: tele ? tele.error_note : null,
          noteTimestamp: tele ? tele.note_timestamp : null,
          acknowledged: tele ? tele.acknowledged : false,
        };
      });

      if (q) {
        list = list.filter(
          (s) =>
            (s.name && s.name.toLowerCase().includes(q)) ||
            (s.email && s.email.toLowerCase().includes(q)) ||
            (s.status && s.status.toLowerCase().includes(q))
        );
      }
      return list.sort((a, b) => a.name.localeCompare(b.name));
    } catch (e) {
      console.error('[Firebase Error] getStudentsWithTelemetry (Web SDK)', e.message);
    }
  }

  // 2. Try Admin SDK
  if (firebaseActive && firestoreDb) {
    try {
      const stuSnap = await firestoreDb.collection('students').get();
      let teleSnapDocs = [];
      if (sessionId) {
        const teleSnap = await firestoreDb
          .collection('telemetry')
          .where('session_id', '==', sessionId)
          .get();
        teleSnapDocs = teleSnap.docs;
      }

      const teleMap = new Map();
      teleSnapDocs.forEach((doc) => {
        const d = doc.data();
        teleMap.set(d.student_id, d);
      });

      let list = stuSnap.docs.map((doc) => {
        const student = { id: doc.id, ...doc.data() };
        const tele = teleMap.get(student.id);
        return {
          id: student.id,
          name: student.name,
          email: student.email,
          avatar: student.avatar,
          status: tele ? tele.status : 'working',
          timeOnStepMinutes: tele ? tele.time_on_step_minutes || 0 : 0,
          errorNote: tele ? tele.error_note : null,
          noteTimestamp: tele ? tele.note_timestamp : null,
          acknowledged: tele ? tele.acknowledged : false,
        };
      });

      if (q) {
        list = list.filter(
          (s) =>
            (s.name && s.name.toLowerCase().includes(q)) ||
            (s.email && s.email.toLowerCase().includes(q)) ||
            (s.status && s.status.toLowerCase().includes(q))
        );
      }
      return list.sort((a, b) => a.name.localeCompare(b.name));
    } catch (e) {
      console.error('[Firebase Error] getStudentsWithTelemetry (Admin SDK)', e.message);
    }
  }

  // In-memory fallback
  let list = memoryStore.students.map((student) => {
    const tele = memoryStore.telemetry.find(
      (t) => (!sessionId || t.session_id === sessionId) && t.student_id === student.id
    );
    return {
      id: student.id,
      name: student.name,
      email: student.email,
      avatar: student.avatar,
      status: tele ? tele.status : 'working',
      timeOnStepMinutes: tele ? tele.time_on_step_minutes : 0,
      errorNote: tele ? tele.error_note : null,
      noteTimestamp: tele ? tele.note_timestamp : null,
      acknowledged: tele ? tele.acknowledged : false,
    };
  });

  if (q) {
    list = list.filter(
      (s) =>
        (s.name && s.name.toLowerCase().includes(q)) ||
        (s.email && s.email.toLowerCase().includes(q)) ||
        (s.status && s.status.toLowerCase().includes(q))
    );
  }

  return list.sort((a, b) => a.name.localeCompare(b.name));
}

export async function createStudent({ name, email, avatar, status = 'working', sessionId }) {
  const id = `stu_${Date.now()}`;
  const studentAvatar = avatar || `https://api.dicebear.com/7.x/bottts/svg?seed=${encodeURIComponent(name)}`;
  const newStudent = { id, name, email, avatar: studentAvatar, createdAt: new Date().toISOString() };

  // 1. Try Web SDK
  if (firebaseActive && webDb) {
    try {
      await fSetDoc(fDoc(webDb, 'students', id), newStudent);
      if (sessionId) {
        const teleDocId = `${sessionId}_${id}`;
        await fSetDoc(fDoc(webDb, 'telemetry', teleDocId), {
          session_id: sessionId,
          student_id: id,
          status,
          time_on_step_minutes: 0,
          error_note: null,
          note_timestamp: null,
          updated_at: new Date().toISOString(),
        });
      }
      console.log(`[Firebase] Student ${name} written successfully to Cloud Firestore!`);
    } catch (e) {
      console.error('[Firebase Error] createStudent (Web SDK)', e.message);
    }
  } else if (firebaseActive && firestoreDb) {
    try {
      await firestoreDb.collection('students').doc(id).set(newStudent);
      if (sessionId) {
        const teleDocId = `${sessionId}_${id}`;
        await firestoreDb.collection('telemetry').doc(teleDocId).set({
          session_id: sessionId,
          student_id: id,
          status,
          time_on_step_minutes: 0,
          error_note: null,
          note_timestamp: null,
          updated_at: new Date().toISOString(),
        });
      }
    } catch (e) {
      console.error('[Firebase Error] createStudent (Admin SDK)', e.message);
    }
  }

  memoryStore.students.push(newStudent);
  if (sessionId) {
    memoryStore.telemetry.push({
      session_id: sessionId,
      student_id: id,
      status,
      time_on_step_minutes: 0,
      error_note: null,
      note_timestamp: null,
    });
  }

  return { ...newStudent, status };
}

export async function updateStudent(id, { name, email, avatar, status, sessionId }) {
  const updateData = {};
  if (name) updateData.name = name;
  if (email) updateData.email = email;
  if (avatar) updateData.avatar = avatar;

  if (firebaseActive && webDb) {
    try {
      if (Object.keys(updateData).length > 0) {
        await fUpdateDoc(fDoc(webDb, 'students', id), updateData);
      }
      if (status && sessionId) {
        const teleDocId = `${sessionId}_${id}`;
        await fSetDoc(
          fDoc(webDb, 'telemetry', teleDocId),
          {
            session_id: sessionId,
            student_id: id,
            status,
            updated_at: new Date().toISOString(),
          },
          { merge: true }
        );
      }
    } catch (e) {
      console.error('[Firebase Error] updateStudent (Web SDK)', e.message);
    }
  } else if (firebaseActive && firestoreDb) {
    try {
      if (Object.keys(updateData).length > 0) {
        await firestoreDb.collection('students').doc(id).update(updateData);
      }
      if (status && sessionId) {
        const teleDocId = `${sessionId}_${id}`;
        await firestoreDb.collection('telemetry').doc(teleDocId).set(
          {
            session_id: sessionId,
            student_id: id,
            status,
            updated_at: new Date().toISOString(),
          },
          { merge: true }
        );
      }
    } catch (e) {
      console.error('[Firebase Error] updateStudent (Admin SDK)', e.message);
    }
  }

  const student = memoryStore.students.find((s) => s.id === id);
  if (student) {
    Object.assign(student, updateData);
  }
  if (status && sessionId) {
    let tele = memoryStore.telemetry.find((t) => t.session_id === sessionId && t.student_id === id);
    if (tele) {
      tele.status = status;
    } else {
      memoryStore.telemetry.push({
        session_id: sessionId,
        student_id: id,
        status,
        time_on_step_minutes: 0,
        error_note: null,
        note_timestamp: null,
      });
    }
  }
  return { ...student, status };
}

export async function deleteStudent(id, sessionId) {
  if (firebaseActive && webDb) {
    try {
      await fDeleteDoc(fDoc(webDb, 'students', id));
      if (sessionId) {
        await fDeleteDoc(fDoc(webDb, 'telemetry', `${sessionId}_${id}`));
      }
    } catch (e) {
      console.error('[Firebase Error] deleteStudent (Web SDK)', e.message);
    }
  } else if (firebaseActive && firestoreDb) {
    try {
      await firestoreDb.collection('students').doc(id).delete();
      if (sessionId) {
        await firestoreDb.collection('telemetry').doc(`${sessionId}_${id}`).delete();
      }
    } catch (e) {
      console.error('[Firebase Error] deleteStudent (Admin SDK)', e.message);
    }
  }

  const sIdx = memoryStore.students.findIndex((s) => s.id === id);
  if (sIdx !== -1) {
    memoryStore.students.splice(sIdx, 1);
  }
  if (sessionId) {
    const tIdx = memoryStore.telemetry.findIndex((t) => t.student_id === id && t.session_id === sessionId);
    if (tIdx !== -1) {
      memoryStore.telemetry.splice(tIdx, 1);
    }
  }
  return true;
}

export async function updateStudentStatus(sessionId, studentId, status) {
  const payload = {
    session_id: sessionId,
    student_id: studentId,
    status,
    updated_at: new Date().toISOString(),
  };

  if (firebaseActive && webDb) {
    try {
      const teleDocId = `${sessionId}_${studentId}`;
      await fSetDoc(fDoc(webDb, 'telemetry', teleDocId), payload, { merge: true });
    } catch (e) {
      console.error('[Firebase Error] updateStudentStatus (Web SDK)', e.message);
    }
  } else if (firebaseActive && firestoreDb) {
    try {
      const teleDocId = `${sessionId}_${studentId}`;
      await firestoreDb.collection('telemetry').doc(teleDocId).set(payload, { merge: true });
    } catch (e) {
      console.error('[Firebase Error] updateStudentStatus (Admin SDK)', e.message);
    }
  }

  let tele = memoryStore.telemetry.find(
    (t) => t.session_id === sessionId && t.student_id === studentId
  );
  if (tele) {
    tele.status = status;
  } else {
    tele = {
      session_id: sessionId,
      student_id: studentId,
      status,
      time_on_step_minutes: 1,
      error_note: null,
      note_timestamp: null,
    };
    memoryStore.telemetry.push(tele);
  }
  return tele;
}

export async function updateStudentErrorNote(sessionId, studentId, errorNote) {
  const timestamp = new Date().toISOString();
  const payload = {
    session_id: sessionId,
    student_id: studentId,
    status: 'stuck',
    error_note: errorNote,
    note_timestamp: timestamp,
    updated_at: timestamp,
  };

  if (firebaseActive && webDb) {
    try {
      const teleDocId = `${sessionId}_${studentId}`;
      await fSetDoc(fDoc(webDb, 'telemetry', teleDocId), payload, { merge: true });
    } catch (e) {
      console.error('[Firebase Error] updateStudentErrorNote (Web SDK)', e.message);
    }
  } else if (firebaseActive && firestoreDb) {
    try {
      const teleDocId = `${sessionId}_${studentId}`;
      await firestoreDb.collection('telemetry').doc(teleDocId).set(payload, { merge: true });
    } catch (e) {
      console.error('[Firebase Error] updateStudentErrorNote (Admin SDK)', e.message);
    }
  }

  let tele = memoryStore.telemetry.find(
    (t) => t.session_id === sessionId && t.student_id === studentId
  );
  if (tele) {
    tele.error_note = errorNote;
    tele.status = 'stuck';
    tele.note_timestamp = timestamp;
  } else {
    tele = {
      session_id: sessionId,
      student_id: studentId,
      status: 'stuck',
      time_on_step_minutes: 1,
      error_note: errorNote,
      note_timestamp: timestamp,
    };
    memoryStore.telemetry.push(tele);
  }
  return tele;
}

// -------------------------------------------------------------
// CREATE A LAB (SESSION CREATION)
// -------------------------------------------------------------

export async function createLabSession({ title, code, course = 'CS101', checkpoints = [] }) {
  const sessionId = `lab_${Date.now()}`;
  const totalSteps = checkpoints.length || 1;

  const newSession = {
    id: sessionId,
    session_code: String(code || '2026'),
    classroom_id: course,
    title,
    current_step: 1,
    total_steps: totalSteps,
    is_active: true,
    started_at: new Date().toISOString(),
  };

  // 1. Try Web SDK
  if (firebaseActive && webDb) {
    try {
      // Deactivate older active sessions
      const activeSnaps = await fGetDocs(
        fQuery(fCollection(webDb, 'sessions'), fWhere('is_active', '==', true))
      );
      for (const d of activeSnaps.docs) {
        await fUpdateDoc(fDoc(webDb, 'sessions', d.id), { is_active: false });
      }

      // Save new session
      await fSetDoc(fDoc(webDb, 'sessions', sessionId), newSession);

      // Save checkpoints
      for (let i = 0; i < checkpoints.length; i++) {
        const cp = checkpoints[i];
        await fAddDoc(fCollection(webDb, 'checkpoints'), {
          session_id: sessionId,
          step_number: i + 1,
          total_steps: totalSteps,
          title: cp.title,
          description: cp.description || '',
          target_minutes: parseInt(cp.targetMinutes || 10, 10),
        });
      }
      console.log(`[Firebase] Lab session ${sessionId} written successfully to Cloud Firestore!`);
    } catch (e) {
      console.error('[Firebase Error] createLabSession (Web SDK)', e.message);
    }
  } else if (firebaseActive && firestoreDb) {
    try {
      const activeSnaps = await firestoreDb.collection('sessions').where('is_active', '==', true).get();
      const batch = firestoreDb.batch();
      activeSnaps.docs.forEach((doc) => {
        batch.update(doc.ref, { is_active: false });
      });
      await batch.commit();

      await firestoreDb.collection('sessions').doc(sessionId).set(newSession);
      for (let i = 0; i < checkpoints.length; i++) {
        const cp = checkpoints[i];
        await firestoreDb.collection('checkpoints').add({
          session_id: sessionId,
          step_number: i + 1,
          total_steps: totalSteps,
          title: cp.title,
          description: cp.description || '',
          target_minutes: parseInt(cp.targetMinutes || 10, 10),
        });
      }
    } catch (e) {
      console.error('[Firebase Error] createLabSession (Admin SDK)', e.message);
    }
  }

  memoryStore.sessions.forEach((s) => (s.is_active = false));
  memoryStore.sessions.unshift(newSession);
  checkpoints.forEach((cp, idx) => {
    memoryStore.checkpoints.push({
      id: `step_${Date.now()}_${idx + 1}`,
      session_id: sessionId,
      step_number: idx + 1,
      total_steps: totalSteps,
      title: cp.title,
      description: cp.description || '',
      target_minutes: parseInt(cp.targetMinutes || 10, 10),
    });
  });

  return newSession;
}

// -------------------------------------------------------------
// CLASS ANNOUNCEMENTS & POSTS
// -------------------------------------------------------------

export async function getStreamPosts(sessionId) {
  if (!sessionId) return [];

  if (firebaseActive && webDb) {
    try {
      const q = fQuery(fCollection(webDb, 'stream_posts'), fWhere('session_id', '==', sessionId));
      const snap = await fGetDocs(q);
      if (!snap.empty) {
        return snap.docs.map((d) => ({ id: d.id, ...d.data() }));
      }
    } catch (e) {
      console.error('[Firebase Error] getStreamPosts (Web SDK)', e.message);
    }
  } else if (firebaseActive && firestoreDb) {
    try {
      const snap = await firestoreDb
        .collection('stream_posts')
        .where('session_id', '==', sessionId)
        .get();
      if (!snap.empty) {
        return snap.docs.map((d) => ({ id: d.id, ...d.data() }));
      }
    } catch (e) {
      console.error('[Firebase Error] getStreamPosts (Admin SDK)', e.message);
    }
  }

  return memoryStore.stream_posts.filter((p) => p.session_id === sessionId);
}

export async function addStreamPost(sessionId, { author, authorRole, title, content, tag, meetLink }) {
  const newPost = {
    id: `post_${Date.now()}`,
    session_id: sessionId,
    author: author || 'Professor',
    author_role: authorRole || 'Professor',
    title,
    content,
    tag: tag || 'Announcement',
    meet_link: meetLink || null,
    pinned: false,
    created_at: new Date().toISOString(),
  };

  if (firebaseActive && webDb) {
    try {
      const docRef = await fAddDoc(fCollection(webDb, 'stream_posts'), newPost);
      newPost.id = docRef.id;
    } catch (e) {
      console.error('[Firebase Error] addStreamPost (Web SDK)', e.message);
    }
  } else if (firebaseActive && firestoreDb) {
    try {
      const docRef = await firestoreDb.collection('stream_posts').add(newPost);
      newPost.id = docRef.id;
    } catch (e) {
      console.error('[Firebase Error] addStreamPost (Admin SDK)', e.message);
    }
  }

  memoryStore.stream_posts.unshift(newPost);
  return newPost;
}

// -------------------------------------------------------------
// LIVE CLASS CHAT PERSISTENCE
// -------------------------------------------------------------

export async function getChatMessages(sessionId = 'general') {
  const sid = sessionId || 'general';

  if (firebaseActive && webDb) {
    try {
      const q = fQuery(fCollection(webDb, 'chats'), fWhere('sessionId', '==', sid));
      const snap = await fGetDocs(q);
      if (!snap.empty) {
        return snap.docs
          .map((d) => ({ id: d.id, ...d.data() }))
          .sort((a, b) => new Date(a.timestamp) - new Date(b.timestamp));
      }
    } catch (e) {
      console.error('[Firebase Error] getChatMessages (Web SDK)', e.message);
    }
  } else if (firebaseActive && firestoreDb) {
    try {
      const snap = await firestoreDb
        .collection('chats')
        .where('sessionId', '==', sid)
        .get();
      if (!snap.empty) {
        return snap.docs
          .map((d) => ({ id: d.id, ...d.data() }))
          .sort((a, b) => new Date(a.timestamp) - new Date(b.timestamp));
      }
    } catch (e) {
      console.error('[Firebase Error] getChatMessages (Admin SDK)', e.message);
    }
  }

  return memoryStore.chats
    .filter((m) => m.sessionId === sid)
    .sort((a, b) => new Date(a.timestamp) - new Date(b.timestamp));
}

export async function saveChatMessage(msg) {
  const saved = {
    sessionId: msg.sessionId || 'general',
    sender: msg.sender || 'Student',
    role: msg.role || 'student',
    text: msg.text || '',
    timestamp: msg.timestamp || new Date().toISOString(),
  };

  if (firebaseActive && webDb) {
    try {
      const docRef = await fAddDoc(fCollection(webDb, 'chats'), saved);
      saved.id = docRef.id;
    } catch (e) {
      console.error('[Firebase Error] saveChatMessage (Web SDK)', e.message);
    }
  } else if (firebaseActive && firestoreDb) {
    try {
      const docRef = await firestoreDb.collection('chats').add(saved);
      saved.id = docRef.id;
    } catch (e) {
      console.error('[Firebase Error] saveChatMessage (Admin SDK)', e.message);
    }
  }

  memoryStore.chats.push(saved);
  return saved;
}

// -------------------------------------------------------------
// MULTI-FILE PROJECT SUBMISSIONS
// -------------------------------------------------------------

export async function saveProjectSubmission({ sessionId, studentId, studentName, files = [] }) {
  const submissionId = `sub_${Date.now()}_${Math.random().toString(36).substr(2, 4)}`;
  const docData = {
    id: submissionId,
    session_id: sessionId || 'general',
    student_id: studentId || 'stu_current',
    student_name: studentName || 'Student',
    file_count: files.length,
    files: files.map((f) => ({
      path: f.path,
      content: f.content || '',
      language: f.language || 'plaintext',
    })),
    submitted_at: new Date().toISOString(),
  };

  if (firebaseActive && webDb) {
    try {
      await fSetDoc(fDoc(webDb, 'submissions', submissionId), docData);
    } catch (e) {
      console.error('[Firebase Error] saveProjectSubmission (Web SDK)', e.message);
    }
  } else if (firebaseActive && firestoreDb) {
    try {
      await firestoreDb.collection('submissions').doc(submissionId).set(docData);
    } catch (e) {
      console.error('[Firebase Error] saveProjectSubmission (Admin SDK)', e.message);
    }
  }

  memoryStore.submissions.unshift(docData);
  return docData;
}

export async function getProjectSubmissions(sessionId) {
  if (firebaseActive && webDb) {
    try {
      const q = sessionId
        ? fQuery(fCollection(webDb, 'submissions'), fWhere('session_id', '==', sessionId))
        : fCollection(webDb, 'submissions');
      const snap = await fGetDocs(q);
      if (!snap.empty) {
        return snap.docs.map((d) => ({ id: d.id, ...d.data() }));
      }
    } catch (e) {
      console.error('[Firebase Error] getProjectSubmissions (Web SDK)', e.message);
    }
  }
  return sessionId
    ? memoryStore.submissions.filter((s) => s.session_id === sessionId)
    : memoryStore.submissions;
}
