import React, { useState, useEffect, useCallback } from 'react';
import Navbar from './components/Navbar';
import StudentModal from './components/StudentModal';
import StudentLoginModal from './components/StudentLoginModal';
import LiveSession from './pages/LiveSession';
import ClassroomFeed from './pages/ClassroomFeed';
import LabWizard from './pages/LabWizard';
import ProjectReport from './pages/ProjectReport';
import { socket } from './services/socket';
import {
  fetchActiveSession,
  joinSessionByCode,
  fetchStudents,
  createStudent,
  updateStudent,
  deleteStudent,
  sendTelemetryStatus,
  sendTelemetryNote,
  advanceCheckpoint,
  createWizardSession,
  loginStudent,
  setCurrentAuth,
} from './services/api';

export default function App() {
  // Role-Based Access Control State: 'professor' or 'student'
  const [role, setRole] = useState('professor');
  const [activeTab, setActiveTab] = useState('live');
  const [isConnected, setIsConnected] = useState(socket.connected);
  const [currentStudent, setCurrentStudent] = useState(() => {
    try {
      const saved = localStorage.getItem('lecturepulse_student');
      return saved ? JSON.parse(saved) : null;
    } catch {
      return null;
    }
  });
  const [isStudentLoginOpen, setIsStudentLoginOpen] = useState(false);
  const [joinedSessionCode, setJoinedSessionCode] = useState(() => {
    try {
      return sessionStorage.getItem('lecturepulse_joined_code') || '';
    } catch {
      return '';
    }
  });

  // Real Database State (Zero Dummy Data)
  const [session, setSession] = useState(null);
  const [checkpoints, setCheckpoints] = useState([]);
  const [currentStep, setCurrentStep] = useState(null);
  const [stats, setStats] = useState({
    totalStudents: 0,
    ready: 0,
    coding: 0,
    stuck: 0,
    readyPercent: 0,
    codingPercent: 0,
    stuckPercent: 0,
  });
  const [students, setStudents] = useState([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [studentStatus, setStudentStatus] = useState('working');

  // Modal States
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingStudent, setEditingStudent] = useState(null);
  const [isReportOpen, setIsReportOpen] = useState(false);

  // Toast Notification State
  const [toast, setToast] = useState(null);

  const showToast = useCallback((msg, type = 'info') => {
    setToast({ msg, type });
    setTimeout(() => setToast(null), 3500);
  }, []);

  // Update Auth Context when Role changes
  const handleRoleChange = (newRole) => {
    if (newRole === 'student' && !currentStudent) {
      setIsStudentLoginOpen(true);
      return;
    }

    setRole(newRole);
    const activeStudentId = currentStudent?.id || 'stu_current';
    setCurrentAuth(newRole, newRole === 'student' ? activeStudentId : 'prof_admin');
    showToast(
      newRole === 'professor'
        ? 'Switched view to Professor'
        : `Signed in as ${currentStudent?.name || 'Student'}`,
      'info'
    );

    // Strict RBAC: If student was on a restricted tab, bounce back to 'live'
    if (newRole === 'student' && (activeTab === 'students' || activeTab === 'wizard')) {
      setActiveTab('live');
    }
  };

  // Individual Student Login
  const handleStudentLogin = async (name, email) => {
    const res = await loginStudent(name, email);
    const stu = res.student;
    setCurrentStudent(stu);
    localStorage.setItem('lecturepulse_student', JSON.stringify(stu));
    setRole('student');
    setCurrentAuth('student', stu.id);
    setStudentStatus(stu.status || 'working');
    setJoinedSessionCode('');
    sessionStorage.removeItem('lecturepulse_joined_code');
    setIsStudentLoginOpen(false);
    if (activeTab === 'students' || activeTab === 'wizard') {
      setActiveTab('live');
    }
    showToast(`Signed in as ${stu.name}`, 'success');
  };

  // Student manually joins a lab using the professor's Class Code
  const handleJoinLabByCode = async (code) => {
    const res = await joinSessionByCode(code);
    if (res.session) {
      setSession(res.session);
      setCheckpoints(res.checkpoints || []);
      setCurrentStep(res.currentStep || null);
      if (res.stats) setStats(res.stats);
      const clean = String(res.session.session_code || code).trim();
      setJoinedSessionCode(clean);
      sessionStorage.setItem('lecturepulse_joined_code', clean);
      showToast(`Joined ${res.session.title}`, 'success');
    }
  };

  const handleLeaveLab = () => {
    setJoinedSessionCode('');
    sessionStorage.removeItem('lecturepulse_joined_code');
    showToast('Left the lab session', 'info');
  };

  // Fetch live session
  const loadSession = useCallback(async () => {
    try {
      const data = await fetchActiveSession();
      if (data && data.session) {
        setSession(data.session);
        setCheckpoints(data.checkpoints || []);
        setCurrentStep(data.currentStep || null);
        if (data.stats) setStats(data.stats);
      } else {
        setSession(null);
        setCheckpoints([]);
        setCurrentStep(null);
        if (data && data.stats) setStats(data.stats);
      }
    } catch (err) {
      console.error('Failed to load session:', err);
    }
  }, []);

  // Fetch students (Only allowed for professor role)
  const loadStudents = useCallback(async (q = '') => {
    if (role === 'student') {
      setStudents([]);
      return;
    }
    try {
      const list = await fetchStudents(q);
      if (Array.isArray(list)) {
        setStudents(list);
      }
    } catch (err) {
      console.warn('Could not load students:', err.message);
    }
  }, [role]);

  useEffect(() => {
    loadSession();
    loadStudents();
  }, [loadSession, loadStudents]);

  // Debounced search query
  useEffect(() => {
    if (role === 'professor') {
      const handler = setTimeout(() => {
        loadStudents(searchQuery);
      }, 200);
      return () => clearTimeout(handler);
    }
  }, [searchQuery, loadStudents, role]);

  // Socket.IO event bindings
  useEffect(() => {
    function onConnect() {
      setIsConnected(true);
    }

    function onDisconnect() {
      setIsConnected(false);
    }

    function onTelemetryUpdate(data) {
      if (data.stats) setStats(data.stats);
      if (data.students && role === 'professor') setStudents(data.students);
      showToast(`Class progress updated: ${data.status}`, 'info');
    }

    function onStudentNote(data) {
      if (data.students && role === 'professor') setStudents(data.students);
      if (role === 'professor') {
        showToast(`Student question: ${data.note.slice(0, 35)}...`, 'warning');
      }
    }

    function onCheckpointAdvanced(data) {
      if (data.currentStep) setCurrentStep(data.currentStep);
      showToast(`Moved to Step ${data.stepNumber}`, 'success');
    }

    function onStudentsChanged(allStudents) {
      if (Array.isArray(allStudents) && role === 'professor') {
        setStudents(allStudents);
      }
    }

    function onSessionLaunched(newSession) {
      showToast(`New lab started: ${newSession.title}`, 'success');
      if (role === 'student') {
        setJoinedSessionCode('');
        sessionStorage.removeItem('lecturepulse_joined_code');
      }
      loadSession();
      loadStudents();
      setActiveTab('live');
    }

    socket.on('connect', onConnect);
    socket.on('disconnect', onDisconnect);
    socket.on('telemetry:update', onTelemetryUpdate);
    socket.on('student:note', onStudentNote);
    socket.on('checkpoint:advanced', onCheckpointAdvanced);
    socket.on('students:changed', onStudentsChanged);
    socket.on('session:launched', onSessionLaunched);

    return () => {
      socket.off('connect', onConnect);
      socket.off('disconnect', onDisconnect);
      socket.off('telemetry:update', onTelemetryUpdate);
      socket.off('student:note', onStudentNote);
      socket.off('checkpoint:advanced', onCheckpointAdvanced);
      socket.off('students:changed', onStudentsChanged);
      socket.off('session:launched', onSessionLaunched);
    };
  }, [loadSession, loadStudents, showToast, role]);

  // Student pings status
  const handleUpdateStatus = async (status) => {
    setStudentStatus(status);
    try {
      await sendTelemetryStatus(currentStudent?.id || 'stu_current', status);
    } catch (err) {
      console.error('Failed to update status:', err);
    }
  };

  // Student submits question / error note
  const handleSendNote = async (note) => {
    try {
      await sendTelemetryNote(currentStudent?.id || 'stu_current', note);
      showToast('Question sent to professor', 'success');
    } catch (err) {
      console.error('Failed to send question:', err);
    }
  };

  // Professor advances step
  const handleAdvanceStep = async (stepNum) => {
    try {
      await advanceCheckpoint(stepNum);
    } catch (err) {
      showToast(err.message || 'Cannot advance step', 'error');
    }
  };

  // Professor retreats step
  const handlePrevStep = async () => {
    const cur = currentStep ? currentStep.step_number : 1;
    if (cur > 1) {
      try {
        await advanceCheckpoint(cur - 1);
      } catch (err) {
        showToast(err.message || 'Cannot go back', 'error');
      }
    }
  };

  // Student CRUD: Open Modal for Add
  const handleAddStudent = () => {
    setEditingStudent(null);
    setIsModalOpen(true);
  };

  // Student CRUD: Open Modal for Edit
  const handleEditStudent = (student) => {
    setEditingStudent(student);
    setIsModalOpen(true);
  };

  // Student CRUD: Save (Insert or Update)
  const handleSaveStudent = async (studentData) => {
    try {
      if (studentData.id) {
        await updateStudent(studentData.id, studentData);
        showToast(`Updated student: ${studentData.name}`, 'success');
      } else {
        await createStudent(studentData);
        showToast(`Added ${studentData.name} to class list`, 'success');
      }
      setIsModalOpen(false);
      loadStudents(searchQuery);
    } catch (err) {
      showToast(err.message || 'Error saving student', 'error');
    }
  };

  // Student CRUD: Delete
  const handleDeleteStudent = async (id) => {
    try {
      await deleteStudent(id);
      showToast('Student removed from class list', 'info');
      loadStudents(searchQuery);
    } catch (err) {
      showToast(err.message || 'Error deleting student', 'error');
    }
  };

  // Create a Lab: Start Lab
  const handleLaunchSession = async (wizardData) => {
    try {
      const res = await createWizardSession(wizardData);
      if (res.session) {
        showToast('New Lab Session Started!', 'success');
        await loadSession();
        setActiveTab('live');
      }
    } catch (err) {
      showToast(err.message || 'Error starting lab', 'error');
    }
  };

  const visibleSession =
    role === 'professor' ||
    (session &&
      joinedSessionCode &&
      String(session.session_code || '').trim().toLowerCase() === String(joinedSessionCode).trim().toLowerCase())
      ? session
      : null;

  return (
    <div className="min-h-screen bg-black text-[#EDEDED] font-sans pb-16">
      {/* Skip Link */}
      <a href="#main-content" className="skip-link">
        Skip to main content
      </a>

      {/* Plain English Menu Navigation Bar with RBAC */}
      <Navbar
        activeTab={activeTab}
        setActiveTab={setActiveTab}
        role={role}
        onRoleChange={handleRoleChange}
        isConnected={isConnected}
        onOpenReport={() => setIsReportOpen(true)}
        currentStudent={currentStudent}
        onSwitchStudent={() => setIsStudentLoginOpen(true)}
      />

      {/* Toast Notification */}
      {toast && (
        <div className="fixed bottom-6 right-6 z-50 flex items-center gap-2 bg-[#181818] border border-[#272727] text-white px-4 py-2.5 rounded-xl shadow-2xl text-xs font-mono animate-bounce">
          <span
            className={`w-2 h-2 rounded-full ${
              toast.type === 'error'
                ? 'bg-red-500'
                : toast.type === 'warning'
                ? 'bg-amber-500'
                : 'bg-green-500'
            }`}
          ></span>
          <span>{toast.msg}</span>
        </div>
      )}

      {/* Main Container Views */}
      <main id="main-content" className={activeTab === 'live' ? 'max-w-[1600px] mx-auto px-3' : 'max-w-6xl mx-auto px-4'}>
        {activeTab === 'live' && (
          <LiveSession
            session={visibleSession}
            checkpoints={checkpoints}
            currentStep={currentStep}
            stats={stats}
            students={students}
            studentStatus={studentStatus}
            role={role}
            currentStudent={currentStudent}
            onUpdateStatus={handleUpdateStatus}
            onSendNote={handleSendNote}
            onAdvanceStep={handleAdvanceStep}
            onPrevStep={handlePrevStep}
            onOpenWizard={() => setActiveTab('wizard')}
            onJoinLab={handleJoinLabByCode}
            onLeaveLab={handleLeaveLab}
          />
        )}

        {activeTab === 'students' && (
          <ClassroomFeed
            students={students}
            searchQuery={searchQuery}
            role={role}
            onSearchChange={setSearchQuery}
            onAddStudent={handleAddStudent}
            onEditStudent={handleEditStudent}
            onDeleteStudent={handleDeleteStudent}
            onReturnToLive={() => setActiveTab('live')}
          />
        )}

        {activeTab === 'wizard' && (
          <LabWizard
            role={role}
            onLaunchSuccess={handleLaunchSession}
            onReturnToLive={() => setActiveTab('live')}
          />
        )}
      </main>

      {/* Student CRUD Modal */}
      <StudentModal
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        student={editingStudent}
        onSave={handleSaveStudent}
      />

      {/* Individual Student Login Modal */}
      <StudentLoginModal
        isOpen={isStudentLoginOpen}
        onClose={() => setIsStudentLoginOpen(false)}
        onLogin={handleStudentLogin}
        currentStudent={currentStudent}
      />

      {/* Subtle Footer with System Architecture & Documentation */}
      <footer className="mt-16 border-t border-[#1F1F1F] pt-6 pb-4 text-center text-xs text-neutral-500 font-mono">
        <div className="flex flex-wrap items-center justify-center gap-4">
          <span>LecturePulse v1.0</span>
          <span>•</span>
          <span>3-Tier Architecture (React 18 + Node.js + Firebase)</span>
          <span>•</span>
          <button
            type="button"
            onClick={() => setIsReportOpen(true)}
            className="text-neutral-400 hover:text-white underline cursor-pointer bg-transparent border-0 font-mono text-xs"
          >
            System Architecture & Report
          </button>
        </div>
      </footer>

      {/* Project Report & Docs Modal */}
      {isReportOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 backdrop-blur-sm overflow-y-auto">
          <div className="bg-[#181818] border border-[#272727] rounded-2xl max-w-4xl w-full p-6 shadow-2xl my-8 max-h-[90vh] overflow-y-auto relative">
            <div className="flex justify-between items-center mb-4 border-b border-[#272727] pb-3 sticky top-0 bg-[#181818] z-10">
              <h3 className="text-base font-bold text-white flex items-center gap-2">
                <i className="ph ph-file-text text-blue-400"></i>
                <span>Project Documentation, Architecture & AI Debugger</span>
              </h3>
              <button
                onClick={() => setIsReportOpen(false)}
                className="text-neutral-400 hover:text-white text-lg cursor-pointer bg-transparent border-0"
              >
                ✕
              </button>
            </div>
            <ProjectReport />
          </div>
        </div>
      )}
    </div>
  );
}
