import React, { useState } from 'react';

export default function LabWizard({ onLaunchSuccess, role = 'professor', onReturnToLive }) {
  const [currentStep, setCurrentStep] = useState(1);
  const [course, setCourse] = useState('CS101');
  const [code, setCode] = useState('');
  const [title, setTitle] = useState('');
  const [sessionFormat, setSessionFormat] = useState('in_person');
  const [scheduledDate, setScheduledDate] = useState(new Date().toISOString().split('T')[0]);
  const [scheduledTime, setScheduledTime] = useState('10:00');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  // Default empty starter steps
  const [checkpoints, setCheckpoints] = useState([
    {
      title: 'Environment Setup',
      description: 'Open the project in VS Code and install packages.',
      targetMinutes: 10,
    },
    {
      title: 'Core Implementation',
      description: 'Write the assigned functions and run local tests.',
      targetMinutes: 15,
    },
    {
      title: 'Verification & Submit',
      description: 'Verify all test cases pass and report status.',
      targetMinutes: 10,
    },
  ]);

  // Strict RBAC Gate for Students
  if (role === 'student') {
    return (
      <div className="bg-[#181818] border border-red-900/40 rounded-2xl p-8 max-w-lg mx-auto text-center shadow-xl">
        <div className="w-14 h-14 rounded-full bg-red-950/50 text-red-400 flex items-center justify-center mx-auto mb-4 text-2xl border border-red-800/40">
          <i className="ph ph-lock-key"></i>
        </div>
        <h2 className="text-xl font-bold text-white mb-2">Access Denied</h2>
        <p className="text-xs text-neutral-400 mb-6 leading-relaxed">
          Only professors have permission to set up or launch new labs.
        </p>
        <button
          onClick={onReturnToLive}
          className="tw-btn-primary text-xs cursor-pointer inline-flex items-center gap-1.5"
        >
          <i className="ph ph-arrow-left"></i>
          <span>Return to Live Class</span>
        </button>
      </div>
    );
  }

  const updateCheckpoint = (index, field, value) => {
    const updated = [...checkpoints];
    updated[index][field] = value;
    setCheckpoints(updated);
  };

  const addStep = () => {
    setCheckpoints([
      ...checkpoints,
      {
        title: `Step ${checkpoints.length + 1}`,
        description: '',
        targetMinutes: 10,
      },
    ]);
  };

  const removeStep = (index) => {
    if (checkpoints.length <= 1) return;
    setCheckpoints(checkpoints.filter((_, i) => i !== index));
  };

  const handleLaunch = async () => {
    if (!title.trim()) {
      setErrorMsg('Please enter a lab title');
      setCurrentStep(1);
      return;
    }
    const finalCode = code.trim() || `LAB-${Math.floor(1000 + Math.random() * 9000)}`;

    setIsSubmitting(true);
    setErrorMsg('');
    try {
      await onLaunchSuccess({
        title: title.trim(),
        code: finalCode,
        course,
        checkpoints,
      });
    } catch (err) {
      setErrorMsg(err.message || 'Failed to start lab');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="bg-[#181818] border border-[#272727] rounded-2xl p-6 mb-6 shadow-xl">
      <div className="text-center mb-6">
        <h2 className="text-xl font-bold text-white mb-1">
          Create a Lab
        </h2>
        <p className="text-neutral-400 text-xs">
          Set up a new live lab session in 3 simple steps.
        </p>
      </div>

      {errorMsg && (
        <div className="max-w-md mx-auto mb-4 bg-red-950/40 border border-red-800/40 text-red-300 text-xs px-3 py-2 rounded-lg text-center">
          {errorMsg}
        </div>
      )}

      {/* Stepper Indicators */}
      <div className="flex items-center justify-center gap-8 mb-8 relative">
        <div className="text-center">
          <div
            className={`w-9 h-9 rounded-full flex items-center justify-center font-mono font-bold text-xs mx-auto border transition ${
              currentStep === 1
                ? 'bg-white text-black border-white'
                : currentStep > 1
                ? 'bg-green-500 text-black border-green-500'
                : 'bg-[#1F1F1F] text-neutral-400 border-[#272727]'
            }`}
          >
            {currentStep > 1 ? '✓' : '1'}
          </div>
          <div className="text-xs mt-1 text-white font-medium">Lab Details</div>
        </div>

        <div className="w-12 h-0.5 bg-[#272727] -mt-5"></div>

        <div className="text-center">
          <div
            className={`w-9 h-9 rounded-full flex items-center justify-center font-mono font-bold text-xs mx-auto border transition ${
              currentStep === 2
                ? 'bg-white text-black border-white'
                : currentStep > 2
                ? 'bg-green-500 text-black border-green-500'
                : 'bg-[#1F1F1F] text-neutral-400 border-[#272727]'
            }`}
          >
            {currentStep > 2 ? '✓' : '2'}
          </div>
          <div className="text-xs mt-1 text-neutral-400 font-medium">Add Steps</div>
        </div>

        <div className="w-12 h-0.5 bg-[#272727] -mt-5"></div>

        <div className="text-center">
          <div
            className={`w-9 h-9 rounded-full flex items-center justify-center font-mono font-bold text-xs mx-auto border transition ${
              currentStep === 3
                ? 'bg-white text-black border-white'
                : 'bg-[#1F1F1F] text-neutral-400 border-[#272727]'
            }`}
          >
            3
          </div>
          <div className="text-xs mt-1 text-neutral-400 font-medium">Review & Start</div>
        </div>
      </div>

      {/* STEP 1: Lab Details */}
      {currentStep === 1 && (
        <div className="p-5 border border-[#272727] rounded-xl bg-[#1F1F1F] mb-4 max-w-2xl mx-auto">
          <h3 className="text-white text-sm font-semibold mb-4 flex items-center gap-2">
            <i className="ph ph-number-circle-one text-base text-blue-400"></i>
            <span>Step 1: Lab Details</span>
          </h3>
          <div className="space-y-4">
            <div>
              <label className="block text-xs text-neutral-400 mb-1">Lab Title</label>
              <input
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="e.g. Lab 4: Building REST APIs & Data Handling"
                className="w-full bg-[#181818] border border-[#272727] text-white rounded-lg px-3 py-2 text-xs focus:ring-1 focus:ring-white"
                required
              />
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs text-neutral-400 mb-1">Course Code</label>
                <select
                  value={course}
                  onChange={(e) => setCourse(e.target.value)}
                  className="w-full bg-[#181818] border border-[#272727] text-white rounded-lg px-3 py-2 text-xs"
                >
                  <option value="CS101">CS101 - Introduction to Programming</option>
                  <option value="CS201">CS201 - Data Structures</option>
                  <option value="CS302">CS302 - Web Technology</option>
                  <option value="CS340">CS340 - Distributed Systems</option>
                </select>
              </div>
              <div>
                <label className="block text-xs text-neutral-400 mb-1">Class Code (PIN for students)</label>
                <input
                  type="text"
                  value={code}
                  onChange={(e) => setCode(e.target.value)}
                  placeholder="e.g. LAB-2026"
                  className="w-full bg-[#181818] border border-[#272727] text-white font-mono rounded-lg px-3 py-2 text-xs"
                />
              </div>
            </div>

            {/* Natural UI Controls: Date & Time Picker */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs text-neutral-400 mb-1">Scheduled Date</label>
                <input
                  type="date"
                  value={scheduledDate}
                  onChange={(e) => setScheduledDate(e.target.value)}
                  className="w-full bg-[#181818] border border-[#272727] text-white font-mono rounded-lg px-3 py-2 text-xs"
                />
              </div>
              <div>
                <label className="block text-xs text-neutral-400 mb-1">Start Time</label>
                <input
                  type="time"
                  value={scheduledTime}
                  onChange={(e) => setScheduledTime(e.target.value)}
                  className="w-full bg-[#181818] border border-[#272727] text-white font-mono rounded-lg px-3 py-2 text-xs"
                />
              </div>
            </div>

            {/* Natural UI Controls: Radio Buttons */}
            <div>
              <label className="block text-xs text-neutral-400 mb-1.5">Class Format</label>
              <div className="flex gap-4 text-xs text-neutral-300">
                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="radio"
                    name="format"
                    checked={sessionFormat === 'in_person'}
                    onChange={() => setSessionFormat('in_person')}
                    className="accent-white"
                  />
                  <span>In-Person Lab</span>
                </label>
                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="radio"
                    name="format"
                    checked={sessionFormat === 'remote'}
                    onChange={() => setSessionFormat('remote')}
                    className="accent-white"
                  />
                  <span>Remote / Online</span>
                </label>
              </div>
            </div>
          </div>

          <div className="text-right mt-6">
            <button
              onClick={() => {
                if (!title.trim()) {
                  setErrorMsg('Please enter a lab title before proceeding');
                  return;
                }
                setErrorMsg('');
                setCurrentStep(2);
              }}
              className="tw-btn-primary text-xs inline-flex items-center gap-1.5 cursor-pointer"
            >
              <span>Next: Add Steps</span>
              <i className="ph ph-arrow-right"></i>
            </button>
          </div>
        </div>
      )}

      {/* STEP 2: Add Steps & Target Time */}
      {currentStep === 2 && (
        <div className="p-5 border border-[#272727] rounded-xl bg-[#1F1F1F] mb-4 max-w-2xl mx-auto">
          <div className="flex justify-between items-center mb-4">
            <h3 className="text-white text-sm font-semibold flex items-center gap-2">
              <i className="ph ph-number-circle-two text-base text-blue-400"></i>
              <span>Step 2: Add Steps & Target Time</span>
            </h3>
            <button
              type="button"
              onClick={addStep}
              className="text-xs text-blue-400 hover:text-blue-300 flex items-center gap-1 cursor-pointer bg-transparent border-0"
            >
              <i className="ph ph-plus"></i> Add Another Step
            </button>
          </div>

          <div className="space-y-4">
            {checkpoints.map((cp, idx) => (
              <div key={idx} className="bg-[#181818] p-3.5 rounded-lg border border-[#272727] space-y-2.5">
                <div className="flex justify-between items-center">
                  <span className="text-xs font-semibold text-neutral-300">
                    Step {idx + 1}
                  </span>
                  {checkpoints.length > 1 && (
                    <button
                      type="button"
                      onClick={() => removeStep(idx)}
                      className="text-[11px] text-red-400 hover:text-red-300 bg-transparent border-0 cursor-pointer p-0"
                    >
                      Remove
                    </button>
                  )}
                </div>

                <div className="grid grid-cols-1 md:grid-cols-4 gap-3">
                  <div className="md:col-span-3">
                    <label className="block text-[11px] text-neutral-400 mb-1">Step Title</label>
                    <input
                      type="text"
                      value={cp.title}
                      onChange={(e) => updateCheckpoint(idx, 'title', e.target.value)}
                      placeholder="e.g. Initialize database connection"
                      className="w-full bg-[#1F1F1F] border border-[#272727] text-white rounded-lg px-3 py-1.5 text-xs"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] text-neutral-400 mb-1">Target Minutes</label>
                    <input
                      type="number"
                      min="1"
                      value={cp.targetMinutes}
                      onChange={(e) => updateCheckpoint(idx, 'targetMinutes', parseInt(e.target.value, 10))}
                      className="w-full bg-[#1F1F1F] border border-[#272727] text-white font-mono rounded-lg px-3 py-1.5 text-xs"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-[11px] text-neutral-400 mb-1">Instruction / Note</label>
                  <input
                    type="text"
                    value={cp.description}
                    onChange={(e) => updateCheckpoint(idx, 'description', e.target.value)}
                    placeholder="Short description of what the student needs to complete..."
                    className="w-full bg-[#1F1F1F] border border-[#272727] text-white rounded-lg px-3 py-1.5 text-xs"
                  />
                </div>
              </div>
            ))}
          </div>

          <div className="flex justify-between mt-6">
            <button
              onClick={() => setCurrentStep(1)}
              className="tw-btn-secondary text-xs inline-flex items-center gap-1.5 cursor-pointer"
            >
              <i className="ph ph-arrow-left"></i>
              <span>Previous</span>
            </button>
            <button
              onClick={() => setCurrentStep(3)}
              className="tw-btn-primary text-xs inline-flex items-center gap-1.5 cursor-pointer"
            >
              <span>Next: Review & Start</span>
              <i className="ph ph-arrow-right"></i>
            </button>
          </div>
        </div>
      )}

      {/* STEP 3: Review & Start */}
      {currentStep === 3 && (
        <div className="p-5 border border-[#272727] rounded-xl bg-[#1F1F1F] mb-4 max-w-2xl mx-auto">
          <h3 className="text-white text-sm font-semibold mb-4 flex items-center gap-2">
            <i className="ph ph-number-circle-three text-base text-blue-400"></i>
            <span>Step 3: Review & Start</span>
          </h3>

          <div className="bg-[#181818] border border-[#272727] rounded-xl p-4 mb-4 space-y-3 text-xs">
            <div className="flex justify-between border-b border-[#272727] pb-2">
              <span className="text-neutral-400">Lab Title:</span>
              <span className="text-white font-semibold">{title}</span>
            </div>
            <div className="flex justify-between border-b border-[#272727] pb-2">
              <span className="text-neutral-400">Course & Class Code:</span>
              <span className="font-mono text-white font-bold">{course} — {code || 'Auto-generated'}</span>
            </div>
            <div className="flex justify-between border-b border-[#272727] pb-2">
              <span className="text-neutral-400">Format:</span>
              <span className="capitalize text-neutral-200">{sessionFormat.replace('_', ' ')}</span>
            </div>
            <div className="border-b border-[#272727] pb-2">
              <span className="text-neutral-400 block mb-1">Steps Defined ({checkpoints.length}):</span>
              <ol className="list-decimal list-inside text-neutral-300 space-y-1">
                {checkpoints.map((cp, i) => (
                  <li key={i}>
                    {cp.title} <span className="text-neutral-500 font-mono">({cp.targetMinutes || 10}m)</span>
                  </li>
                ))}
              </ol>
            </div>
          </div>

          <div className="flex justify-between mt-6">
            <button
              onClick={() => setCurrentStep(2)}
              className="tw-btn-secondary text-xs inline-flex items-center gap-1.5 cursor-pointer"
            >
              <i className="ph ph-arrow-left"></i>
              <span>Previous</span>
            </button>
            <button
              onClick={handleLaunch}
              disabled={isSubmitting}
              className="bg-green-500 text-black font-semibold text-xs px-4 py-2 rounded-lg transition hover:bg-green-400 inline-flex items-center gap-1.5 cursor-pointer border-0"
            >
              <i className="ph ph-rocket-launch text-base"></i>
              <span>{isSubmitting ? 'Starting...' : 'Start Lab'}</span>
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
