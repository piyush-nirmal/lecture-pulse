import {
  getStudentsWithTelemetry,
  createStudent,
  updateStudent,
  deleteStudent,
  getActiveSession,
} from '../config/db.js';
import { broadcast } from '../config/socket.js';

export async function getStudents(req, res, next) {
  try {
    const { q = '', sessionId } = req.query;
    const session = sessionId ? { id: sessionId } : await getActiveSession();
    const students = await getStudentsWithTelemetry(session ? session.id : undefined, q);
    res.json(students);
  } catch (err) {
    next(err);
  }
}

export async function createStudentHandler(req, res, next) {
  try {
    const { name, email, avatar, status } = req.body;
    if (!name || !email) {
      return res.status(400).json({ error: 'Name and email are required fields' });
    }
    const session = await getActiveSession();
    const student = await createStudent({
      name,
      email,
      avatar,
      status: status || 'working',
      sessionId: session ? session.id : undefined,
    });
    const allStudents = await getStudentsWithTelemetry(session ? session.id : undefined);
    broadcast('students:changed', allStudents);
    res.status(201).json({ success: true, student });
  } catch (err) {
    next(err);
  }
}

export async function updateStudentHandler(req, res, next) {
  try {
    const { id } = req.params;
    const { name, email, avatar, status } = req.body;
    const session = await getActiveSession();
    const student = await updateStudent(id, {
      name,
      email,
      avatar,
      status,
      sessionId: session ? session.id : undefined,
    });
    const allStudents = await getStudentsWithTelemetry(session ? session.id : undefined);
    broadcast('students:changed', allStudents);
    res.json({ success: true, student });
  } catch (err) {
    next(err);
  }
}

export async function deleteStudentHandler(req, res, next) {
  try {
    const { id } = req.params;
    const session = await getActiveSession();
    await deleteStudent(id, session ? session.id : undefined);
    const allStudents = await getStudentsWithTelemetry(session ? session.id : undefined);
    broadcast('students:changed', allStudents);
    res.json({ success: true, message: 'Student removed from class list' });
  } catch (err) {
    next(err);
  }
}
