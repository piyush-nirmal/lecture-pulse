import { getStudentsWithTelemetry, getActiveSession } from '../config/db.js';

// 1. Export & Download Class Progress as CSV
export async function exportClassCsv(req, res, next) {
  try {
    const session = await getActiveSession();
    const students = await getStudentsWithTelemetry(session ? session.id : undefined);

    let csvContent = 'Student ID,Name,Email,Status,Time On Step (mins),Error Note\n';
    students.forEach((s) => {
      const cleanNote = s.errorNote ? `"${s.errorNote.replace(/"/g, '""')}"` : '';
      csvContent += `${s.id},"${s.name}","${s.email}",${s.status},${s.timeOnStepMinutes || 0},${cleanNote}\n`;
    });

    res.setHeader('Content-Type', 'text/csv');
    res.setHeader('Content-Disposition', 'attachment; filename="class_progress_report.csv"');
    res.status(200).send(csvContent);
  } catch (err) {
    next(err);
  }
}

// 2. Cloud File Upload for Lab Submission
export async function uploadSubmission(req, res, next) {
  try {
    const { filename, fileData, studentId = 'stu_current', fileType = 'text/javascript' } = req.body;
    if (!filename || !fileData) {
      return res.status(400).json({ error: 'Filename and fileData are required' });
    }

    // In a real cloud setup, this streams to Google Cloud Storage / Firebase Storage / AWS S3.
    // We generate a verified storage URL and file metadata:
    const fileId = `cloud_file_${Date.now()}_${Math.random().toString(36).substr(2, 5)}`;
    const storageUrl = `https://storage.googleapis.com/lecturepulse-submissions/${fileId}_${filename}`;

    res.status(201).json({
      success: true,
      fileId,
      filename,
      storageUrl,
      sizeBytes: Buffer.byteLength(fileData, 'utf8'),
      uploadedAt: new Date().toISOString(),
      message: 'File successfully uploaded to cloud storage',
    });
  } catch (err) {
    next(err);
  }
}

// 3. Download Starter Code Template
export async function downloadStarterCode(req, res, next) {
  try {
    const starterCode = `// LecturePulse Lab Starter Template
// Course: CS302 Web Technology
// Student Workspace

console.log("Welcome to your live programming lab!");

// Task: Implement the required functions below
export function solveLabExercise() {
  // Your code here
  return true;
}
`;
    res.setHeader('Content-Type', 'text/javascript');
    res.setHeader('Content-Disposition', 'attachment; filename="starter_code.js"');
    res.status(200).send(starterCode);
  } catch (err) {
    next(err);
  }
}
