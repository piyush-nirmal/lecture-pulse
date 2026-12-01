import {
  getActiveSession,
  getStudentsWithTelemetry,
  updateStudentStatus,
  updateStudentErrorNote,
} from '../config/db.js';
import { broadcast } from '../config/socket.js';

export async function updateStatus(req, res, next) {
  try {
    let { studentId, status } = req.body;
    studentId = studentId || (req.user && req.user.id !== 'prof_admin' ? req.user.id : 'stu_current');

    // Standardize to plain English status values
    if (status === 'ready') status = 'done';
    if (status === 'coding') status = 'working';

    if (!['done', 'working', 'stuck'].includes(status)) {
      return res.status(400).json({ error: 'Status must be done, working, or stuck' });
    }

    const session = await getActiveSession();
    if (!session) {
      return res.status(400).json({ error: 'No active lab is currently running' });
    }

    const result = await updateStudentStatus(session.id, studentId, status);
    const students = await getStudentsWithTelemetry(session.id);

    let ready = 0;
    let coding = 0;
    let stuck = 0;

    students.forEach((s) => {
      if (s.status === 'ready' || s.status === 'done') ready++;
      else if (s.status === 'stuck') stuck++;
      else coding++;
    });

    const payload = {
      studentId,
      status,
      stats: {
        totalStudents: students.length,
        ready,
        coding,
        stuck,
        readyPercent: students.length ? Math.round((ready / students.length) * 100) : 0,
        codingPercent: students.length ? Math.round((coding / students.length) * 100) : 0,
        stuckPercent: students.length ? Math.round((stuck / students.length) * 100) : 0,
      },
      students,
    };

    broadcast('telemetry:update', payload);
    res.json({ success: true, telemetry: result, stats: payload.stats });
  } catch (err) {
    next(err);
  }
}

export async function updateNote(req, res, next) {
  try {
    let { studentId, note } = req.body;
    studentId = studentId || (req.user && req.user.id !== 'prof_admin' ? req.user.id : 'stu_current');

    if (!note || !note.trim()) {
      return res.status(400).json({ error: 'Please enter a question or problem description' });
    }

    const session = await getActiveSession();
    if (!session) {
      return res.status(400).json({ error: 'No active lab is currently running' });
    }

    const result = await updateStudentErrorNote(session.id, studentId, note.trim());
    const students = await getStudentsWithTelemetry(session.id);

    broadcast('student:note', {
      studentId,
      note: note.trim(),
      students,
    });

    res.json({ success: true, telemetry: result });
  } catch (err) {
    next(err);
  }
}
