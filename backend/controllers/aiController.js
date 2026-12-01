export async function diagnoseError(req, res, next) {
  try {
    const { errorLog } = req.body;
    if (!errorLog || !errorLog.trim()) {
      return res.status(400).json({ error: 'Error log text is required' });
    }

    const log = errorLog.toLowerCase();
    let rootCause = 'General runtime or syntax error in route execution.';
    let recommendation = 'Review your function try/catch blocks and verify parameter types.';
    let documentationLink = 'https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Promise';
    let suggestedFixCode = `// Recommended Fix:
try {
  const docRef = await firestoreDb.collection('students').add(data);
  res.json({ success: true, id: docRef.id });
} catch (dbError) {
  console.error('[Firebase Error]', dbError.message);
  res.status(500).json({ error: dbError.message });
}`;

    if (log.includes('permission') || log.includes('insufficient') || log.includes('permission-denied')) {
      rootCause = 'Firebase Firestore Security Rules Error: Missing or insufficient read/write permissions.';
      recommendation = 'Update your firestore.rules to allow read/write operations for the collection, or verify auth context.';
      documentationLink = 'https://firebase.google.com/docs/firestore/security/get-started';
      suggestedFixCode = `// In database/schema/firestore.rules or Firebase Console:
rules_version = '2';
service cloud.firestore {
  match /databases/{database}/documents {
    match /{document=**} {
      allow read, write: if true; // Set according to auth requirements
    }
  }
}`;
    } else if (log.includes('index') || log.includes('requires an index')) {
      rootCause = 'Cloud Firestore Index Requirement: Composite query requires a pre-built Firestore index.';
      recommendation = 'Click the index generation URL in the error message or define the composite index in firestore.indexes.json.';
      documentationLink = 'https://firebase.google.com/docs/firestore/query-data/indexing';
      suggestedFixCode = `// Create composite index in Firebase Console:
// Collection: telemetry
// Fields indexed: session_id (Ascending), student_id (Ascending), status (Ascending)`;
    } else if (log.includes('serviceaccount') || log.includes('credential') || log.includes('auth/invalid-credential')) {
      rootCause = 'Firebase Admin Authentication Failure: Invalid or missing serviceAccountKey.json.';
      recommendation = 'Generate a new private key from Firebase Console -> Project Settings -> Service accounts, and place it at backend/serviceAccountKey.json.';
      documentationLink = 'https://firebase.google.com/docs/admin/setup';
      suggestedFixCode = `// In backend/.env:
FIREBASE_PROJECT_ID=your-project-id
FIREBASE_CLIENT_EMAIL=firebase-adminsdk-xxx@your-project.iam.gserviceaccount.com
FIREBASE_PRIVATE_KEY="-----BEGIN PRIVATE KEY-----\\n..."`;
    } else if (log.includes('unhandled promise') || log.includes('await')) {
      rootCause = 'Unhandled Promise Rejection: An asynchronous operation failed without catch handler.';
      recommendation = 'Wrap the await call inside try { ... } catch (err) { next(err); }';
      documentationLink = 'https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Statements/async_function';
      suggestedFixCode = `export async function safeRoute(req, res, next) {
  try {
    const data = await asyncOperation();
    res.json(data);
  } catch (err) {
    next(err); // Delegated to standard error middleware
  }
}`;
    }

    res.json({
      success: true,
      analysis: {
        timestamp: new Date().toISOString(),
        errorSample: errorLog.slice(0, 200),
        rootCause,
        recommendation,
        suggestedFixCode,
        documentationLink,
      },
    });
  } catch (err) {
    next(err);
  }
}
