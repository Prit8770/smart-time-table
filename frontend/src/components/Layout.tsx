import React from 'react';
import { LogOut, Bell, Menu, X } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { useAuth, type UserProfile } from '../context/AuthContext';

interface LayoutProps {
  children: React.ReactNode;
  title: string;
  role: 'Student' | 'Faculty' | 'Admin';
  sidebarItems: { label: string; icon: React.ReactNode; path: string }[];
  userName?: string;
  userSubtext?: string;
}

const Layout: React.FC<LayoutProps> = ({ children, title, role, sidebarItems, userName: propUserName, userSubtext: propUserSubtext }) => {
  const navigate = useNavigate();
  const { user, logout, updateUser } = useAuth();
  const [isProfileOpen, setIsProfileOpen] = React.useState(false);

  const displayUser = user || { name: propUserName || role, enrollment: propUserSubtext || 'Account' };
  
  const handleLogout = () => {
    logout();
    navigate('/');
  };

  const handleUpdateProfile = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const formData = new FormData(e.currentTarget);
    const updatedData: UserProfile = {
      role: user!.role,
      name: formData.get('name') as string,
      mobile: formData.get('mobile') as string,
      email: formData.get('email') as string,
      
      ...(user!.role === 'Student' ? {
        enrollment: formData.get('enrollment') as string,
        rollNo: formData.get('rollNo') as string,
        semester: formData.get('semester') as string,
        division: formData.get('division') as string,
      } : {}),

      ...(user!.role === 'Faculty' ? {
        facultyId: formData.get('facultyId') as string,
        department: formData.get('department') as string,
        subjects: (formData.get('subjects') as string).split(',').map(s => s.trim()).filter(Boolean),
      } : {}),

      ...(user!.role === 'Admin' ? {
        adminId: formData.get('adminId') as string,
        department: formData.get('department') as string,
      } : {}),
    };
    updateUser(updatedData);
    setIsProfileOpen(false);
  };

  return (
    <div className="h-screen overflow-hidden bg-gray-50 dark:bg-gray-900 flex text-gray-900 dark:text-gray-100 font-sans">
      
      {/* Sidebar */}
      <aside className="w-64 hidden md:flex flex-col bg-white dark:bg-gray-800 border-r border-gray-200 dark:border-gray-700">
        <div className="h-16 flex items-center justify-center border-b border-gray-200 dark:border-gray-700">
          <h2 className="text-2xl font-bold text-primary dark:text-blue-400">Time-Table</h2>
        </div>
        <div className="flex-1 py-6 flex flex-col gap-2 px-4">
          {sidebarItems.map((item, idx) => (
            <button
              key={idx}
              onClick={() => navigate(item.path)}
              className="flex items-center gap-3 px-4 py-3 rounded-lg hover:bg-blue-50 dark:hover:bg-gray-700 text-left transition-colors"
            >
              <span className="text-gray-500 dark:text-gray-400">{item.icon}</span>
              <span className="font-medium">{item.label}</span>
            </button>
          ))}
        </div>
        <div className="p-4 border-t border-gray-200 dark:border-gray-700">
          <button 
            onClick={handleLogout}
            className="flex items-center gap-3 px-4 py-3 w-full rounded-lg text-red-600 hover:bg-red-50 dark:hover:bg-red-900/20 transition-colors"
          >
            <LogOut className="w-5 h-5" />
            <span className="font-medium">Logout</span>
          </button>
        </div>
      </aside>

      {/* Main Content */}
      <main className="flex-1 flex flex-col min-w-0">
        
        {/* Header */}
        <header className="h-16 bg-white/70 dark:bg-gray-800/70 backdrop-blur-md border-b border-gray-200 dark:border-gray-700 flex items-center justify-between px-6 sticky top-0 z-10">
          <div className="flex items-center gap-4">
            <button className="md:hidden p-2 rounded-md hover:bg-gray-100 dark:hover:bg-gray-700">
              <Menu className="w-6 h-6" />
            </button>
            <h1 className="text-xl font-semibold">{title}</h1>
          </div>
          <div className="flex items-center gap-4">
            <button className="p-2 relative rounded-full hover:bg-gray-100 dark:hover:bg-gray-700 transition-colors">
              <Bell className="w-5 h-5" />
              <span className="absolute top-1 right-1 w-2 h-2 bg-red-500 rounded-full"></span>
            </button>
            <div 
              onClick={() => user && setIsProfileOpen(true)}
              className={`flex items-center gap-3 pl-4 border-l border-gray-200 dark:border-gray-700 ${user ? 'cursor-pointer hover:opacity-80' : ''}`}
            >
              <div className="w-8 h-8 rounded-full bg-blue-100 dark:bg-blue-900 flex items-center justify-center text-primary dark:text-blue-400 font-bold uppercase">
                {displayUser.name.charAt(0)}
              </div>
              <div className="hidden sm:block text-left">
                <p className="text-sm font-medium leading-tight">{displayUser.name}</p>
                <p className="text-xs text-gray-500 dark:text-gray-400 leading-tight">
                  {user 
                    ? (user.role === 'Student' ? `Enr: ${user.enrollment}` : user.role === 'Faculty' ? `ID: ${user.facultyId}` : `Admin: ${user.adminId}`)
                    : displayUser.enrollment}
                </p>
              </div>
            </div>
          </div>
        </header>

        {/* Page Content */}
        <div className="p-6 flex-1 overflow-auto">
          {children}
        </div>
      </main>

      {/* Profile Edit Modal */}
      {isProfileOpen && user && (
        <div className="fixed inset-0 bg-black/50 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-white dark:bg-gray-800 rounded-2xl shadow-2xl max-w-md w-full overflow-hidden border border-gray-200 dark:border-gray-700">
            <div className="flex justify-between items-center p-6 border-b border-gray-200 dark:border-gray-700">
              <h3 className="text-xl font-bold">Edit Profile</h3>
              <button onClick={() => setIsProfileOpen(false)} className="text-gray-500 hover:text-gray-700 dark:hover:text-gray-300">
                <X className="w-6 h-6" />
              </button>
            </div>
            <div className="p-6">
              <form onSubmit={handleUpdateProfile} className="space-y-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">Name</label>
                  <input name="name" defaultValue={user.name} required className="w-full rounded-lg border-gray-300 dark:border-gray-600 bg-gray-50 dark:bg-gray-700 dark:text-white py-2 px-3 outline-none focus:ring-2 focus:ring-blue-500 border" />
                </div>
                
                {user.role === 'Student' && (
                  <>
                    <div className="grid grid-cols-2 gap-4">
                      <div>
                        <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">Enrollment</label>
                        <input name="enrollment" defaultValue={user.enrollment} required className="w-full rounded-lg border-gray-300 dark:border-gray-600 bg-gray-50 dark:bg-gray-700 dark:text-white py-2 px-3 outline-none focus:ring-2 focus:ring-blue-500 border" />
                      </div>
                      <div>
                        <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">Roll No</label>
                        <input name="rollNo" defaultValue={user.rollNo} required className="w-full rounded-lg border-gray-300 dark:border-gray-600 bg-gray-50 dark:bg-gray-700 dark:text-white py-2 px-3 outline-none focus:ring-2 focus:ring-blue-500 border" />
                      </div>
                    </div>
                    <div className="grid grid-cols-2 gap-4">
                      <div>
                        <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">Semester</label>
                        <input name="semester" defaultValue={user.semester} required className="w-full rounded-lg border-gray-300 dark:border-gray-600 bg-gray-50 dark:bg-gray-700 dark:text-white py-2 px-3 outline-none focus:ring-2 focus:ring-blue-500 border" />
                      </div>
                      <div>
                        <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">Division</label>
                        <input name="division" defaultValue={user.division} required className="w-full rounded-lg border-gray-300 dark:border-gray-600 bg-gray-50 dark:bg-gray-700 dark:text-white py-2 px-3 outline-none focus:ring-2 focus:ring-blue-500 border" />
                      </div>
                    </div>
                  </>
                )}

                {user.role === 'Faculty' && (
                  <>
                    <div className="grid grid-cols-2 gap-4">
                      <div>
                        <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">Faculty ID</label>
                        <input name="facultyId" defaultValue={user.facultyId} required className="w-full rounded-lg border-gray-300 dark:border-gray-600 bg-gray-50 dark:bg-gray-700 dark:text-white py-2 px-3 outline-none focus:ring-2 focus:ring-purple-500 border" />
                      </div>
                      <div>
                        <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">Department</label>
                        <select name="department" defaultValue={user.department} className="w-full rounded-lg border-gray-300 dark:border-gray-600 bg-gray-50 dark:bg-gray-700 dark:text-white py-2 px-3 outline-none focus:ring-2 focus:ring-purple-500 border">
                          <option>Computer Science</option>
                          <option>Information Tech</option>
                          <option>Mechanical</option>
                        </select>
                      </div>
                    </div>
                    <div>
                      <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">Subjects (Comma separated)</label>
                      <input name="subjects" defaultValue={user.subjects?.join(', ')} required className="w-full rounded-lg border-gray-300 dark:border-gray-600 bg-gray-50 dark:bg-gray-700 dark:text-white py-2 px-3 outline-none focus:ring-2 focus:ring-purple-500 border" />
                    </div>
                  </>
                )}

                {user.role === 'Admin' && (
                  <>
                    <div className="grid grid-cols-2 gap-4">
                      <div>
                        <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">Admin ID</label>
                        <input name="adminId" defaultValue={user.adminId} required className="w-full rounded-lg border-gray-300 dark:border-gray-600 bg-gray-50 dark:bg-gray-700 dark:text-white py-2 px-3 outline-none focus:ring-2 focus:ring-red-500 border" />
                      </div>
                      <div>
                        <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">Department</label>
                        <select name="department" defaultValue={user.department} className="w-full rounded-lg border-gray-300 dark:border-gray-600 bg-gray-50 dark:bg-gray-700 dark:text-white py-2 px-3 outline-none focus:ring-2 focus:ring-red-500 border">
                          <option>Central Administration</option>
                          <option>IT Support</option>
                          <option>Academic Head</option>
                        </select>
                      </div>
                    </div>
                  </>
                )}

                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">Mobile</label>
                    <input name="mobile" defaultValue={user.mobile} required className="w-full rounded-lg border-gray-300 dark:border-gray-600 bg-gray-50 dark:bg-gray-700 dark:text-white py-2 px-3 outline-none focus:ring-2 focus:ring-blue-500 border" />
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">Email</label>
                    <input name="email" defaultValue={user.email} required className="w-full rounded-lg border-gray-300 dark:border-gray-600 bg-gray-50 dark:bg-gray-700 dark:text-white py-2 px-3 outline-none focus:ring-2 focus:ring-blue-500 border" />
                  </div>
                </div>
                <div className="pt-4 flex justify-end gap-3">
                  <button type="button" onClick={() => setIsProfileOpen(false)} className="px-4 py-2 text-gray-600 hover:text-gray-800 font-medium">Cancel</button>
                  <button type="submit" className="px-6 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 font-medium">Save Changes</button>
                </div>
              </form>
            </div>
          </div>
        </div>
      )}

    </div>
  );
};

export default Layout;
