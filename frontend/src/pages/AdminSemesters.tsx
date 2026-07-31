import React, { useState } from 'react';
import { Plus, CalendarDays, MoreVertical, Edit2, Trash2 } from 'lucide-react';

interface Semester {
  id: string;
  name: string;
  startDate: string;
  endDate: string;
  status: 'Active' | 'Upcoming' | 'Completed';
}

const AdminSemesters = () => {
  const [semesters, setSemesters] = useState<Semester[]>([
    { id: '1', name: 'Semester 1 (Fall 2026)', startDate: '2026-08-01', endDate: '2026-12-15', status: 'Upcoming' },
    { id: '3', name: 'Semester 3 (Fall 2026)', startDate: '2026-08-01', endDate: '2026-12-15', status: 'Upcoming' },
    { id: '5', name: 'Semester 5 (Spring 2026)', startDate: '2026-01-15', endDate: '2026-05-30', status: 'Active' },
  ]);

  const [isModalOpen, setIsModalOpen] = useState(false);

  const handleAddSemester = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const formData = new FormData(e.currentTarget);
    const startDate = formData.get('startDate') as string;
    
    // Simple logic to determine status based on date
    const today = new Date().toISOString().split('T')[0];
    const status = startDate > today ? 'Upcoming' : 'Active';

    const newSemester: Semester = {
      id: Date.now().toString(),
      name: formData.get('name') as string,
      startDate: startDate,
      endDate: formData.get('endDate') as string,
      status: status as any
    };

    setSemesters([newSemester, ...semesters]);
    setIsModalOpen(false);
  };

  const handleDelete = (id: string) => {
    setSemesters(semesters.filter(s => s.id !== id));
  };

  return (
    <div className="max-w-6xl mx-auto">
      <div className="flex justify-between items-center mb-6">
        <div>
          <h2 className="text-2xl font-bold text-gray-900 dark:text-white">Semesters Management</h2>
          <p className="text-gray-500 dark:text-gray-400 text-sm mt-1">Manage academic terms and define their duration.</p>
        </div>
        <button 
          onClick={() => setIsModalOpen(true)}
          className="bg-blue-600 hover:bg-blue-700 text-white px-4 py-2 rounded-xl font-medium flex items-center gap-2 transition-colors shadow-sm shadow-blue-500/30"
        >
          <Plus className="w-5 h-5" />
          Add Semester
        </button>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        {semesters.map((semester) => (
          <div key={semester.id} className="bg-white dark:bg-gray-800 rounded-2xl border border-gray-100 dark:border-gray-700 p-6 shadow-sm hover:shadow-md transition-shadow group relative">
            <div className="flex justify-between items-start mb-4">
              <div className="bg-blue-50 dark:bg-blue-900/20 text-blue-600 dark:text-blue-400 p-3 rounded-xl">
                <CalendarDays className="w-6 h-6" />
              </div>
              <div className="flex gap-2">
                <span className={`px-3 py-1 text-xs font-bold rounded-full ${
                  semester.status === 'Active' ? 'bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-400' :
                  semester.status === 'Upcoming' ? 'bg-blue-100 text-blue-700 dark:bg-blue-900/30 dark:text-blue-400' :
                  'bg-gray-100 text-gray-700 dark:bg-gray-700 dark:text-gray-300'
                }`}>
                  {semester.status}
                </span>
                
                {/* Actions Dropdown (Mock) */}
                <button onClick={() => handleDelete(semester.id)} className="text-gray-400 hover:text-red-500 transition-colors p-1" title="Delete Semester">
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            </div>
            
            <h3 className="text-lg font-bold text-gray-900 dark:text-white mb-2">{semester.name}</h3>
            
            <div className="space-y-2 mt-4">
              <div className="flex justify-between text-sm">
                <span className="text-gray-500 dark:text-gray-400">Start Date:</span>
                <span className="font-medium text-gray-900 dark:text-gray-200">{new Date(semester.startDate).toLocaleDateString()}</span>
              </div>
              <div className="flex justify-between text-sm">
                <span className="text-gray-500 dark:text-gray-400">End Date:</span>
                <span className="font-medium text-gray-900 dark:text-gray-200">{new Date(semester.endDate).toLocaleDateString()}</span>
              </div>
            </div>
          </div>
        ))}
      </div>

      {/* Add Semester Modal */}
      {isModalOpen && (
        <div className="fixed inset-0 bg-black/50 backdrop-blur-sm flex items-center justify-center z-50 p-4">
          <div className="bg-white dark:bg-gray-800 rounded-2xl w-full max-w-md shadow-2xl border border-gray-100 dark:border-gray-700 overflow-hidden animate-in fade-in zoom-in duration-200">
            <div className="p-6 border-b border-gray-100 dark:border-gray-700 flex justify-between items-center bg-gray-50 dark:bg-gray-800/50">
              <h3 className="text-xl font-bold text-gray-900 dark:text-white">Add New Semester</h3>
              <button onClick={() => setIsModalOpen(false)} className="text-gray-400 hover:text-gray-600 dark:hover:text-gray-300">
                &times;
              </button>
            </div>
            
            <form onSubmit={handleAddSemester} className="p-6 space-y-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">Semester Name</label>
                <input 
                  name="name" 
                  type="text" 
                  required 
                  placeholder="e.g. Semester 2 (Spring 2027)" 
                  className="w-full rounded-lg border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-700 dark:text-white py-2 px-3 outline-none focus:ring-2 focus:ring-blue-500 border"
                />
              </div>
              
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">Start Date</label>
                  <input 
                    name="startDate" 
                    type="date" 
                    required 
                    className="w-full rounded-lg border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-700 dark:text-white py-2 px-3 outline-none focus:ring-2 focus:ring-blue-500 border"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">End Date</label>
                  <input 
                    name="endDate" 
                    type="date" 
                    required 
                    className="w-full rounded-lg border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-700 dark:text-white py-2 px-3 outline-none focus:ring-2 focus:ring-blue-500 border"
                  />
                </div>
              </div>

              <div className="pt-4 flex gap-3">
                <button 
                  type="button" 
                  onClick={() => setIsModalOpen(false)}
                  className="flex-1 px-4 py-2 rounded-xl border border-gray-300 dark:border-gray-600 text-gray-700 dark:text-gray-300 font-medium hover:bg-gray-50 dark:hover:bg-gray-700 transition-colors"
                >
                  Cancel
                </button>
                <button 
                  type="submit" 
                  className="flex-1 px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-medium transition-colors"
                >
                  Save Semester
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

export default AdminSemesters;
