import React from 'react';

export default function Navbar({
  activeTab,
  setActiveTab,
  role = 'professor',
  onRoleChange,
  isConnected = true,
  onOpenReport,
  currentStudent = null,
  onSwitchStudent,
}) {
  // Professor sees Live Class, Class List, and Create a Lab
  // Student strictly only sees Live Class
  const professorNavItems = [
    { id: 'live', label: 'Live Class', icon: 'ph-chalkboard-teacher' },
    { id: 'students', label: 'Class List', icon: 'ph-users' },
    { id: 'wizard', label: 'Create a Lab', icon: 'ph-plus-circle' },
  ];

  const studentNavItems = [
    { id: 'live', label: 'My Lab', icon: 'ph-laptop' },
  ];

  const currentNavItems = role === 'professor' ? professorNavItems : studentNavItems;

  return (
    <header className="sticky top-3 z-50 flex justify-center px-4 mb-6">
      <nav className="flex items-center justify-between gap-4 bg-[#181818]/90 backdrop-blur-md border border-[#272727] rounded-full py-2 px-5 max-w-5xl w-full shadow-2xl">
        <button
          onClick={() => setActiveTab('live')}
          className="flex items-center gap-2.5 text-white no-underline shrink-0 bg-transparent border-0 cursor-pointer"
        >
          <span className="w-8 h-8 rounded-lg bg-white text-black flex items-center justify-center font-bold text-lg">
            <i className="ph ph-broadcast"></i>
          </span>
          <span className="text-base font-bold tracking-tight text-white">LecturePulse</span>
        </button>

        {/* Clean, Plain-English Role-Aware Navigation Tabs */}
        <ul className="hidden md:flex items-center gap-1 list-none m-0 p-0">
          {currentNavItems.map((item) => {
            const isActive = activeTab === item.id;
            return (
              <li key={item.id}>
                <button
                  onClick={() => setActiveTab(item.id)}
                  className={`text-xs px-3.5 py-1.5 rounded-full transition flex items-center gap-1.5 cursor-pointer border-0 ${
                    isActive
                      ? 'bg-[#272727] text-white font-semibold'
                      : 'text-neutral-400 hover:text-white hover:bg-[#1F1F1F] bg-transparent'
                  }`}
                >
                  <i className={`ph ${item.icon}`}></i>
                  <span>{item.label}</span>
                </button>
              </li>
            );
          })}
        </ul>

        {/* Right Section: Role Switcher, Socket Status & Docs Button */}
        <div className="flex items-center gap-2.5 shrink-0">
          {/* RBAC Role Switcher */}
          <div className="flex items-center bg-[#1F1F1F] border border-[#272727] rounded-full p-0.5 text-xs">
            <button
              type="button"
              onClick={() => onRoleChange('professor')}
              className={`px-2.5 py-1 rounded-full text-[11px] font-medium transition cursor-pointer border-0 ${
                role === 'professor'
                  ? 'bg-white text-black font-semibold shadow-sm'
                  : 'text-neutral-400 hover:text-white bg-transparent'
              }`}
              title="Switch to Professor View (Full Access)"
            >
              Professor
            </button>
            <button
              type="button"
              onClick={() => (role === 'student' && onSwitchStudent ? onSwitchStudent() : onRoleChange('student'))}
              className={`px-2.5 py-1 rounded-full text-[11px] font-medium transition cursor-pointer border-0 ${
                role === 'student'
                  ? 'bg-blue-500 text-white font-semibold shadow-sm'
                  : 'text-neutral-400 hover:text-white bg-transparent'
              }`}
              title={role === 'student' ? 'Click to switch student account' : 'Switch to Student View (Restricted Access)'}
            >
              {role === 'student' && currentStudent ? currentStudent.name : 'Student'}
            </button>
          </div>

          {role === 'student' && onSwitchStudent && (
            <button
              type="button"
              onClick={onSwitchStudent}
              className="px-2.5 py-1 rounded-full bg-[#1F1F1F] border border-[#272727] hover:border-blue-500/50 text-[11px] text-neutral-300 hover:text-white cursor-pointer transition"
              title="Switch student account"
            >
              Switch
            </button>
          )}

          {/* Real-time Socket Indicator */}
          <span
            className="hidden sm:inline-flex items-center gap-1.5 bg-green-950/60 text-green-400 border border-green-700/40 text-[11px] px-2.5 py-1 rounded-full font-mono font-medium"
            title="Real-time WebSockets Connected"
          >
            <span
              className={`w-2 h-2 rounded-full ${
                isConnected ? 'bg-green-500 animate-pulse' : 'bg-red-500'
              }`}
            ></span>
            <span>{isConnected ? 'Live' : 'Offline'}</span>
          </span>
        </div>
      </nav>
    </header>
  );
}
