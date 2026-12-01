import React, { useState, useEffect } from 'react';

export default function StudentLoginModal({ isOpen, onClose, onLogin, currentStudent }) {
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (isOpen) {
      setName(currentStudent?.name || '');
      setEmail(currentStudent?.email || '');
      setError('');
    }
  }, [isOpen, currentStudent]);

  if (!isOpen) return null;

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!email.trim()) {
      setError('Please enter your email address.');
      return;
    }
    setLoading(true);
    setError('');
    try {
      await onLogin(name.trim(), email.trim());
    } catch (err) {
      setError(err.message || 'Could not log in.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 backdrop-blur-sm">
      <div className="bg-[#181818] border border-[#272727] rounded-2xl max-w-md w-full p-6 shadow-2xl">
        <div className="flex justify-between items-center mb-4 border-b border-[#272727] pb-3">
          <h3 className="text-base font-bold text-white flex items-center gap-2">
            <i className="ph ph-user-circle text-blue-400"></i>
            <span>Student Login</span>
          </h3>
          <button
            type="button"
            onClick={onClose}
            className="text-neutral-400 hover:text-white text-lg cursor-pointer bg-transparent border-0"
          >
            ✕
          </button>
        </div>

        <p className="text-xs text-neutral-400 mb-4 leading-relaxed">
          Sign in with your name and email so your progress, questions, and chat messages appear under your own profile.
        </p>

        {error && (
          <div className="mb-3 p-2.5 rounded-lg bg-red-950/50 border border-red-800/50 text-red-300 text-xs">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-3">
          <div>
            <label className="block text-[11px] font-mono text-neutral-400 mb-1">
              Full Name
            </label>
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g. Piyush Nirmal"
              className="w-full bg-[#111] border border-[#272727] rounded-lg px-3 py-2 text-xs text-white placeholder-neutral-600 focus:outline-none focus:ring-1 focus:ring-blue-500"
            />
          </div>

          <div>
            <label className="block text-[11px] font-mono text-neutral-400 mb-1">
              Email Address <span className="text-red-400">*</span>
            </label>
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="e.g. piyush@example.com"
              className="w-full bg-[#111] border border-[#272727] rounded-lg px-3 py-2 text-xs text-white placeholder-neutral-600 focus:outline-none focus:ring-1 focus:ring-blue-500"
            />
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="px-3.5 py-1.5 rounded-lg bg-[#272727] hover:bg-[#313131] text-neutral-300 text-xs cursor-pointer border-0"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={loading}
              className="px-4 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-500 text-white text-xs font-semibold cursor-pointer border-0 disabled:opacity-60"
            >
              {loading ? 'Signing in…' : 'Join Class'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
