import React, { useState, useEffect, useRef, useCallback } from 'react';
import Editor from '@monaco-editor/react';
import { socket } from '../services/socket';
import { downloadStarterCodeTemplate, uploadSubmissionFile, fetchChatMessages, uploadProjectFiles, fetchMySubmission } from '../services/api';
import { getDiceBearAvatar, getJitsiRoomUrl } from '../config/apiConfig';

// Detect Monaco language from file extension
function detectLanguageFromPath(filePath = '') {
  const ext = filePath.split('.').pop().toLowerCase();
  const map = {
    js: 'javascript', jsx: 'javascript',
    ts: 'typescript', tsx: 'typescript',
    py: 'python', rb: 'ruby', php: 'php', sh: 'bash',
    go: 'go', rs: 'rust', c: 'c', cpp: 'cpp', cc: 'cpp',
    java: 'java', cs: 'csharp', swift: 'swift', r: 'r',
    html: 'html', htm: 'html', css: 'css', json: 'json', md: 'markdown',
  };
  return map[ext] || 'javascript';
}

// ─── CODE EXECUTION CONFIG (via backend proxy → Wandbox) ─────────────────────
// All execution goes through our own backend at /api/code/run
// This avoids CORS issues and keeps API logic server-side.

// Map Monaco language IDs → Wandbox compiler (backend knows these)
const SUPPORTED_LANGUAGES = [
  'javascript', 'typescript', 'python', 'ruby', 'php',
  'bash', 'go', 'rust', 'c', 'cpp', 'java', 'csharp', 'swift', 'r',
];

// Language starter templates
const STARTERS = {
  javascript: `// LecturePulse Web IDE — JavaScript\n\nfunction greet(name) {\n  return \`Hello, \${name}! Welcome to the live lab.\`;\n}\n\nconsole.log(greet("Student"));\nconsole.log("Lab environment ready ✓");\n`,
  typescript: `// LecturePulse Web IDE — TypeScript\n\nconst greet = (name: string): string => \`Hello, \${name}!\`;\n\nconsole.log(greet("Student"));\nconsole.log("TypeScript ready ✓");\n`,
  python:     `# LecturePulse Web IDE — Python\n\ndef greet(name: str) -> str:\n    return f"Hello, {name}! Welcome to the live lab."\n\nprint(greet("Student"))\nprint("Lab environment ready ✓")\n`,
  java:       `// LecturePulse Web IDE — Java\n\npublic class Main {\n    public static void main(String[] args) {\n        System.out.println("Hello, Student!");\n        System.out.println("Lab environment ready ✓");\n    }\n}\n`,
  c:          `// LecturePulse Web IDE — C\n#include <stdio.h>\n\nint main() {\n    printf("Hello, Student!\\n");\n    printf("Lab environment ready ✓\\n");\n    return 0;\n}\n`,
  cpp:        `// LecturePulse Web IDE — C++\n#include <iostream>\nusing namespace std;\n\nint main() {\n    cout << "Hello, Student!" << endl;\n    cout << "Lab environment ready ✓" << endl;\n    return 0;\n}\n`,
  go:         `// LecturePulse Web IDE — Go\npackage main\n\nimport "fmt"\n\nfunc main() {\n    fmt.Println("Hello, Student!")\n    fmt.Println("Lab environment ready ✓")\n}\n`,
  rust:       `// LecturePulse Web IDE — Rust\n\nfn main() {\n    println!("Hello, Student!");\n    println!("Lab environment ready ✓");\n}\n`,
  bash:       `#!/bin/bash\n# LecturePulse Web IDE — Bash\n\necho "Hello, Student!"\necho "Lab environment ready ✓"\n`,
  php:        `<?php\n// LecturePulse Web IDE — PHP\n\necho "Hello, Student!\\n";\necho "Lab environment ready ✓\\n";\n`,
  ruby:       `# LecturePulse Web IDE — Ruby\n\ndef greet(name)\n  "Hello, #{name}!"\nend\n\nputs greet("Student")\nputs "Lab environment ready ✓"\n`,
  csharp:     `// LecturePulse Web IDE — C#\nusing System;\n\nclass Program {\n    static void Main() {\n        Console.WriteLine("Hello, Student!");\n        Console.WriteLine("Lab environment ready ✓");\n    }\n}\n`,
  swift:      `// LecturePulse Web IDE — Swift\n\nfunc greet(_ name: String) -> String { return "Hello, \\(name)!" }\n\nprint(greet("Student"))\nprint("Lab environment ready ✓")\n`,
  r:          `# LecturePulse Web IDE — R\n\ngreet <- function(name) paste0("Hello, ", name, "!")\ncat(greet("Student"), "\\n")\ncat("Lab environment ready ✓\\n")\n`,
  html:       `<!-- LecturePulse Web IDE — HTML -->\n<!DOCTYPE html>\n<html>\n<head><title>Lab</title></head>\n<body>\n  <h1>Hello, Student!</h1>\n  <p>Lab environment ready ✓</p>\n</body>\n</html>\n`,
  css:        `/* LecturePulse Web IDE — CSS */\n\nbody {\n  background: #0d0d0d;\n  color: #ededed;\n  font-family: monospace;\n  display: flex;\n  align-items: center;\n  justify-content: center;\n  height: 100vh;\n}\n`,
};

const DEFAULT_CODE = STARTERS.javascript;

// ─── FILE EXPLORER SIDEBAR ────────────────────────────────────────────────────
function FileExplorer({ files, folders, activeFilePath, onSelectFile, onCreateFile, onCreateFolder, onDeleteFile, onImportFiles }) {
  const [creating, setCreating] = useState(null); // 'file' | 'folder' | null
  const [newName, setNewName] = useState('');
  const [collapsed, setCollapsed] = useState({});
  const importRef = useRef(null);

  const handleCreateSubmit = (e) => {
    e.preventDefault();
    const clean = newName.trim().replace(/^\/+|\/+$/g, '');
    if (!clean) return;
    if (creating === 'file') {
      onCreateFile(clean);
    } else if (creating === 'folder') {
      onCreateFolder(clean);
    }
    setNewName('');
    setCreating(null);
  };

  // Group files by top-level folder or root
  const allFolders = Array.from(new Set([
    ...folders,
    ...files
      .filter(f => f.path.includes('/'))
      .map(f => f.path.split('/').slice(0, -1).join('/')),
  ])).sort();

  const rootFiles = files.filter(f => !f.path.includes('/'));

  return (
    <div className="w-40 shrink-0 border-r border-[#272727] bg-[#0B0B0B] flex flex-col overflow-hidden select-none">
      {/* Header */}
      <div className="flex items-center justify-between px-2.5 py-1.5 border-b border-[#272727] bg-[#111]">
        <span className="text-[10px] font-mono text-neutral-400 uppercase tracking-wider">Explorer</span>
        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={() => { setCreating('file'); setNewName(''); }}
            className="text-neutral-400 hover:text-white bg-transparent border-0 cursor-pointer p-0.5 text-xs"
            title="New File (e.g. src/app.js)"
          >
            <i className="ph ph-file-plus" />
          </button>
          <button
            type="button"
            onClick={() => { setCreating('folder'); setNewName(''); }}
            className="text-neutral-400 hover:text-white bg-transparent border-0 cursor-pointer p-0.5 text-xs"
            title="New Folder"
          >
            <i className="ph ph-folder-plus" />
          </button>
          <button
            type="button"
            onClick={() => importRef.current?.click()}
            className="text-neutral-400 hover:text-white bg-transparent border-0 cursor-pointer p-0.5 text-xs"
            title="Import Local Files"
          >
            <i className="ph ph-upload-simple" />
          </button>
          <input
            ref={importRef}
            type="file"
            multiple
            className="hidden"
            onChange={(e) => {
              if (e.target.files?.length) onImportFiles(e.target.files);
              e.target.value = '';
            }}
          />
        </div>
      </div>

      {/* Inline New File / Folder Input */}
      {creating && (
        <form onSubmit={handleCreateSubmit} className="p-1.5 border-b border-[#272727] bg-[#141414]">
          <input
            autoFocus
            value={newName}
            onChange={(e) => setNewName(e.target.value)}
            onBlur={() => setCreating(null)}
            placeholder={creating === 'file' ? 'src/utils.js' : 'components'}
            className="w-full bg-[#0A0A0A] border border-blue-500/60 rounded px-2 py-1 text-[11px] font-mono text-white placeholder-neutral-600 focus:outline-none"
          />
        </form>
      )}

      {/* File Tree */}
      <div className="flex-1 overflow-y-auto py-1 font-mono text-[11px]">
        {allFolders.map((folder) => {
          const isCollapsed = !!collapsed[folder];
          const folderFiles = files.filter(
            (f) => f.path.startsWith(`${folder}/`) && !f.path.slice(folder.length + 1).includes('/')
          );
          return (
            <div key={folder}>
              <button
                type="button"
                onClick={() => setCollapsed(prev => ({ ...prev, [folder]: !prev[folder] }))}
                className="w-full flex items-center gap-1.5 px-2 py-1 text-neutral-400 hover:text-white hover:bg-[#181818] bg-transparent border-0 cursor-pointer text-left truncate"
              >
                <i className={`ph ${isCollapsed ? 'ph-caret-right' : 'ph-caret-down'} text-[10px]`} />
                <i className="ph ph-folder text-amber-400/80 text-xs" />
                <span className="truncate">{folder}</span>
              </button>
              {!isCollapsed && folderFiles.map((f) => {
                const fileName = f.path.split('/').pop();
                const isActive = f.path === activeFilePath;
                return (
                  <div
                    key={f.path}
                    className={`group flex items-center justify-between pl-6 pr-2 py-1 cursor-pointer ${
                      isActive ? 'bg-blue-600/20 text-white border-r-2 border-blue-500' : 'text-neutral-400 hover:bg-[#181818] hover:text-neutral-200'
                    }`}
                    onClick={() => onSelectFile(f.path)}
                  >
                    <span className="flex items-center gap-1.5 truncate">
                      <i className="ph ph-file-code text-blue-400 text-xs shrink-0" />
                      <span className="truncate">{fileName}</span>
                    </span>
                    {files.length > 1 && (
                      <button
                        type="button"
                        onClick={(e) => { e.stopPropagation(); onDeleteFile(f.path); }}
                        className="opacity-0 group-hover:opacity-100 text-neutral-500 hover:text-red-400 bg-transparent border-0 cursor-pointer text-[11px] px-0.5"
                        title="Delete file"
                      >
                        ×
                      </button>
                    )}
                  </div>
                );
              })}
            </div>
          );
        })}

        {rootFiles.map((f) => {
          const isActive = f.path === activeFilePath;
          return (
            <div
              key={f.path}
              className={`group flex items-center justify-between px-2.5 py-1 cursor-pointer ${
                isActive ? 'bg-blue-600/20 text-white border-r-2 border-blue-500' : 'text-neutral-400 hover:bg-[#181818] hover:text-neutral-200'
              }`}
              onClick={() => onSelectFile(f.path)}
            >
              <span className="flex items-center gap-1.5 truncate">
                <i className="ph ph-file-code text-blue-400 text-xs shrink-0" />
                <span className="truncate">{f.path}</span>
              </span>
              {files.length > 1 && (
                <button
                  type="button"
                  onClick={(e) => { e.stopPropagation(); onDeleteFile(f.path); }}
                  className="opacity-0 group-hover:opacity-100 text-neutral-500 hover:text-red-400 bg-transparent border-0 cursor-pointer text-[11px] px-0.5"
                  title="Delete file"
                >
                  ×
                </button>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}

// ─── STATUS PILL HELPER ───────────────────────────────────────────────────────
function StatusPill({ status }) {
  const map = {
    done:    { color: 'bg-green-500',  label: 'Done'      },
    working: { color: 'bg-blue-500',   label: 'Working'   },
    stuck:   { color: 'bg-amber-500',  label: 'Need Help' },
  };
  const s = map[status] || map.working;
  return (
    <span className={`inline-flex items-center gap-1 text-[10px] font-medium px-2 py-0.5 rounded-full text-white ${s.color}`}>
      <span className="w-1.5 h-1.5 rounded-full bg-white/60 inline-block" />
      {s.label}
    </span>
  );
}

// ─── CHAT PANEL ───────────────────────────────────────────────────────────────
function ChatPanel({ session, role, currentStudent }) {
  const [messages, setMessages] = useState([]);
  const [input, setInput] = useState('');
  const bottomRef = useRef(null);
  const senderName = role === 'professor' ? 'Professor' : (currentStudent?.name || 'Student');

  const sessionId = session?.id || 'general';

  useEffect(() => {
    let active = true;
    fetchChatMessages(sessionId)
      .then((history) => {
        if (active && Array.isArray(history)) {
          setMessages(history);
        }
      })
      .catch(() => {});

    function onChatMessage(msg) {
      if (!msg.sessionId || msg.sessionId === sessionId) {
        setMessages(prev => [...prev, msg]);
      }
    }
    socket.on('chat:message', onChatMessage);
    return () => {
      active = false;
      socket.off('chat:message', onChatMessage);
    };
  }, [sessionId]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  const sendMessage = (e) => {
    e.preventDefault();
    if (!input.trim()) return;
    socket.emit('chat:send', {
      sessionId: session?.id || 'general',
      sender: senderName,
      role,
      text: input.trim(),
      timestamp: new Date().toISOString(),
    });
    setInput('');
  };

  return (
    <div className="flex flex-col h-full">
      <div className="text-[11px] font-mono text-neutral-500 uppercase tracking-wider mb-2 flex items-center gap-1.5">
        <i className="ph ph-chat-circle-dots text-blue-400" />
        Class Chat
      </div>

      {/* Message List */}
      <div className="flex-1 overflow-y-auto space-y-2 pr-1 mb-2 min-h-0" style={{ maxHeight: '220px' }}>
        {messages.length === 0 ? (
          <div className="text-center text-[11px] text-neutral-600 py-6 font-mono">
            No messages yet. Say hello!
          </div>
        ) : (
          messages.map((msg, i) => (
            <div
              key={i}
              className={`text-[11px] rounded-lg px-2.5 py-1.5 max-w-[90%] ${
                msg.role === 'professor'
                  ? 'bg-blue-950/60 border border-blue-800/40 text-blue-200 ml-auto text-right'
                  : 'bg-[#1F1F1F] border border-[#272727] text-neutral-200'
              }`}
            >
              <div className="font-semibold mb-0.5" style={{ color: msg.role === 'professor' ? '#93c5fd' : '#a3a3a3' }}>
                {msg.sender}
              </div>
              <div className="leading-relaxed">{msg.text}</div>
            </div>
          ))
        )}
        <div ref={bottomRef} />
      </div>

      {/* Input */}
      <form onSubmit={sendMessage} className="flex gap-1.5 mt-auto">
        <input
          value={input}
          onChange={e => setInput(e.target.value)}
          placeholder="Type a message…"
          className="flex-1 bg-[#1A1A1A] border border-[#272727] rounded-lg px-2.5 py-1.5 text-xs text-white placeholder-neutral-600 focus:outline-none focus:ring-1 focus:ring-blue-500/50 font-mono"
        />
        <button
          type="submit"
          className="bg-blue-600 hover:bg-blue-500 text-white px-2.5 py-1.5 rounded-lg text-xs cursor-pointer border-0 transition shrink-0"
          title="Send"
        >
          <i className="ph ph-paper-plane-tilt" />
        </button>
      </form>
    </div>
  );
}

// ─── CODE CONSOLE OUTPUT ──────────────────────────────────────────────────────
function CodeConsole({ logs, onClear }) {
  return (
    <div className="bg-[#0D0D0D] border-t border-[#272727] font-mono text-xs overflow-y-auto" style={{ height: '130px' }}>
      <div className="flex items-center justify-between px-3 py-1 border-b border-[#1F1F1F] bg-[#111]">
        <span className="text-neutral-500 text-[11px] flex items-center gap-1.5">
          <i className="ph ph-terminal" /> Console Output
        </span>
        <button
          onClick={onClear}
          className="text-[10px] text-neutral-600 hover:text-neutral-400 cursor-pointer bg-transparent border-0"
        >
          Clear
        </button>
      </div>
      <div className="p-2 space-y-0.5">
        {logs.length === 0 ? (
          <span className="text-neutral-700">Run your code to see output here…</span>
        ) : (
          logs.map((line, i) => (
            <div
              key={i}
              className={`${
                line.type === 'error' ? 'text-red-400' :
                line.type === 'warn'  ? 'text-amber-400' :
                'text-green-400'
              }`}
            >
              <span className="text-neutral-700 mr-2 select-none">{`>`}</span>
              {line.text}
            </div>
          ))
        )}
      </div>
    </div>
  );
}

// ─── STUDENT STATUS CONTROLS ──────────────────────────────────────────────────
function StatusControls({ currentStep, studentStatus, onUpdateStatus, onSendNote }) {
  const [helpQuestion, setHelpQuestion] = useState('');
  const [feedback, setFeedback] = useState('');
  const [uploadedFile, setUploadedFile] = useState(null);
  const [uploading, setUploading] = useState(false);

  const normalizedStatus = studentStatus === 'ready' ? 'done' : studentStatus === 'coding' ? 'working' : studentStatus;

  const handleStatusClick = (status) => {
    onUpdateStatus(status);
    const label = { done: 'Done ✓', working: 'Working…', stuck: 'Need Help sent' }[status];
    setFeedback(label);
    setTimeout(() => setFeedback(''), 2500);
  };

  const handleSendNote = (e) => {
    e.preventDefault();
    if (!helpQuestion.trim()) return;
    onSendNote(helpQuestion.trim());
    setHelpQuestion('');
    setFeedback('Question sent to professor');
    setTimeout(() => setFeedback(''), 3000);
  };

  const handleUpload = (e) => {
    const file = e.target.files[0];
    if (!file) return;
    setUploading(true);
    const reader = new FileReader();
    reader.onload = async () => {
      try {
        const res = await uploadSubmissionFile(file.name, reader.result);
        setUploadedFile({ name: file.name, url: res.storageUrl });
        setFeedback(`Uploaded ${file.name}`);
      } catch {
        setFeedback('Upload failed');
      } finally {
        setUploading(false);
        setTimeout(() => setFeedback(''), 3500);
      }
    };
    reader.readAsText(file);
  };

  if (!currentStep) {
    return (
      <div className="text-center py-6 text-xs text-neutral-500 font-mono">
        <i className="ph ph-hourglass-simple text-2xl block mb-2 text-neutral-600" />
        Waiting for professor to start the lab…
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-3">
      {/* Step Info */}
      <div className="bg-[#1A1A1A] border border-[#272727] rounded-lg p-3">
        <div className="text-[10px] font-mono text-neutral-500 mb-0.5">
          Step {currentStep.step_number} of {currentStep.total_steps}
        </div>
        <div className="text-xs font-semibold text-white mb-1">{currentStep.title}</div>
        {currentStep.description && (
          <p className="text-[11px] text-neutral-400 leading-relaxed mb-2">{currentStep.description}</p>
        )}
        <div className="flex items-center justify-between">
          <span className="text-[11px] font-mono text-green-400 flex items-center gap-1">
            <i className="ph ph-timer" /> {currentStep.target_minutes || 10} mins
          </span>
          <button
            onClick={downloadStarterCodeTemplate}
            className="text-[11px] text-blue-400 hover:text-blue-300 flex items-center gap-1 bg-transparent border-0 cursor-pointer"
          >
            <i className="ph ph-download-simple" /> Starter Code
          </button>
        </div>
      </div>

      {/* Status Buttons */}
      <div>
        <div className="text-[11px] text-neutral-500 mb-1.5">How is it going?</div>
        <div className="flex flex-col gap-1.5">
          {[
            { key: 'done',    label: 'Done',      icon: 'ph-check',                activeClass: 'border-green-500 bg-green-950/40 text-green-400' },
            { key: 'working', label: 'Working',   icon: 'ph-hourglass-simple',     activeClass: 'border-blue-500 bg-blue-950/40 text-blue-400' },
            { key: 'stuck',   label: 'Need Help', icon: 'ph-warning-octagon',      activeClass: 'border-amber-500 bg-amber-950/40 text-amber-400' },
          ].map(({ key, label, icon, activeClass }) => (
            <button
              key={key}
              type="button"
              onClick={() => handleStatusClick(key)}
              className={`w-full flex items-center justify-between px-3 py-2 rounded-lg border text-xs font-medium transition cursor-pointer ${
                normalizedStatus === key
                  ? activeClass
                  : 'border-[#272727] bg-[#1A1A1A] text-white hover:bg-[#232323]'
              }`}
            >
              <span>{label}</span>
              <i className={`ph ${icon}`} />
            </button>
          ))}
        </div>
        {feedback && (
          <div className="mt-2 text-[11px] text-green-400 bg-green-950/30 border border-green-800/30 rounded px-2 py-1 text-center font-mono">
            {feedback}
          </div>
        )}
      </div>

      {/* Upload Solution */}
      <div className="bg-[#1A1A1A] border border-[#272727] rounded-lg p-2.5">
        <label className="flex items-center justify-between text-xs text-neutral-400 mb-1.5">
          <span>Upload Code Solution</span>
          <i className="ph ph-cloud-arrow-up text-blue-400" />
        </label>
        <input
          type="file"
          accept=".js,.ts,.py,.html,.css,.json,.txt"
          onChange={handleUpload}
          disabled={uploading}
          className="block w-full text-xs text-neutral-400 file:mr-2 file:py-1 file:px-2 file:rounded-full file:border-0 file:text-[11px] file:font-semibold file:bg-[#272727] file:text-white hover:file:bg-[#313131] cursor-pointer"
        />
        {uploadedFile && (
          <div className="mt-1 text-[10px] text-green-400 flex items-center gap-1 font-mono">
            <i className="ph ph-check-circle" /> {uploadedFile.name} stored
          </div>
        )}
      </div>

      {/* Ask Question */}
      <div className="bg-[#1A1A1A] border border-[#272727] rounded-lg p-2.5">
        <div className="text-xs text-neutral-400 mb-1.5">Ask your professor a question</div>
        <form onSubmit={handleSendNote}>
          <textarea
            value={helpQuestion}
            onChange={e => setHelpQuestion(e.target.value)}
            placeholder="Type your question or paste error message…"
            rows={2}
            className="w-full bg-[#111] border border-[#272727] rounded p-2 text-xs font-mono text-white mb-2 focus:outline-none focus:ring-1 focus:ring-white resize-none"
          />
          <button type="submit" className="tw-btn-primary w-full text-xs py-1.5 cursor-pointer">
            Send Question
          </button>
        </form>
      </div>
    </div>
  );
}

// ─── PROFESSOR RIGHT PANE ─────────────────────────────────────────────────────
function ProfessorRightPane({ session, students, stats, currentStep, studentStatus, onUpdateStatus, onSendNote, onAdvanceStep, onPrevStep }) {
  const [activeTab, setActiveTab] = useState('students'); // 'students' | 'chat'

  return (
    <div className="flex flex-col h-full border-l border-[#272727] bg-[#111] overflow-hidden">
      {/* Tab Switcher */}
      <div className="flex border-b border-[#272727] bg-[#0D0D0D] shrink-0">
        {[
          { id: 'students', label: 'Students', icon: 'ph-users' },
          { id: 'chat',     label: 'Chat',     icon: 'ph-chat-circle-dots' },
        ].map(tab => (
          <button
            key={tab.id}
            onClick={() => setActiveTab(tab.id)}
            className={`flex-1 flex items-center justify-center gap-1.5 py-2 text-[11px] font-medium border-b-2 transition cursor-pointer border-0 ${
              activeTab === tab.id
                ? 'border-blue-500 text-white bg-transparent'
                : 'border-transparent text-neutral-500 hover:text-neutral-300 bg-transparent'
            }`}
          >
            <i className={`ph ${tab.icon}`} />
            {tab.label}
          </button>
        ))}
      </div>

      <div className="flex-1 overflow-y-auto p-3 min-h-0">
        {activeTab === 'students' ? (
          <div className="space-y-3">
            {/* Step Controls */}
            {currentStep && (
              <div className="bg-[#1A1A1A] border border-[#272727] rounded-lg p-3">
                <div className="text-[10px] font-mono text-neutral-500 mb-1">
                  Step {currentStep.step_number} / {currentStep.total_steps}
                </div>
                <div className="text-xs font-semibold text-white mb-2">{currentStep.title}</div>
                <div className="flex gap-2">
                  <button
                    onClick={onPrevStep}
                    className="flex-1 bg-[#272727] hover:bg-[#313131] text-white text-[11px] py-1.5 rounded-lg border-0 cursor-pointer transition flex items-center justify-center gap-1"
                  >
                    <i className="ph ph-caret-left" /> Prev
                  </button>
                  <button
                    onClick={() => onAdvanceStep((currentStep.step_number || 1) + 1)}
                    className="flex-1 bg-white hover:bg-neutral-200 text-black text-[11px] py-1.5 rounded-lg border-0 cursor-pointer transition flex items-center justify-center gap-1 font-semibold"
                  >
                    Next Step <i className="ph ph-caret-right" />
                  </button>
                </div>
              </div>
            )}

            {/* Stats */}
            <div className="grid grid-cols-3 gap-1.5">
              {[
                { label: 'Done',      val: stats.ready   || 0, color: 'text-green-400', bg: 'bg-green-950/30' },
                { label: 'Working',   val: stats.coding  || 0, color: 'text-blue-400',  bg: 'bg-blue-950/30'  },
                { label: 'Need Help', val: stats.stuck   || 0, color: 'text-amber-400', bg: 'bg-amber-950/30' },
              ].map(s => (
                <div key={s.label} className={`${s.bg} rounded-lg p-2 text-center border border-[#272727]`}>
                  <div className={`text-lg font-bold ${s.color}`}>{s.val}</div>
                  <div className="text-[10px] text-neutral-500">{s.label}</div>
                </div>
              ))}
            </div>

            {/* Progress Bar */}
            <div>
              <div className="flex justify-between text-[10px] text-neutral-500 mb-1 font-mono">
                <span>Class Progress</span>
                <span>{stats.readyPercent || 0}% done</span>
              </div>
              <div className="bg-[#1F1F1F] rounded-full h-1.5 overflow-hidden">
                <div
                  className="bg-green-500 h-full rounded-full transition-all duration-700"
                  style={{ width: `${stats.readyPercent || 0}%` }}
                />
              </div>
            </div>

            {/* Student List */}
            <div>
              <div className="text-[10px] font-mono text-neutral-500 mb-2">
                {students.length} student{students.length !== 1 ? 's' : ''} enrolled
              </div>
              <div className="space-y-1.5">
                {students.length === 0 ? (
                  <div className="text-center py-4 text-[11px] text-neutral-600 font-mono">
                    No students yet. Add students in Class List.
                  </div>
                ) : (
                  students.map(student => (
                    <div
                      key={student.id}
                      className="flex items-center gap-2 bg-[#1A1A1A] border border-[#272727] rounded-lg px-2.5 py-2"
                    >
                      <img
                        src={student.avatar || getDiceBearAvatar(student.name)}
                        alt={student.name}
                        className="w-6 h-6 rounded-full bg-[#272727] shrink-0"
                      />
                      <div className="flex-1 min-w-0">
                        <div className="text-[11px] font-medium text-white truncate">{student.name}</div>
                        {student.errorNote && (
                          <div className="text-[10px] text-amber-400 truncate">❓ {student.errorNote}</div>
                        )}
                      </div>
                      <StatusPill status={student.status} />
                    </div>
                  ))
                )}
              </div>
            </div>
          </div>
        ) : (
          <ChatPanel session={session} role="professor" />
        )}
      </div>
    </div>
  );
}

// ─── MAIN LIVE SESSION ────────────────────────────────────────────────────────
export default function LiveSession({
  session,
  checkpoints,
  currentStep,
  stats,
  students,
  studentStatus,
  role = 'professor',
  currentStudent = null,
  onUpdateStatus,
  onSendNote,
  onAdvanceStep,
  onPrevStep,
  onOpenWizard,
  onJoinLab,
  onLeaveLab,
}) {
  const [files, setFiles]               = useState([
    { path: 'src/main.js', content: DEFAULT_CODE, language: 'javascript' },
  ]);
  const [folders, setFolders]           = useState(['src']);
  const [activeFilePath, setActiveFilePath] = useState('src/main.js');
  const [explorerOpen, setExplorerOpen] = useState(true);
  const [ideExpanded, setIdeExpanded]   = useState(false);
  const [uploadingAll, setUploadingAll] = useState(false);
  const [loadingSaved, setLoadingSaved] = useState(false);

  const activeFile = files.find(f => f.path === activeFilePath) || files[0];
  const code = activeFile?.content ?? '';
  const setCode = useCallback((val) => {
    setFiles(prev => prev.map(f => (f.path === activeFilePath ? { ...f, content: val } : f)));
  }, [activeFilePath]);

  const [consoleLogs, setConsoleLogs]  = useState([]);
  const [consoleOpen, setConsoleOpen]  = useState(true);
  const [language, setLanguage]        = useState('javascript');
  const [running, setRunning]          = useState(false);
  const [editorLoaded, setEditorLoaded] = useState(false);
  const [jitsiReady, setJitsiReady]    = useState(false);
  const [rightTab, setRightTab]        = useState('status'); // student: 'status' | 'chat'
  const [htmlPreview, setHtmlPreview]  = useState(null);
  const [joinCode, setJoinCode]        = useState('');
  const [joinError, setJoinError]      = useState('');
  const [joining, setJoining]          = useState(false);

  const sessionCode = session?.session_code || 'LecturePulse';
  const jitsiRoom   = `LecturePulse-${sessionCode}`.replace(/\s+/g, '-');

  // Fetch available runtimes from our backend on mount
  useEffect(() => {
    fetch('/api/code/runtimes')
      .then(r => r.json())
      .catch(() => []);
  }, []);

  // Switch starter code when language changes
  const handleLanguageChange = useCallback((lang) => {
    setLanguage(lang);
    if (STARTERS[lang]) {
      setFiles(prev => prev.map(f => (
        f.path === activeFilePath ? { ...f, content: STARTERS[lang], language: lang } : f
      )));
    }
    setConsoleLogs([]);
    setHtmlPreview(null);
  }, [activeFilePath]);

  const handleSelectFile = useCallback((filePath) => {
    setActiveFilePath(filePath);
    const target = files.find(f => f.path === filePath);
    if (target) {
      const detected = target.language || detectLanguageFromPath(filePath);
      setLanguage(detected);
    }
    setHtmlPreview(null);
  }, [files]);

  const handleCreateFile = useCallback((filePath) => {
    if (files.some(f => f.path === filePath)) {
      setActiveFilePath(filePath);
      return;
    }
    const lang = detectLanguageFromPath(filePath);
    const parent = filePath.includes('/') ? filePath.split('/').slice(0, -1).join('/') : null;
    if (parent && !folders.includes(parent)) {
      setFolders(prev => [...prev, parent]);
    }
    const initial = STARTERS[lang] || `// ${filePath}\n`;
    setFiles(prev => [...prev, { path: filePath, content: initial, language: lang }]);
    setActiveFilePath(filePath);
    setLanguage(lang);
  }, [files, folders]);

  const handleCreateFolder = useCallback((folderPath) => {
    if (!folders.includes(folderPath)) {
      setFolders(prev => [...prev, folderPath]);
    }
  }, [folders]);

  const handleDeleteFile = useCallback((filePath) => {
    setFiles(prev => {
      const remaining = prev.filter(f => f.path !== filePath);
      if (activeFilePath === filePath && remaining.length > 0) {
        setActiveFilePath(remaining[0].path);
        setLanguage(remaining[0].language || detectLanguageFromPath(remaining[0].path));
      }
      return remaining;
    });
  }, [activeFilePath]);

  const handleImportFiles = useCallback(async (fileList) => {
    const imported = [];
    for (const file of Array.from(fileList)) {
      const text = await file.text();
      const relPath = file.webkitRelativePath || file.name;
      imported.push({
        path: relPath,
        content: text,
        language: detectLanguageFromPath(relPath),
      });
    }
    if (imported.length === 0) return;
    setFiles(prev => {
      const map = new Map(prev.map(f => [f.path, f]));
      imported.forEach(f => map.set(f.path, f));
      return Array.from(map.values());
    });
    setActiveFilePath(imported[0].path);
    setLanguage(imported[0].language);
    setConsoleOpen(true);
    setConsoleLogs([{ type: 'log', text: `✓ Imported ${imported.length} file(s) into Web IDE.` }]);
  }, []);

  const handleUploadAll = useCallback(async () => {
    setUploadingAll(true);
    setConsoleOpen(true);
    try {
      const sender = role === 'professor' ? 'Professor' : (currentStudent?.name || 'Student');
      const res = await uploadProjectFiles(
        session?.id || 'general',
        currentStudent?.id || 'prof_admin',
        sender,
        files
      );
      setConsoleLogs([
        { type: 'log', text: `☁️ ${res.message} (Submission ID: ${res.submissionId})` },
      ]);
    } catch (err) {
      setConsoleLogs([{ type: 'error', text: `Upload failed: ${err.message}` }]);
    } finally {
      setUploadingAll(false);
    }
  }, [files, session, currentStudent, role]);

  const handleLoadSaved = useCallback(async () => {
    setLoadingSaved(true);
    setConsoleOpen(true);
    try {
      const studentId = role === 'professor' ? 'prof_admin' : (currentStudent?.id || 'stu_current');
      const res = await fetchMySubmission(session?.id || 'general', studentId);
      const savedFiles = res.submission?.files || [];
      if (savedFiles.length === 0) {
        setConsoleLogs([{ type: 'warn', text: 'Saved submission has no files.' }]);
        return;
      }
      const restoredFolders = Array.from(new Set(
        savedFiles
          .filter(f => f.path.includes('/'))
          .map(f => f.path.split('/').slice(0, -1).join('/'))
      ));
      setFiles(savedFiles);
      setFolders(restoredFolders);
      setActiveFilePath(savedFiles[0].path);
      setLanguage(savedFiles[0].language || detectLanguageFromPath(savedFiles[0].path));
      setHtmlPreview(null);
      setConsoleLogs([
        { type: 'log', text: `☁️ Restored ${savedFiles.length} file(s) from Cloud Firestore (${new Date(res.submission.submitted_at).toLocaleTimeString()})` },
      ]);
    } catch (err) {
      setConsoleLogs([{ type: 'warn', text: err.message }]);
    } finally {
      setLoadingSaved(false);
    }
  }, [session, currentStudent, role]);

  // ── Run Code via backend proxy → Wandbox (or HTML Live Preview) ──────────
  const runCode = useCallback(async () => {
    // CSS: highlight only
    if (language === 'css') {
      setHtmlPreview(null);
      setConsoleLogs([
        { type: 'warn', text: '⚠️  CSS is a stylesheet language — not directly executable.' },
        { type: 'log',  text: 'Tip: Select HTML and include <style>...</style> to see a live preview.' },
      ]);
      setConsoleOpen(true);
      return;
    }

    setRunning(true);
    setConsoleOpen(true);
    setHtmlPreview(null);
    setConsoleLogs([{ type: 'log', text: `⏳ Running ${language}…  (via LecturePulse backend)` }]);

    try {
      const response = await fetch('/api/code/run', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ language, code }),
      });

      const result = await response.json();

      if (!response.ok) {
        throw new Error(result.error || `Server error ${response.status}`);
      }

      if (result.isHtml) {
        setHtmlPreview(result.html || code);
        setConsoleLogs([{ type: 'log', text: '✓ HTML rendered in Live Preview' }]);
        return;
      }

      const logs = [];

      // Compiler errors (Java, C, C++, Rust, etc.)
      if (result.compiler_error?.trim()) {
        result.compiler_error.trim().split('\n').forEach(line =>
          logs.push({ type: 'error', text: `[compile] ${line}` })
        );
      }

      // Stdout
      if (result.program_output?.trim()) {
        result.program_output.trim().split('\n').forEach(line =>
          logs.push({ type: 'log', text: line })
        );
      }

      // Stderr
      if (result.program_error?.trim()) {
        result.program_error.trim().split('\n').forEach(line =>
          logs.push({ type: 'error', text: line })
        );
      }

      if (!result.program_output?.trim() && !result.program_error?.trim() && !result.compiler_error?.trim()) {
        logs.push({ type: 'log', text: '(no output)' });
      }

      // Exit code
      const exitCode = parseInt(result.status ?? '0', 10);
      if (exitCode === 0) {
        logs.push({ type: 'log', text: `✓ Done  (exit 0)  —  ${result.compiler}` });
      } else {
        logs.push({ type: 'warn', text: `Process exited with code ${exitCode}` });
      }

      setConsoleLogs(logs);
    } catch (err) {
      setConsoleLogs([
        { type: 'error', text: `Execution error: ${err.message}` },
        { type: 'warn',  text: 'Make sure the backend server is running: npm run backend' },
      ]);
    } finally {
      setRunning(false);
    }
  }, [code, language]);

  // No session yet — show splash for Professor
  if (!session && role === 'professor') {
    return (
      <div className="flex flex-col items-center justify-center min-h-[70vh] text-center space-y-5">
        <div className="w-16 h-16 rounded-2xl bg-[#181818] border border-[#272727] flex items-center justify-center text-3xl text-neutral-400">
          <i className="ph ph-chalkboard-teacher" />
        </div>
        <div>
          <h2 className="text-xl font-bold text-white mb-1">No Active Lab</h2>
          <p className="text-neutral-400 text-sm max-w-sm">
            Create a lab to unlock the full coding workspace for your class.
          </p>
        </div>
        <button onClick={onOpenWizard} className="tw-btn-primary flex items-center gap-2 cursor-pointer">
          <i className="ph ph-plus-circle" /> Create a Lab
        </button>
      </div>
    );
  }

  // Student must manually enter the Class Code to join the lab
  if (!session && role === 'student') {
    const handleJoinSubmit = async (e) => {
      e.preventDefault();
      if (!joinCode.trim()) {
        setJoinError('Please enter the class code.');
        return;
      }
      setJoining(true);
      setJoinError('');
      try {
        await onJoinLab(joinCode.trim());
        setJoinCode('');
      } catch (err) {
        setJoinError(err.message || 'Invalid class code.');
      } finally {
        setJoining(false);
      }
    };

    return (
      <div className="flex flex-col items-center justify-center min-h-[70vh] px-4">
        <div className="bg-[#181818] border border-[#272727] rounded-2xl p-7 max-w-md w-full shadow-2xl space-y-5">
          <div className="flex items-center gap-3">
            <div className="w-12 h-12 rounded-xl bg-blue-950/50 border border-blue-800/40 flex items-center justify-center text-2xl text-blue-400 shrink-0">
              <i className="ph ph-key" />
            </div>
            <div>
              <h2 className="text-lg font-bold text-white">Join Live Lab</h2>
              <p className="text-xs text-neutral-400">
                Signed in as <span className="text-white font-medium">{currentStudent?.name || 'Student'}</span>
              </p>
            </div>
          </div>

          <p className="text-xs text-neutral-400 leading-relaxed">
            Enter the exact <strong className="text-white">Class Code</strong> shared by your professor to enter the live coding workspace.
          </p>

          {joinError && (
            <div className="p-2.5 rounded-lg bg-red-950/50 border border-red-800/50 text-red-300 text-xs">
              {joinError}
            </div>
          )}

          <form onSubmit={handleJoinSubmit} className="space-y-3">
            <input
              type="text"
              value={joinCode}
              onChange={(e) => setJoinCode(e.target.value)}
              placeholder="Enter Class Code (e.g. 1234)"
              className="w-full bg-[#111] border border-[#272727] rounded-xl px-3.5 py-2.5 text-sm font-mono text-white placeholder-neutral-600 focus:outline-none focus:ring-1 focus:ring-blue-500 tracking-wider"
            />
            <button
              type="submit"
              disabled={joining}
              className="w-full bg-blue-600 hover:bg-blue-500 text-white text-xs font-semibold py-2.5 rounded-xl border-0 cursor-pointer transition disabled:opacity-60"
            >
              {joining ? 'Verifying Code…' : 'Join Lab'}
            </button>
          </form>
        </div>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-0 rounded-2xl overflow-hidden border border-[#272727] shadow-2xl bg-[#0D0D0D]" style={{ height: 'calc(100vh - 105px)', minHeight: '640px' }}>

      {/* ── Top Window Bar ──────────────────────────────────────────────── */}
      <div className="flex items-center justify-between px-4 py-2 bg-[#161616] border-b border-[#272727] shrink-0">
        {/* Traffic Lights */}
        <div className="flex items-center gap-1.5">
          <span className="w-3 h-3 rounded-full bg-red-500" />
          <span className="w-3 h-3 rounded-full bg-amber-500" />
          <span className="w-3 h-3 rounded-full bg-green-500" />
        </div>

        {/* Center: Lab title + session info */}
        <div className="flex items-center gap-3 text-xs text-neutral-400 font-mono">
          <i className="ph ph-terminal-window" />
          {session ? (
            <>
              <span className="text-white font-semibold">{session.title}</span>
              <span className="bg-[#1F1F1F] border border-[#272727] px-2 py-0.5 rounded text-[11px]">
                Code: <strong className="text-white">{session.session_code}</strong>
              </span>
              {currentStep && (
                <span className="text-neutral-500">
                  Step {currentStep.step_number}/{currentStep.total_steps}
                </span>
              )}
            </>
          ) : (
            <span>Live Classroom — {role === 'professor' ? 'Professor View' : 'Student View'}</span>
          )}
        </div>

        {/* Right: Language selector + Role badge */}
        <div className="flex items-center gap-2">
          <select
            value={language}
            onChange={e => handleLanguageChange(e.target.value)}
            className="bg-[#1F1F1F] border border-[#272727] text-neutral-300 text-[11px] rounded px-2 py-0.5 cursor-pointer focus:outline-none font-mono"
          >
            <optgroup label="Scripting">
              <option value="javascript">JavaScript</option>
              <option value="typescript">TypeScript</option>
              <option value="python">Python</option>
              <option value="ruby">Ruby</option>
              <option value="php">PHP</option>
              <option value="bash">Bash</option>
              <option value="r">R</option>
            </optgroup>
            <optgroup label="Compiled">
              <option value="java">Java</option>
              <option value="c">C</option>
              <option value="cpp">C++</option>
              <option value="csharp">C#</option>
              <option value="go">Go</option>
              <option value="rust">Rust</option>
              <option value="swift">Swift</option>
            </optgroup>
            <optgroup label="Web / Markup">
              <option value="html">HTML (Live Preview)</option>
              <option value="css">CSS</option>
            </optgroup>
          </select>
          <span className="bg-[#1F1F1F] border border-[#272727] text-[11px] text-neutral-300 px-2 py-0.5 rounded font-mono capitalize flex items-center gap-1.5">
            <i className="ph ph-shield-check text-blue-400" />
            {role === 'student' && currentStudent ? currentStudent.name : role}
          </span>
          {role === 'student' && onLeaveLab && (
            <button
              type="button"
              onClick={onLeaveLab}
              className="bg-[#1F1F1F] border border-[#272727] hover:border-red-500/50 text-[11px] text-neutral-400 hover:text-red-300 px-2 py-0.5 rounded font-mono cursor-pointer transition"
              title="Leave this lab"
            >
              Leave
            </button>
          )}
        </div>
      </div>

      {/* ── 3-Pane Workspace ─────────────────────────────────────────────── */}
      <div className="flex flex-1 min-h-0 overflow-hidden">

        {/* ════════ LEFT PANE — Video / Jitsi Meet (20%) ═══════════════════ */}
        {!ideExpanded && (
        <div className="w-[20%] min-w-[210px] shrink-0 flex flex-col border-r border-[#272727] bg-[#0A0A0A] overflow-hidden">
          {/* Pane Header */}
          <div className="flex items-center gap-2 px-3 py-2 border-b border-[#272727] bg-[#111] shrink-0">
            <i className="ph ph-video-camera text-blue-400 text-sm" />
            <span className="text-[11px] font-mono text-neutral-400">Live Video & Screen Share</span>
          </div>

          {/* Jitsi Meet Embed */}
          <div className="flex-1 relative bg-black">
            {!jitsiReady && (
              <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 z-10 bg-[#0A0A0A]">
                <div className="w-10 h-10 rounded-xl bg-[#181818] border border-[#272727] flex items-center justify-center">
                  <i className="ph ph-video-camera text-neutral-500 text-xl" />
                </div>
                <div className="text-center px-3">
                  <div className="text-xs font-semibold text-white mb-1">Join Video Call</div>
                  <div className="text-[10px] text-neutral-500 mb-3 font-mono">
                    Room: {jitsiRoom}
                  </div>
                  <button
                    onClick={() => setJitsiReady(true)}
                    className="bg-blue-600 hover:bg-blue-500 text-white text-[11px] px-3 py-1.5 rounded-lg border-0 cursor-pointer transition font-medium"
                  >
                    <i className="ph ph-video-camera mr-1" /> Join Now
                  </button>
                </div>
                <div className="text-[10px] text-neutral-700 font-mono text-center px-4">
                  Camera & mic permissions will be requested
                </div>
              </div>
            )}
            {jitsiReady && (
              <iframe
                src={`${getJitsiRoomUrl(jitsiRoom)}#config.startWithAudioMuted=false&config.startWithVideoMuted=false&config.prejoinPageEnabled=false`}
                allow="camera; microphone; fullscreen; display-capture; autoplay"
                className="w-full h-full border-0"
                title="LecturePulse Live Video"
                onLoad={() => console.log('[Jitsi] iframe loaded')}
              />
            )}
          </div>

          {/* Quick Actions */}
          <div className="px-3 py-2 border-t border-[#272727] bg-[#111] shrink-0 space-y-1.5">
            <div className="text-[10px] font-mono text-neutral-600 uppercase tracking-wider">Quick Controls</div>
            <div className="flex gap-1.5">
              <button
                onClick={() => setJitsiReady(!jitsiReady)}
                className="flex-1 flex items-center justify-center gap-1 bg-[#1A1A1A] border border-[#272727] hover:border-blue-500/50 text-neutral-400 hover:text-white text-[11px] py-1.5 rounded-lg border-0 cursor-pointer transition font-mono"
              >
                <i className={`ph ${jitsiReady ? 'ph-video-camera-slash' : 'ph-video-camera'}`} />
                {jitsiReady ? 'Leave' : 'Join'}
              </button>
              <button
                onClick={() => window.open(getJitsiRoomUrl(jitsiRoom), '_blank')}
                className="flex-1 flex items-center justify-center gap-1 bg-[#1A1A1A] border border-[#272727] hover:border-green-500/50 text-neutral-400 hover:text-white text-[11px] py-1.5 rounded-lg border-0 cursor-pointer transition font-mono"
              >
                <i className="ph ph-arrow-square-out" /> Pop-out
              </button>
            </div>
          </div>
        </div>
        )}

        {/* ════════ CENTER PANE — Monaco Web IDE ════════════════════════════ */}
        <div className="flex-1 flex flex-col min-w-0 overflow-hidden">
          {/* IDE Toolbar */}
          <div className="flex items-center justify-between px-3 py-2 bg-[#111] border-b border-[#272727] shrink-0 gap-2">
            <div className="flex items-center gap-2 text-[11px] font-mono text-neutral-500 min-w-0">
              <button
                type="button"
                onClick={() => setExplorerOpen(o => !o)}
                className={`flex items-center gap-1 px-2 py-0.5 rounded border text-[11px] cursor-pointer transition font-mono ${
                  explorerOpen
                    ? 'bg-[#1F1F1F] border-blue-500/40 text-white'
                    : 'bg-[#1A1A1A] border-[#272727] text-neutral-400 hover:text-white'
                }`}
                title="Toggle File Explorer"
              >
                <i className="ph ph-folders" />
                <span>Files</span>
              </button>
              <span className="text-neutral-300 truncate">{activeFilePath}</span>
              {editorLoaded && (
                <span className="text-green-500 text-[10px] shrink-0">● ready</span>
              )}
            </div>
            <div className="flex items-center gap-1.5 shrink-0">
              <button
                type="button"
                onClick={() => setIdeExpanded(e => !e)}
                className={`flex items-center gap-1 px-2 py-1 rounded border text-[11px] cursor-pointer transition font-mono ${
                  ideExpanded
                    ? 'bg-blue-600/20 border-blue-500/50 text-blue-300'
                    : 'bg-[#1A1A1A] border-[#272727] text-neutral-400 hover:text-white'
                }`}
                title={ideExpanded ? 'Restore 3-pane view' : 'Expand IDE to full width'}
              >
                <i className={`ph ${ideExpanded ? 'ph-arrows-in' : 'ph-arrows-out'}`} />
                <span>{ideExpanded ? 'Exit Full' : 'Expand'}</span>
              </button>
              <button
                type="button"
                onClick={handleUploadAll}
                disabled={uploadingAll}
                className="flex items-center gap-1 text-[11px] text-blue-300 hover:text-white bg-blue-950/50 hover:bg-blue-900/60 border border-blue-700/40 px-2.5 py-1 rounded-lg cursor-pointer transition font-mono disabled:opacity-60"
                title="Upload all files & folders in this workspace to Cloud Firestore"
              >
                <i className="ph ph-cloud-arrow-up" />
                <span>{uploadingAll ? 'Uploading…' : `Upload All (${files.length})`}</span>
              </button>
              <button
                type="button"
                onClick={handleLoadSaved}
                disabled={loadingSaved}
                className="flex items-center gap-1 text-[11px] text-emerald-300 hover:text-white bg-emerald-950/40 hover:bg-emerald-900/50 border border-emerald-700/40 px-2.5 py-1 rounded-lg cursor-pointer transition font-mono disabled:opacity-60"
                title="Restore your last uploaded files from Cloud Firestore"
              >
                <i className="ph ph-cloud-arrow-down" />
                <span>{loadingSaved ? 'Loading…' : 'Load Saved'}</span>
              </button>
              <button
                onClick={() => { handleLanguageChange(language); }}
                className="text-[11px] text-neutral-500 hover:text-neutral-300 bg-[#1A1A1A] border border-[#272727] px-2 py-1 rounded cursor-pointer transition font-mono"
              >
                Reset
              </button>
              <button
                onClick={runCode}
                disabled={running}
                className={`flex items-center gap-1.5 text-white text-[11px] font-semibold px-3 py-1 rounded-lg border-0 cursor-pointer transition ${
                  running
                    ? 'bg-green-800 cursor-not-allowed opacity-70'
                    : 'bg-green-600 hover:bg-green-500'
                }`}
              >
                {running
                  ? <><span className="w-3 h-3 border-2 border-white/40 border-t-white rounded-full animate-spin inline-block" /> Running…</>
                  : <><i className="ph ph-play" /> Run Code</>
                }
              </button>
            </div>
          </div>

          {/* File Explorer + Monaco Editor */}
          <div className="flex-1 flex min-h-0 overflow-hidden">
            {explorerOpen && (
              <FileExplorer
                files={files}
                folders={folders}
                activeFilePath={activeFilePath}
                onSelectFile={handleSelectFile}
                onCreateFile={handleCreateFile}
                onCreateFolder={handleCreateFolder}
                onDeleteFile={handleDeleteFile}
                onImportFiles={handleImportFiles}
              />
            )}
            <div className="flex-1 overflow-hidden" style={{ minHeight: 0 }}>
            <Editor
              height="100%"
              language={language}
              value={code}
              onChange={val => setCode(val || '')}
              theme="vs-dark"
              onMount={() => setEditorLoaded(true)}
              options={{
                fontSize: 13,
                fontFamily: "'JetBrains Mono', 'Fira Code', 'Cascadia Code', monospace",
                lineNumbers: 'on',
                minimap: { enabled: false },
                scrollBeyondLastLine: false,
                wordWrap: 'on',
                automaticLayout: true,
                tabSize: 2,
                renderLineHighlight: 'line',
                cursorBlinking: 'smooth',
                smoothScrolling: true,
                contextmenu: true,
                folding: true,
                bracketPairColorization: { enabled: true },
                padding: { top: 12, bottom: 12 },
              }}
            />
            </div>
          </div>

          {/* Console Output / HTML Live Preview Drawer */}
          <div className="shrink-0">
            <button
              onClick={() => setConsoleOpen(o => !o)}
              className="w-full flex items-center justify-between px-3 py-1.5 bg-[#0D0D0D] border-t border-[#272727] text-[11px] text-neutral-500 hover:text-neutral-300 cursor-pointer font-mono border-0 transition"
            >
              <span className="flex items-center gap-1.5">
                <i className={`ph ${htmlPreview ? 'ph-browser' : 'ph-terminal'}`} />
                {htmlPreview ? 'Live HTML Preview' : 'Console'}
                {!htmlPreview && consoleLogs.length > 0 && (
                  <span className="bg-[#1F1F1F] text-[10px] px-1.5 py-0.5 rounded-full ml-1">
                    {consoleLogs.length}
                  </span>
                )}
              </span>
              <i className={`ph ${consoleOpen ? 'ph-caret-down' : 'ph-caret-up'}`} />
            </button>
            {consoleOpen && (
              htmlPreview ? (
                <div className="bg-[#0D0D0D] border-t border-[#272727]">
                  <div className="flex items-center justify-between px-3 py-1 border-b border-[#1F1F1F] bg-[#111] font-mono">
                    <span className="text-green-400 text-[11px] flex items-center gap-1.5">
                      <i className="ph ph-globe" /> Sandboxed Live Preview
                    </span>
                    <button
                      onClick={() => setHtmlPreview(null)}
                      className="text-[10px] text-neutral-500 hover:text-neutral-300 cursor-pointer bg-transparent border-0"
                    >
                      Close Preview
                    </button>
                  </div>
                  <iframe
                    srcDoc={htmlPreview}
                    sandbox="allow-scripts"
                    className="w-full bg-white border-0 block"
                    style={{ height: '180px' }}
                    title="HTML Live Preview"
                  />
                </div>
              ) : (
                <CodeConsole logs={consoleLogs} onClear={() => setConsoleLogs([])} />
              )
            )}
          </div>
        </div>

        {/* ════════ RIGHT PANE — Status / Chat (22%) ═══════════════════════ */}
        {!ideExpanded && (
        <div className="w-[22%] min-w-[240px] shrink-0 flex flex-col border-l border-[#272727] bg-[#0D0D0D] overflow-hidden">
          {role === 'professor' ? (
            <ProfessorRightPane
              session={session}
              students={students}
              stats={stats}
              currentStep={currentStep}
              studentStatus={studentStatus}
              onUpdateStatus={onUpdateStatus}
              onSendNote={onSendNote}
              onAdvanceStep={onAdvanceStep}
              onPrevStep={onPrevStep}
            />
          ) : (
            /* Student Right Pane */
            <>
              {/* Tab Switcher */}
              <div className="flex border-b border-[#272727] bg-[#0D0D0D] shrink-0">
                {[
                  { id: 'status', label: 'My Status', icon: 'ph-activity' },
                  { id: 'chat',   label: 'Chat',       icon: 'ph-chat-circle-dots' },
                ].map(tab => (
                  <button
                    key={tab.id}
                    onClick={() => setRightTab(tab.id)}
                    className={`flex-1 flex items-center justify-center gap-1.5 py-2 text-[11px] font-medium border-b-2 transition cursor-pointer border-0 bg-transparent ${
                      rightTab === tab.id
                        ? 'border-blue-500 text-white'
                        : 'border-transparent text-neutral-500 hover:text-neutral-300'
                    }`}
                  >
                    <i className={`ph ${tab.icon}`} />
                    {tab.label}
                  </button>
                ))}
              </div>

              <div className="flex-1 overflow-y-auto p-3 min-h-0">
                {rightTab === 'status' ? (
                  <StatusControls
                    currentStep={currentStep}
                    studentStatus={studentStatus}
                    onUpdateStatus={onUpdateStatus}
                    onSendNote={onSendNote}
                  />
                ) : (
                  <ChatPanel session={session} role="student" currentStudent={currentStudent} />
                )}
              </div>
            </>
          )}
        </div>
        )}
      </div>
    </div>
  );
}
