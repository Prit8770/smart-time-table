import React from 'react';
import { Routes, Route, useNavigate } from 'react-router-dom';
import Layout from '../components/Layout';
import { 
  Building2, BookOpen, Users, CalendarDays, 
  DoorOpen, LayoutDashboard, Database,
  Settings, Clock, Briefcase, FileText, AlertTriangle, Sparkles
} from 'lucide-react';
import AdminSemesters from './AdminSemesters';
import AdminSubjects from './AdminSubjects';
import GenericCrudUI from './admin/GenericCrudUI';
import AiTimetableRepair from './admin/AiTimetableRepair';

const AdminDashboard = () => {
  const sidebarItems = [
    { label: 'Dashboard', icon: <LayoutDashboard className="w-5 h-5" />, path: '/admin' },
    { label: 'AI Timetable Repair', icon: <Sparkles className="w-5 h-5 text-purple-400" />, path: '/admin/ai-repair' },
    
    // Core Master Data
    { label: 'Semesters', icon: <CalendarDays className="w-5 h-5" />, path: '/admin/semesters' },
    
    // People
    { label: 'Faculty', icon: <Users className="w-5 h-5" />, path: '/admin/faculty' },
    
    // Academics
    { label: 'Divisions', icon: <Database className="w-5 h-5" />, path: '/admin/divisions' },
    { label: 'Batches', icon: <Users className="w-5 h-5" />, path: '/admin/batches' },
    { label: 'Lab Batches', icon: <Users className="w-5 h-5" />, path: '/admin/lab-batches' },
    { label: 'Subjects', icon: <BookOpen className="w-5 h-5" />, path: '/admin/subjects' },
    { label: 'Electives', icon: <BookOpen className="w-5 h-5" />, path: '/admin/electives' },
    
    // Allocation
    { label: 'Subject Alloc', icon: <Briefcase className="w-5 h-5" />, path: '/admin/subject-allocations' },
    { label: 'Faculty Workload', icon: <Briefcase className="w-5 h-5" />, path: '/admin/workload' },
    { label: 'Faculty Avail', icon: <Clock className="w-5 h-5" />, path: '/admin/availability' },
    
    // Infrastructure
    { label: 'Classrooms', icon: <DoorOpen className="w-5 h-5" />, path: '/admin/classrooms' },
    { label: 'Laboratories', icon: <DoorOpen className="w-5 h-5" />, path: '/admin/laboratories' },
    
    // Settings & Scheduling
    { label: 'Working Days', icon: <Settings className="w-5 h-5" />, path: '/admin/working-days' },
    { label: 'Time Slots', icon: <Clock className="w-5 h-5" />, path: '/admin/time-slots' },
    { label: 'Holidays', icon: <CalendarDays className="w-5 h-5" />, path: '/admin/holidays' },
  ];

  return (
    <Layout 
      title="Admin Dashboard" 
      role="Admin" 
      sidebarItems={sidebarItems}
    >
      <Routes>
        <Route path="/" element={<AdminHome />} />
        <Route path="/ai-repair" element={<AiTimetableRepair />} />
        
        {/* Customized Modules */}
        <Route path="/semesters" element={<AdminSemesters />} />
        <Route path="/subjects" element={<AdminSubjects />} />
        
        {/* Core Master Data */}
        
        {/* People */}
        <Route path="/faculty" element={<GenericCrudUI key="faculty" title="Faculty" description="Manage teaching staff profiles" columns={['Faculty ID', 'Name', 'Department', 'Mobile', 'Email']} />} />
        
        {/* Academics */}
        <Route path="/divisions" element={<GenericCrudUI key="divisions" title="Division" description="Manage class divisions" columns={['Name', 'Semester', 'Total Students (Strength)']} />} />
        <Route path="/batches" element={<GenericCrudUI key="batches" title="Batch" description="Manage theory batches" columns={['Name', 'Division', 'Strength']} />} />
        <Route path="/lab-batches" element={<GenericCrudUI key="labbatches" title="Lab Batch" description="Manage practical batches" columns={['Name', 'Division', 'Strength']} />} />
        <Route path="/electives" element={<GenericCrudUI key="electives" title="Elective Group" description="Manage elective subject pools" columns={['Name', 'Semester', 'Subjects']} />} />
        
        {/* Allocation */}
        <Route path="/subject-allocations" element={<GenericCrudUI key="allocations" title="Subject Allocation" description="Assign subjects to faculty" columns={['Faculty', 'Subject', 'Semester']} />} />
        <Route path="/workload" element={<GenericCrudUI key="workload" title="Faculty Workload" description="Manage lecture limits per faculty" columns={['Faculty', 'Daily Max', 'Weekly Max']} />} />
        <Route path="/availability" element={<GenericCrudUI key="availability" title="Faculty Availability" description="Manage timeslots when faculty are unavailable" columns={['Faculty', 'Day', 'Time Slot', 'Preference']} />} />
        
        {/* Infrastructure */}
        <Route path="/classrooms" element={<GenericCrudUI key="classrooms" title="Classroom" description="Manage theory rooms" columns={['Room Number', 'Capacity', 'Building']} />} />
        <Route path="/laboratories" element={<GenericCrudUI key="laboratories" title="Laboratory" description="Manage practical labs" columns={['Lab Name', 'Department', 'Capacity']} />} />
        
        {/* Settings */}
        <Route path="/working-days" element={<GenericCrudUI key="workingdays" title="Working Days" description="Configure active days of the week" columns={['Day', 'Status']} />} />
        <Route path="/time-slots" element={<GenericCrudUI key="timeslots" title="Time Slots" description="Configure lecture timings" columns={['Start Time', 'End Time', 'Is Break']} />} />
        <Route path="/holidays" element={<GenericCrudUI key="holidays" title="Holidays" description="Configure academic calendar holidays" columns={['Name', 'Date']} />} />
      </Routes>
    </Layout>
  );
};

const GraduationCapIcon = (props: any) => (
  <svg
    {...props}
    xmlns="http://www.w3.org/2000/svg"
    width="24"
    height="24"
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="2"
    strokeLinecap="round"
    strokeLinejoin="round"
  >
    <path d="M21.42 10.922a2 2 0 0 0-.019-3.838L12.83 4.3a2 2 0 0 0-1.66 0L2.6 7.08a2 2 0 0 0 0 3.84l8.57 3.571a2 2 0 0 0 1.66 0l8.59-3.569Z" />
    <path d="M22 10v6" />
    <path d="M6 12.5V16a6 3 0 0 0 12 0v-3.5" />
  </svg>
);

const AdminHome = () => {
  const navigate = useNavigate();
  return (
    <div className="space-y-8">
      {/* AI Assistant Banner */}
      <div className="bg-gradient-to-r from-indigo-600 via-purple-600 to-pink-600 rounded-2xl p-6 text-white shadow-xl flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 border border-white/10">
        <div>
          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/15 backdrop-blur-md text-xs font-bold text-purple-100 uppercase tracking-wider mb-2">
            <Sparkles className="w-3.5 h-3.5 animate-pulse text-purple-300" />
            New: Solver-Verified Engine
          </div>
          <h2 className="text-2xl font-bold flex items-center gap-2">
            AI Timetable Repair & Diagnostics
          </h2>
          <p className="text-indigo-100 mt-2 max-w-2xl text-sm leading-relaxed">
            Detect timetable conflicts, balance faculty workload constraints, and simulate solver-verified schedule repairs automatically without human delusion.
          </p>
        </div>
        <button 
          onClick={() => navigate('/admin/ai-repair')}
          className="bg-white text-indigo-700 px-6 py-3.5 rounded-xl font-extrabold shadow-lg hover:shadow-2xl transition-all hover:-translate-y-1 flex items-center gap-2 shrink-0 cursor-pointer"
        >
          <Sparkles className="w-5 h-5 text-purple-600" />
          Launch AI Engine
        </button>
      </div>

      <div>
        <h3 className="text-lg font-bold text-gray-900 dark:text-white mb-4">System Overview</h3>
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
          <StatCard title="Total Faculty" value="84" color="bg-emerald-500" icon={<Briefcase />} />
          <StatCard title="Total Departments" value="6" color="bg-indigo-500" icon={<Building2 />} />
          <StatCard title="Total Semesters" value="8" color="bg-purple-500" icon={<CalendarDays />} />
          <StatCard title="Total Divisions" value="24" color="bg-orange-500" icon={<Database />} />
          
          <StatCard title="Total Subjects" value="112" color="bg-cyan-500" icon={<BookOpen />} />
          <StatCard title="Total Rooms" value="32" color="bg-amber-500" icon={<DoorOpen />} />
          <StatCard title="Total Labs" value="14" color="bg-rose-500" icon={<DoorOpen />} />
          
          <StatCard title="Generated Timetables" value="3" color="bg-green-600" icon={<FileText />} />
          <StatCard title="Pending Conflicts" value="0" color="bg-red-500" icon={<AlertTriangle />} />
        </div>
      </div>
    </div>
  );
};

const StatCard = ({ title, value, color, icon }: { title: string, value: string, color: string, icon?: React.ReactNode }) => (
  <div className="bg-white dark:bg-gray-800 p-6 rounded-xl shadow-sm border border-gray-100 dark:border-gray-700 flex items-center gap-4 hover:shadow-md transition-shadow">
    <div className={`w-12 h-12 rounded-full flex items-center justify-center text-white ${color}`}>
      {icon || <Users className="w-6 h-6" />}
    </div>
    <div>
      <p className="text-gray-500 dark:text-gray-400 text-sm font-medium">{title}</p>
      <h3 className="text-2xl font-bold text-gray-900 dark:text-white">{value}</h3>
    </div>
  </div>
);

export default AdminDashboard;
