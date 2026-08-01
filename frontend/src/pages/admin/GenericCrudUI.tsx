import React, { useState, useEffect } from 'react';
import { Plus, Search, Filter, Download, Upload, Trash2, Edit2, X } from 'lucide-react';

interface GenericCrudUIProps {
  title: string;
  description: string;
  columns: string[];
}

const GenericCrudUI: React.FC<GenericCrudUIProps> = ({ title, description, columns }) => {
  const [records, setRecords] = useState<any[]>(() => {
    const saved = localStorage.getItem(`crud_${title}`);
    if (saved) {
      try {
        return JSON.parse(saved);
      } catch (e) {
        return [];
      }
    }
    return [];
  });
  
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');

  // Persist to localStorage whenever records change
  useEffect(() => {
    localStorage.setItem(`crud_${title}`, JSON.stringify(records));
  }, [records, title]);

  const handleAdd = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const formData = new FormData(e.currentTarget);
    const newRecord: any = { id: Date.now().toString() };
    
    columns.forEach(col => {
      newRecord[col] = formData.get(col) as string;
    });

    setRecords([newRecord, ...records]);
    setIsModalOpen(false);
  };

  const handleDelete = (id: string) => {
    setRecords(records.filter(r => r.id !== id));
  };

  const filteredRecords = records.filter(record => 
    columns.some(col => 
      String(record[col] || '').toLowerCase().includes(searchQuery.toLowerCase())
    )
  );

  return (
    <div className="max-w-7xl mx-auto">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 mb-8">
        <div>
          <h2 className="text-2xl font-bold text-gray-900 dark:text-white">{title} Management</h2>
          <p className="text-gray-500 dark:text-gray-400 text-sm mt-1">{description}</p>
        </div>
        
        <div className="flex items-center gap-3 flex-wrap">
          <div className="relative">
            <Search className="w-5 h-5 absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
            <input 
              type="text"
              placeholder={`Search ${title.toLowerCase()}...`}
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="pl-10 pr-4 py-2 rounded-xl border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800 focus:ring-2 focus:ring-indigo-500 outline-none w-full md:w-64"
            />
          </div>
          
          <button className="bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 text-gray-700 dark:text-gray-300 p-2 rounded-xl hover:bg-gray-50 dark:hover:bg-gray-700 transition-colors" title="Filter">
            <Filter className="w-5 h-5" />
          </button>
          
          <button className="bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 text-green-600 dark:text-green-500 p-2 rounded-xl hover:bg-green-50 dark:hover:bg-green-900/20 transition-colors" title="Import Excel">
            <Upload className="w-5 h-5" />
          </button>
          
          <button className="bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 text-blue-600 dark:text-blue-500 p-2 rounded-xl hover:bg-blue-50 dark:hover:bg-blue-900/20 transition-colors" title="Export Excel">
            <Download className="w-5 h-5" />
          </button>

          <button 
            onClick={() => setIsModalOpen(true)}
            className="bg-indigo-600 hover:bg-indigo-700 text-white px-4 py-2 rounded-xl font-medium flex items-center gap-2 transition-colors shadow-sm whitespace-nowrap"
          >
            <Plus className="w-5 h-5" />
            Add New
          </button>
        </div>
      </div>

      {/* Data Table */}
      <div className="bg-white dark:bg-gray-800 rounded-2xl border border-gray-200 dark:border-gray-700 overflow-hidden shadow-sm">
        <div className="overflow-x-auto overflow-y-auto max-h-[460px]">
          <table className="w-full text-left border-collapse relative">
            <thead className="sticky top-0 z-10 bg-gray-50 dark:bg-gray-900 shadow-sm">
              <tr className="border-b border-gray-200 dark:border-gray-700">
                {columns.map((col, idx) => (
                  <th key={idx} className="px-6 py-4 text-sm font-semibold text-gray-700 dark:text-gray-300">
                    {col}
                  </th>
                ))}
                <th className="px-6 py-4 text-sm font-semibold text-gray-700 dark:text-gray-300 text-right">
                  Actions
                </th>
              </tr>
            </thead>
            <tbody>
              {filteredRecords.length === 0 ? (
                <tr>
                  <td colSpan={columns.length + 1} className="px-6 py-12 text-center text-gray-500 dark:text-gray-400">
                    <div className="flex flex-col items-center justify-center">
                      <div className="w-16 h-16 bg-gray-100 dark:bg-gray-700 rounded-full flex items-center justify-center mb-4">
                        <Search className="w-8 h-8 text-gray-400" />
                      </div>
                      <p className="font-medium text-gray-900 dark:text-white mb-1">No {title.toLowerCase()} found</p>
                      <p className="text-sm">Get started by creating a new record or importing from Excel.</p>
                    </div>
                  </td>
                </tr>
              ) : (
                filteredRecords.map(record => (
                  <tr key={record.id} className="border-b border-gray-100 dark:border-gray-700 hover:bg-gray-50 dark:hover:bg-gray-750 transition-colors">
                    {columns.map((col, idx) => (
                      <td key={idx} className="px-6 py-4 text-sm text-gray-900 dark:text-gray-300">
                        {record[col]}
                      </td>
                    ))}
                    <td className="px-6 py-4 text-right">
                      <div className="flex justify-end gap-2">
                        <button className="p-1.5 text-gray-400 hover:text-indigo-600 transition-colors rounded-lg hover:bg-indigo-50 dark:hover:bg-indigo-900/20">
                          <Edit2 className="w-4 h-4" />
                        </button>
                        <button 
                          onClick={() => handleDelete(record.id)}
                          className="p-1.5 text-gray-400 hover:text-red-600 transition-colors rounded-lg hover:bg-red-50 dark:hover:bg-red-900/20"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
        
        {/* Pagination Footer */}
        <div className="p-4 border-t border-gray-200 dark:border-gray-700 flex items-center justify-between text-sm text-gray-500 dark:text-gray-400">
          <div>Showing {filteredRecords.length} entries</div>
          <div className="flex gap-2">
            <button className="px-3 py-1 rounded border border-gray-200 dark:border-gray-700 disabled:opacity-50" disabled>Previous</button>
            <button className="px-3 py-1 rounded border border-gray-200 dark:border-gray-700 disabled:opacity-50" disabled>Next</button>
          </div>
        </div>
      </div>

      {/* Dynamic Add Modal */}
      {isModalOpen && (
        <div className="fixed inset-0 bg-black/50 backdrop-blur-sm flex items-center justify-center z-50 p-4">
          <div className="bg-white dark:bg-gray-800 rounded-2xl w-full max-w-md shadow-2xl border border-gray-100 dark:border-gray-700 overflow-hidden animate-in fade-in zoom-in duration-200">
            <div className="p-6 border-b border-gray-100 dark:border-gray-700 flex justify-between items-center bg-gray-50 dark:bg-gray-800/50">
              <h3 className="text-xl font-bold text-gray-900 dark:text-white">Add New {title}</h3>
              <button onClick={() => setIsModalOpen(false)} className="text-gray-400 hover:text-gray-600 dark:hover:text-gray-300 p-1">
                <X className="w-5 h-5" />
              </button>
            </div>
            
            <form onSubmit={handleAdd} className="p-6 space-y-4">
              {columns.map((col, idx) => (
                <div key={idx}>
                  <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">{col}</label>
                  <input 
                    name={col}
                    type="text" 
                    required 
                    placeholder={`Enter ${col.toLowerCase()}`}
                    className="w-full rounded-xl border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-700 dark:text-white py-2.5 px-3 outline-none focus:ring-2 focus:ring-indigo-500 border shadow-sm"
                  />
                </div>
              ))}

              <div className="pt-4 flex gap-3">
                <button 
                  type="button" 
                  onClick={() => setIsModalOpen(false)}
                  className="flex-1 px-4 py-2.5 rounded-xl border border-gray-300 dark:border-gray-600 text-gray-700 dark:text-gray-300 font-medium hover:bg-gray-50 dark:hover:bg-gray-700 transition-colors"
                >
                  Cancel
                </button>
                <button 
                  type="submit" 
                  className="flex-1 px-4 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-medium transition-colors shadow-lg shadow-indigo-500/30"
                >
                  Save Record
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

export default GenericCrudUI;
