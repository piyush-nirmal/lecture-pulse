import { initializeApp } from 'firebase/app';
import { getFirestore, collection, addDoc, getDocs } from 'firebase/firestore';

const firebaseConfig = {
  apiKey: "AIzaSyB6S_nU0uIsH-zajMIfQolI0j6_Ye23vOQ",
  authDomain: "lecturepulse-babf6.firebaseapp.com",
  projectId: "lecturepulse-babf6",
  storageBucket: "lecturepulse-babf6.firebasestorage.app",
  messagingSenderId: "791823745740",
  appId: "1:791823745740:web:344707d23619cb7b593869",
  measurementId: "G-6LCRCGKVNW"
};

const app = initializeApp(firebaseConfig);
const db = getFirestore(app);

async function testWrite() {
  console.log('[Test] Attempting to write a sample document to Firestore...');
  try {
    const docRef = await addDoc(collection(db, 'students'), {
      name: "Demo Student",
      email: "demo@lecturepulse.edu",
      status: "working",
      createdAt: new Date().toISOString()
    });
    console.log('[Test Success] Document written with ID:', docRef.id);
    const snap = await getDocs(collection(db, 'students'));
    console.log('[Test Success] Total students in Firestore:', snap.size);
  } catch (err) {
    console.error('[Test Notice]', err.message);
    if (err.message.includes('permission') || err.message.includes('Missing or insufficient')) {
      console.log('-> To fix this: In Firebase Console, go to the "Rules" tab and change "allow read, write: if false;" to "if true;", then click Publish.');
    }
  }
}

testWrite();
