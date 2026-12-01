import React, { useState, useEffect } from 'react';

export default function StudentModal({ isOpen, onClose, student, onSave }) {
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [status, setStatus] = useState('working');
  const [avatar, setAvatar] = useState('');
  const [imagePreview, setImagePreview] = useState('');

  useEffect(() => {
    if (student) {
      setName(student.name || '');
      setEmail(student.email || '');
      setStatus(student.status || 'working');
      setAvatar(student.avatar || '');
      setImagePreview(student.avatar || '');
    } else {
      setName('');
      setEmail('');
      setStatus('working');
      setAvatar('');
      setImagePreview('');
    }
  }, [student, isOpen]);

  if (!isOpen) return null;

  // File handling: upload image via HTML5 File API & FileReader
  const handleImageChange = (e) => {
    const file = e.target.files[0];
    if (file) {
      const reader = new FileReader();
      reader.onloadend = () => {
        setImagePreview(reader.result);
        setAvatar(reader.result);
      };
      reader.readAsDataURL(file);
    }
  };

  // Delete image
  const handleDeleteImage = () => {
    setImagePreview('');
    setAvatar('');
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!name.trim() || !email.trim()) return;

    onSave({
      id: student ? student.id : undefined,
      name: name.trim(),
      email: email.trim(),
      status,
      avatar: avatar || `https://api.dicebear.com/7.x/bottts/svg?seed=${encodeURIComponent(name)}`,
    });
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm">
      <div className="bg-[#181818] border border-[#272727] rounded-2xl max-w-md w-full p-6 shadow-2xl relative">
        <div className="flex justify-between items-center mb-4 border-b border-[#272727] pb-3">
          <h3 className="text-base font-bold text-white">
            {student ? 'Edit Student' : 'Add Student'}
          </h3>
          <button
            onClick={onClose}
            className="text-neutral-400 hover:text-white text-lg cursor-pointer bg-transparent border-0"
          >
            ✕
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          {/* File handling: Photo Upload & Delete */}
          <div>
            <label className="block text-xs text-neutral-400 mb-1">Photo (Optional)</label>
            <div className="flex items-center gap-4">
              <div className="w-14 h-14 rounded-full bg-[#1F1F1F] border border-[#272727] overflow-hidden flex items-center justify-center shrink-0">
                {imagePreview ? (
                  <img src={imagePreview} alt="Preview" className="w-full h-full object-cover" />
                ) : (
                  <i className="ph ph-user text-neutral-500 text-2xl"></i>
                )}
              </div>
              <div className="space-y-1.5 flex-1">
                <input
                  type="file"
                  accept="image/*"
                  onChange={handleImageChange}
                  className="block w-full text-xs text-neutral-400 file:mr-2 file:py-1 file:px-2.5 file:rounded-full file:border-0 file:text-xs file:font-semibold file:bg-[#272727] file:text-white hover:file:bg-[#313131] cursor-pointer"
                />
                {imagePreview && (
                  <button
                    type="button"
                    onClick={handleDeleteImage}
                    className="text-[11px] text-red-400 hover:underline flex items-center gap-1 bg-transparent border-0 cursor-pointer p-0"
                  >
                    <i className="ph ph-trash"></i> Remove Photo
                  </button>
                )}
              </div>
            </div>
          </div>

          <div>
            <label className="block text-xs text-neutral-400 mb-1">Full Name</label>
            <input
              type="text"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g. Jordan Lee"
              className="w-full bg-[#1F1F1F] border border-[#272727] rounded-lg px-3 py-2 text-xs text-white focus:outline-none focus:ring-1 focus:ring-white"
            />
          </div>

          <div>
            <label className="block text-xs text-neutral-400 mb-1">Email Address</label>
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="e.g. jordan.l@university.edu"
              className="w-full bg-[#1F1F1F] border border-[#272727] rounded-lg px-3 py-2 text-xs text-white focus:outline-none focus:ring-1 focus:ring-white"
            />
          </div>

          <div>
            <label className="block text-xs text-neutral-400 mb-1">Current Status</label>
            <select
              value={status}
              onChange={(e) => setStatus(e.target.value)}
              className="w-full bg-[#1F1F1F] border border-[#272727] rounded-lg px-3 py-2 text-xs text-white focus:outline-none focus:ring-1 focus:ring-white"
            >
              <option value="working">Working</option>
              <option value="done">Done</option>
              <option value="stuck">Need Help</option>
            </select>
          </div>

          <div className="flex justify-end gap-2 pt-3 border-t border-[#272727]">
            <button
              type="button"
              onClick={onClose}
              className="tw-btn-secondary text-xs"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="tw-btn-primary text-xs"
            >
              Save
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
