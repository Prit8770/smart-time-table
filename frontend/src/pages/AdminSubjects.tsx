import React, { useState, useMemo } from 'react';
import { Plus, BookOpen, Users, Hash, GraduationCap, Search, Trash2 } from 'lucide-react';

interface Subject {
  id: string;
  name: string;
  code: string;
  type: 'Theory' | 'Practical' | 'Both';
  semester: string;
  facultyName: string;
}

const AdminSubjects = () => {
  // Mock data for initial subjects
  const [subjects, setSubjects] = useState<Subject[]>([
    { id: '1', name: 'Data Structures', code: 'CS301', type: 'Theory', semester: 'Semester 3', facultyName: 'Dr. Sharma' },
    { id: '2', name: 'Object Oriented Programming', code: 'CS302', type: 'Both', semester: 'Semester 3', facultyName: 'Prof. Verma' },
    { id: '3', name: 'Operating Systems', code: 'CS501', type: 'Theory', semester: 'Semester 5', facultyName: 'Dr. Mehta' },
    { id: '4', name: 'Computer Networks Lab', code: 'CS502', type: 'Practical', semester: 'Semester 5', facultyName: 'Mr. Gupta' },
    { id: '5', name: 'Calculus I', code: 'MA101', type: 'Theory', semester: 'Semester 1', facultyName: 'Dr. Patel' },
  ]);

  const [isModalOpen, setIsModalOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');

  // Group subjects by Semester to avoid confusion ("gotala na ho jaye")
  const groupedSubjects = useMemo(() => {
    const filtered = subjects.filter(sub => 
      sub.name.toLowerCase().includes(searchQuery.toLowerCase()) || 
      sub.code.toLowerCase().includes(searchQuery.toLowerCase()) ||
      sub.facultyName.toLowerCase().includes(searchQuery.toLowerCase())
    );

    const groups: Record<string, Subject[]> = {};
    filtered.forEach(sub => {
      if (!groups[sub.semester]) {
        groups[sub.semester] = [];
      }
      groups[sub.semester].push(sub);
    });

    // Sort keys logically (e.g. Semester 1, Semester 3...)
    return Object.keys(groups).sort().reduce((acc, key) => {
      acc[key] = groups[key];
      return acc;
    }, {} as Record<string, Subject[]>);
  }, [subjects, searchQuery]);

  const handleAddSubject = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const formData = new FormData(e.currentTarget);
    
    const newSubject: Subject = {
      id: Date.now().toString(),
      name: formData.get('name') as string,
      code: formData.get('code') as string,
      type: formData.get('type') as 'Theory' | 'Practical' | 'Both',
      semester: formData.get('semester') as string,
      facultyName: formData.get('facultyName') as string,
    };

    setSubjects([...subjects, newSubject]);
    setIsModalOpen(false);
  };

  const handleDelete = (id: string) => {
    setSubjects(subjects.filter(s => s.id !== id));
  };

  return (
    <div className="max-w-7xl mx-auto">
      {/* Header Section */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 mb-8">
        <div>
          <h2 className="text-2xl font-bold text-gray-900 dark:text-white">Subjects Management</h2>
          <p className="text-gray-500 dark:text-gray-400 text-sm mt-1">
            Organize subjects by semester and assign faculty members.
          </p>
        </div>
        <div className="flex items-center gap-3">
          <div className="relative">
            <Search className="w-5 h-5 absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
            <input 
              type="text"
              placeholder="Search subjects..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="pl-10 pr-4 py-2 rounded-xl border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800 focus:ring-2 focus:ring-indigo-500 outline-none w-full md:w-64"
            />
          </div>
          <button 
            onClick={() => setIsModalOpen(true)}
            className="bg-indigo-600 hover:bg-indigo-700 text-white px-4 py-2 rounded-xl font-medium flex items-center gap-2 transition-colors shadow-sm whitespace-nowrap"
          >
            <Plus className="w-5 h-5" />
            Add Subject
          </button>
        </div>
      </div>

      {/* Grouped Subjects Display */}
      {Object.keys(groupedSubjects).length === 0 ? (
        <div className="text-center py-12 bg-white dark:bg-gray-800 rounded-2xl border border-dashed border-gray-300 dark:border-gray-700 text-gray-500">
          No subjects found. Try adjusting your search or add a new subject.
        </div>
      ) : (
        <div className="space-y-8">
          {Object.entries(groupedSubjects).map(([semester, semesterSubjects]) => (
            <div key={semester} className="bg-white dark:bg-gray-800 rounded-2xl border border-gray-200 dark:border-gray-700 overflow-hidden shadow-sm">
              <div className="bg-gray-50 dark:bg-gray-900/50 px-6 py-4 border-b border-gray-200 dark:border-gray-700 flex items-center gap-3">
                <GraduationCap className="w-6 h-6 text-indigo-600 dark:text-indigo-400" />
                <h3 className="text-xl font-bold text-gray-900 dark:text-white">{semester}</h3>
                <span className="bg-indigo-100 text-indigo-700 dark:bg-indigo-900/40 dark:text-indigo-300 text-xs font-bold px-2.5 py-0.5 rounded-full ml-2">
                  {semesterSubjects.length} Subjects
                </span>
              </div>
              
              <div className="p-6 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                {semesterSubjects.map((subject) => (
                  <div key={subject.id} className="group border border-gray-100 dark:border-gray-700 rounded-xl p-5 hover:border-indigo-300 dark:hover:border-indigo-700 transition-colors bg-gray-50/50 dark:bg-gray-800/50 relative">
                    
                    <button onClick={() => handleDelete(subject.id)} className="absolute top-4 right-4 text-gray-400 hover:text-red-500 opacity-0 group-hover:opacity-100 transition-opacity">
                      <Trash2 className="w-4 h-4" />
                    </button>

                    <div className="flex items-center gap-2 mb-3">
                      <span className={`px-2 py-1 text-[10px] font-bold uppercase tracking-wider rounded ${
                        subject.type === 'Theory' ? 'bg-blue-100 text-blue-700 dark:bg-blue-900/30 dark:text-blue-400' :
                        subject.type === 'Practical' ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-400' :
                        'bg-purple-100 text-purple-700 dark:bg-purple-900/30 dark:text-purple-400'
                      }`}>
                        {subject.type}
                      </span>
                    </div>

                    <h4 className="text-lg font-bold text-gray-900 dark:text-white leading-tight mb-1">{subject.name}</h4>
                    <div className="flex items-center gap-1.5 text-gray-500 dark:text-gray-400 text-sm mb-4">
                      <Hash className="w-3.5 h-3.5" />
                      {subject.code}
                    </div>

                    <div className="pt-4 border-t border-gray-200 dark:border-gray-700 flex items-center gap-2">
                      <div className="w-8 h-8 rounded-full bg-indigo-100 dark:bg-indigo-900/50 flex items-center justify-center text-indigo-700 dark:text-indigo-400">
                        <Users className="w-4 h-4" />
                      </div>
                      <div>
                        <p className="text-xs text-gray-500 dark:text-gray-400">Assigned Faculty</p>
                        <p className="text-sm font-semibold text-gray-900 dark:text-gray-200">{subject.facultyName}</p>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Add Subject Modal */}
      {isModalOpen && (
        <div className="fixed inset-0 bg-black/50 backdrop-blur-sm flex items-center justify-center z-50 p-4">
          <div className="bg-white dark:bg-gray-800 rounded-2xl w-full max-w-lg shadow-2xl border border-gray-100 dark:border-gray-700 overflow-hidden animate-in fade-in zoom-in duration-200">
            <div className="p-6 border-b border-gray-100 dark:border-gray-700 flex justify-between items-center bg-gray-50 dark:bg-gray-800/50">
              <h3 className="text-xl font-bold text-gray-900 dark:text-white flex items-center gap-2">
                <BookOpen className="w-5 h-5 text-indigo-600 dark:text-indigo-400" />
                Add New Subject
              </h3>
              <button onClick={() => setIsModalOpen(false)} className="text-gray-400 hover:text-gray-600 dark:hover:text-gray-300">
                &times;
              </button>
            </div>
            
            <form onSubmit={handleAddSubject} className="p-6 space-y-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">Subject Name</label>
                <input 
                  name="name" 
                  type="text" 
                  required 
                  placeholder="e.g. Artificial Intelligence" 
                  className="w-full rounded-lg border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-700 dark:text-white py-2 px-3 outline-none focus:ring-2 focus:ring-indigo-500 border"
                />
              </div>
              
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">Subject Code</label>
                  <input 
                    name="code" 
                    type="text" 
                    required 
                    placeholder="e.g. CS601"
                    className="w-full rounded-lg border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-700 dark:text-white py-2 px-3 outline-none focus:ring-2 focus:ring-indigo-500 border"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">Subject Type</label>
                  <select 
                    name="type" 
                    className="w-full rounded-lg border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-700 dark:text-white py-2 px-3 outline-none focus:ring-2 focus:ring-indigo-500 border appearance-none"
                  >
                    <option value="Theory">Theory Only</option>
                    <option value="Practical">Practical/Lab Only</option>
                    <option value="Both">Both Theory & Practical</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">Semester</label>
                  <select 
                    name="semester" 
                    className="w-full rounded-lg border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-700 dark:text-white py-2 px-3 outline-none focus:ring-2 focus:ring-indigo-500 border appearance-none"
                  >
                    <option>Semester 1</option>
                    <option>Semester 2</option>
                    <option>Semester 3</option>
                    <option>Semester 4</option>
                    <option>Semester 5</option>
                    <option>Semester 6</option>
                    <option>Semester 7</option>
                    <option>Semester 8</option>
                  </select>
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">Assign Faculty</label>
                  <select 
                    name="facultyName" 
                    className="w-full rounded-lg border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-700 dark:text-white py-2 px-3 outline-none focus:ring-2 focus:ring-indigo-500 border appearance-none"
                  >
                    <option>Dr. Sharma</option>
                    <option>Prof. Verma</option>
                    <option>Dr. Mehta</option>
                    <option>Mr. Gupta</option>
                    <option>Dr. Patel</option>
                    <option>Mrs. Kapoor</option>
                  </select>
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
                  className="flex-1 px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-medium transition-colors"
                >
                  Save Subject
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

export default AdminSubjects;
