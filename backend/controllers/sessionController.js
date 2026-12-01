import {
  getActiveSession,
  getCheckpoints,
  createCheckpoint,
  updateCheckpoint,
  deleteCheckpoint,
  advanceCheckpoint,
  getStudentsWithTelemetry,
  createLabSession,
  getStreamPosts,
  addStreamPost,
  getChatMessages,
  getDbStatus,
} from '../config/db.js';
import { broadcast } from '../config/socket.js';

export async function getHealth(req, res, next) {
  try {
    res.json({
      status: 'ok',
      timestamp: new Date().toISOString(),
      database: getDbStatus(),
      realTime: 'Socket.IO Active',
    });
  } catch (err) {
    next(err);
  }
}

export async function getActiveSessionData(req, res, next) {
  try {
    const session = await getActiveSession();

    if (!session) {
      const students = await getStudentsWithTelemetry();
      return res.json({
        session: null,
        checkpoints: [],
        currentStep: null,
        stats: {
          totalStudents: students.length,
          ready: 0,
          coding: 0,
          stuck: 0,
          readyPercent: 0,
          codingPercent: 0,
          stuckPercent: 0,
        },
      });
    }

    const checkpoints = await getCheckpoints(session.id);
    const students = await getStudentsWithTelemetry(session.id);

    let readyCount = 0;
    let codingCount = 0;
    let stuckCount = 0;

    students.forEach((s) => {
      if (s.status === 'ready' || s.status === 'done') readyCount++;
      else if (s.status === 'stuck') stuckCount++;
      else codingCount++;
    });

    const currentStep =
      checkpoints.find((c) => c.step_number === session.current_step) || checkpoints[0] || null;

    res.json({
      session,
      checkpoints,
      currentStep,
      stats: {
        totalStudents: students.length,
        ready: readyCount,
        coding: codingCount,
        stuck: stuckCount,
        readyPercent: students.length ? Math.round((readyCount / students.length) * 100) : 0,
        codingPercent: students.length ? Math.round((codingCount / students.length) * 100) : 0,
        stuckPercent: students.length ? Math.round((stuckCount / students.length) * 100) : 0,
      },
    });
  } catch (err) {
    next(err);
  }
}

export async function getCheckpointsList(req, res, next) {
  try {
    const session = await getActiveSession();
    if (!session) {
      return res.json([]);
    }
    const checkpoints = await getCheckpoints(session.id);
    res.json(checkpoints);
  } catch (err) {
    next(err);
  }
}

export async function createCheckpointHandler(req, res, next) {
  try {
    const { title, description, targetMinutes = 10 } = req.body;
    if (!title) {
      return res.status(400).json({ error: 'Title is required for a step' });
    }
    const session = await getActiveSession();
    if (!session) {
      return res.status(400).json({ error: 'No active lab exists to add steps to' });
    }
    const existing = await getCheckpoints(session.id);
    const stepNumber = existing.length + 1;
    const totalSteps = stepNumber;

    const cp = await createCheckpoint({
      sessionId: session.id,
      stepNumber,
      totalSteps,
      title,
      description,
      targetMinutes,
    });

    broadcast('checkpoints:updated', await getCheckpoints(session.id));
    res.status(201).json({ success: true, checkpoint: cp });
  } catch (err) {
    next(err);
  }
}

export async function updateCheckpointHandler(req, res, next) {
  try {
    const { id } = req.params;
    const { title, description, targetMinutes } = req.body;
    const cp = await updateCheckpoint(id, { title, description, targetMinutes });
    const session = await getActiveSession();
    if (session) {
      broadcast('checkpoints:updated', await getCheckpoints(session.id));
    }
    res.json({ success: true, checkpoint: cp });
  } catch (err) {
    next(err);
  }
}

export async function deleteCheckpointHandler(req, res, next) {
  try {
    const { id } = req.params;
    await deleteCheckpoint(id);
    const session = await getActiveSession();
    if (session) {
      broadcast('checkpoints:updated', await getCheckpoints(session.id));
    }
    res.json({ success: true, message: 'Step removed' });
  } catch (err) {
    next(err);
  }
}

export async function advanceCheckpointHandler(req, res, next) {
  try {
    const { stepNumber } = req.body;
    const session = await getActiveSession();
    if (!session) {
      return res.status(400).json({ error: 'No active lab found' });
    }
    await advanceCheckpoint(session.id, parseInt(stepNumber, 10));

    const checkpoints = await getCheckpoints(session.id);
    const newStep = checkpoints.find((c) => c.step_number === parseInt(stepNumber, 10)) || null;

    broadcast('checkpoint:advanced', {
      stepNumber: parseInt(stepNumber, 10),
      currentStep: newStep,
    });

    res.json({ success: true, currentStep: newStep });
  } catch (err) {
    next(err);
  }
}

export async function createWizardSessionHandler(req, res, next) {
  try {
    const { title, code, course, checkpoints } = req.body;
    if (!title || !code) {
      return res.status(400).json({ error: 'Lab title and class code are required' });
    }

    const session = await createLabSession({
      title,
      code,
      course,
      checkpoints: checkpoints || [],
    });

    broadcast('session:launched', session);
    res.status(201).json({ success: true, session });
  } catch (err) {
    next(err);
  }
}

export async function getStreamPostsHandler(req, res, next) {
  try {
    const session = await getActiveSession();
    if (!session) return res.json([]);
    const posts = await getStreamPosts(session.id);
    res.json(posts);
  } catch (err) {
    next(err);
  }
}

export async function addStreamPostHandler(req, res, next) {
  try {
    const { author, authorRole, title, content, tag, meetLink } = req.body;
    if (!title || !content) {
      return res.status(400).json({ error: 'Title and content are required' });
    }
    const session = await getActiveSession();
    if (!session) {
      return res.status(400).json({ error: 'Cannot post announcement without an active class' });
    }
    const post = await addStreamPost(session.id, {
      author: author || 'Professor',
      authorRole: authorRole || 'Professor',
      title,
      content,
      tag: tag || 'Announcement',
      meetLink: meetLink || null,
    });

    broadcast('stream:new_post', post);
    res.status(201).json({ success: true, post });
  } catch (err) {
    next(err);
  }
}

export async function getChatHistoryHandler(req, res, next) {
  try {
    const sessionId = req.query.sessionId || 'general';
    const messages = await getChatMessages(sessionId);
    res.json(messages);
  } catch (err) {
    next(err);
  }
}

export async function joinSessionByCodeHandler(req, res, next) {
  try {
    const { code = '' } = req.body;
    const cleanCode = String(code).trim();

    if (!cleanCode) {
      return res.status(400).json({ error: 'Please enter the class code.' });
    }

    const session = await getActiveSession();
    if (!session) {
      return res.status(404).json({ error: 'No active lab is currently running.' });
    }

    if (String(session.session_code || '').trim().toLowerCase() !== cleanCode.toLowerCase()) {
      return res.status(403).json({ error: 'Invalid class code. Check the code with your professor.' });
    }

    const checkpoints = await getCheckpoints(session.id);
    const students = await getStudentsWithTelemetry(session.id);

    let readyCount = 0;
    let codingCount = 0;
    let stuckCount = 0;

    students.forEach((s) => {
      if (s.status === 'ready' || s.status === 'done') readyCount++;
      else if (s.status === 'stuck') stuckCount++;
      else codingCount++;
    });

    const currentStep =
      checkpoints.find((c) => c.step_number === session.current_step) || checkpoints[0] || null;

    res.json({
      success: true,
      session,
      checkpoints,
      currentStep,
      stats: {
        totalStudents: students.length,
        ready: readyCount,
        coding: codingCount,
        stuck: stuckCount,
        readyPercent: students.length ? Math.round((readyCount / students.length) * 100) : 0,
        codingPercent: students.length ? Math.round((codingCount / students.length) * 100) : 0,
        stuckPercent: students.length ? Math.round((stuckCount / students.length) * 100) : 0,
      },
    });
  } catch (err) {
    next(err);
  }
}
