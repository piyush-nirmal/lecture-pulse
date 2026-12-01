import React, { useState } from 'react';
import { downloadClassProgressCsv } from '../services/api';

export default function ClassroomFeed({
  students = [],
  searchQuery,
  role = 'professor',
  onSearchChange,
  onAddStudent,
  onEditStudent,
  onDeleteStudent,
  onReturnToLive,
}) {
  const [deleteConfirmId, setDeleteConfirmId] = useState(null);
  const [statusFilter, setStatusFilter] = useState('all');

  // Strict RBAC Gate for Students
  if (role === 'student') {
    return (
      <div className="bg-[#181818] border border-red-900/40 rounded-2xl p-8 max-w-lg mx-auto text-center shadow-xl">
        <div className="w-14 h-14 rounded-full bg-red-950/50 text-red-400 flex items-center justify-center mx-auto mb-4 text-2xl border border-red-800/40">
          <i className="ph ph-lock-key"></i>
        </div>
        <h2 className="text-xl font-bold text-white mb-2">Access Denied</h2>
        <p className="text-xs text-neutral-400 mb-6 leading-relaxed">
          Only professors have permission to view or manage the class list and other students' data.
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

  const handleDelete = (id) => {
    onDeleteStudent(id);
    setDeleteConfirmId(null);
  };

  const filteredStudents = students.filter((s) => {
    if (statusFilter === 'all') return true;
    if (statusFilter === 'done') return s.status === 'done' || s.status === 'ready';
    if (statusFilter === 'working') return s.status === 'working' || s.status === 'coding';
    if (statusFilter === 'stuck') return s.status === 'stuck';
    return true;
  });

  return (
    <div className="bg-[#181818] border border-[#272727] rounded-2xl p-6 mb-6 shadow-xl">
      <div className="flex flex-wrap justify-between items-center gap-4 mb-6 border-b border-[#272727] pb-4">
        <div>
          <h2 className="text-xl font-bold text-white mb-1">
            Class List
          </h2>
          <p className="text-neutral-400 text-xs">
            Add, search, and manage students enrolled in your live course.
          </p>
        </div>
        <div className="flex items-center gap-2">
          {/* File handling: Download / Export CSV */}
          <button
            onClick={downloadClassProgressCsv}
            disabled={students.length === 0}
            className={`tw-btn-secondary text-xs inline-flex items-center gap-1.5 cursor-pointer ${
              students.length === 0 ? 'opacity-40 cursor-not-allowed' : ''
            }`}
            title="Download Class Progress as CSV File"
          >
            <i className="ph ph-download-simple text-sm"></i>
            <span>Export CSV</span>
          </button>
          <button
            onClick={onAddStudent}
            className="tw-btn-primary text-xs inline-flex items-center gap-1.5 cursor-pointer"
          >
            <i className="ph ph-plus-circle text-base"></i>
            <span>Add Student</span>
          </button>
        </div>
      </div>

      {/* Search Input & Filter Segmented Controls */}
      <div className="flex flex-wrap items-center justify-between gap-4 mb-4">
        <div className="w-full md:w-80 relative">
          <i className="ph ph-magnifying-glass absolute left-3 top-2.5 text-neutral-500"></i>
          <input
            type="search"
            value={searchQuery}
            onChange={(e) => onSearchChange(e.target.value)}
            className="w-full bg-[#1F1F1F] border border-[#272727] rounded-lg pl-9 pr-3 py-2 text-xs text-white focus:outline-none focus:ring-1 focus:ring-white"
            placeholder="Search students by name or email..."
          />
        </div>

        {/* UI Control: Status Filter Segmented Button Group */}
        <div className="inline-flex rounded-lg border border-[#272727] bg-[#1F1F1F] p-0.5 text-xs">
          <button
            type="button"
            onClick={() => setStatusFilter('all')}
            className={`px-3 py-1 rounded-md transition cursor-pointer border-0 ${
              statusFilter === 'all' ? 'bg-white text-black font-semibold' : 'text-neutral-400 bg-transparent'
            }`}
          >
            All ({students.length})
          </button>
          <button
            type="button"
            onClick={() => setStatusFilter('done')}
            className={`px-3 py-1 rounded-md transition cursor-pointer border-0 ${
              statusFilter === 'done' ? 'bg-green-500 text-black font-semibold' : 'text-neutral-400 bg-transparent'
            }`}
          >
            Done
          </button>
          <button
            type="button"
            onClick={() => setStatusFilter('working')}
            className={`px-3 py-1 rounded-md transition cursor-pointer border-0 ${
              statusFilter === 'working' ? 'bg-blue-500 text-white font-semibold' : 'text-neutral-400 bg-transparent'
            }`}
          >
            Working
          </button>
          <button
            type="button"
            onClick={() => setStatusFilter('stuck')}
            className={`px-3 py-1 rounded-md transition cursor-pointer border-0 ${
              statusFilter === 'stuck' ? 'bg-amber-500 text-black font-semibold' : 'text-neutral-400 bg-transparent'
            }`}
          >
            Need Help
          </button>
        </div>
      </div>

      {/* Real Data Table or Clean Empty State */}
      <div className="overflow-x-auto rounded-xl border border-[#272727]">
        <table className="w-full text-left text-xs border-collapse">
          <thead className="bg-[#1F1F1F] border-b border-[#272727] text-neutral-400">
            <tr>
              <th className="py-3 px-4">Student</th>
              <th className="py-3 px-4">Email Address</th>
              <th className="py-3 px-4">Status</th>
              <th className="py-3 px-4">Time on Step</th>
              <th className="py-3 px-4">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#272727]">
            {filteredStudents.length === 0 ? (
              <tr>
                <td colSpan={5} className="py-12 text-center text-neutral-400">
                  <div className="w-10 h-10 rounded-full bg-[#1F1F1F] text-neutral-400 flex items-center justify-center mx-auto mb-2 text-lg">
                    <i className="ph ph-users"></i>
                  </div>
                  <div className="font-semibold text-white mb-1">No students found</div>
                  <p className="text-neutral-500 text-xs mb-3">
                    {students.length === 0
                      ? 'Click "Add Student" above to enroll your first student.'
                      : 'Try adjusting your search query or status filter.'}
                  </p>
                  {students.length === 0 && (
                    <button
                      onClick={onAddStudent}
                      className="tw-btn-primary text-xs inline-flex items-center gap-1 cursor-pointer"
                    >
                      <i className="ph ph-plus"></i> Add Student
                    </button>
                  )}
                </td>
              </tr>
            ) : (
              filteredStudents.map((student) => {
                let badgeClass = 'bg-blue-950/60 text-blue-400 border-blue-700/40';
                let label = 'Working';

                if (student.status === 'ready' || student.status === 'done') {
                  badgeClass = 'bg-green-950/60 text-green-400 border-green-700/40';
                  label = 'Done';
                } else if (student.status === 'stuck') {
                  badgeClass = 'bg-amber-950/60 text-amber-400 border-amber-700/40';
                  label = 'Need Help';
                }

                return (
                  <tr key={student.id} className="hover:bg-[#1F1F1F]/60 transition">
                    <td className="py-3 px-4">
                      <div className="flex items-center gap-3">
                        <img
                          src={student.avatar || `https://api.dicebear.com/7.x/bottts/svg?seed=${student.name}`}
                          alt={student.name}
                          className="w-8 h-8 rounded-full object-cover border border-[#272727]"
                        />
                        <span className="font-semibold text-white">{student.name}</span>
                      </div>
                    </td>
                    <td className="py-3 px-4 font-mono text-neutral-300">
                      {student.email}
                    </td>
                    <td className="py-3 px-4">
                      <span className={`inline-flex items-center gap-1 border px-2 py-0.5 rounded-full text-[11px] font-medium ${badgeClass}`}>
                        {label}
                      </span>
                    </td>
                    <td className="py-3 px-4 font-mono text-neutral-400">
                      {student.timeOnStepMinutes || 0}m
                    </td>
                    <td className="py-3 px-4">
                      <div className="flex items-center gap-2">
                        <button
                          onClick={() => onEditStudent(student)}
                          className="text-neutral-300 hover:text-white p-1.5 rounded hover:bg-[#272727] cursor-pointer border-0 bg-transparent text-xs"
                          title="Edit"
                        >
                          <i className="ph ph-pencil-simple text-base"></i>
                        </button>
                        {deleteConfirmId === student.id ? (
                          <div className="flex items-center gap-1">
                            <button
                              onClick={() => handleDelete(student.id)}
                              className="text-xs bg-red-600 text-white px-2.5 py-1 rounded cursor-pointer border-0 font-medium"
                            >
                              Confirm
                            </button>
                            <button
                              onClick={() => setDeleteConfirmId(null)}
                              className="text-xs bg-[#272727] text-neutral-300 px-2 py-1 rounded cursor-pointer border-0"
                            >
                              Cancel
                            </button>
                          </div>
                        ) : (
                          <button
                            onClick={() => setDeleteConfirmId(student.id)}
                            className="text-neutral-500 hover:text-red-400 p-1.5 rounded hover:bg-[#272727] cursor-pointer border-0 bg-transparent text-xs"
                            title="Delete"
                          >
                            <i className="ph ph-trash text-base"></i>
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
