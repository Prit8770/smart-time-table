import React from 'react';
import Layout from '../components/Layout';
import { Calendar, Clock, MapPin } from 'lucide-react';

const StudentDashboard = () => {
  const sidebarItems = [
    { label: 'Today\'s Timetable', icon: <Clock className="w-5 h-5" />, path: '/student' },
    { label: 'Weekly View', icon: <Calendar className="w-5 h-5" />, path: '/student/weekly' },
  ];

  // Mock data for student
  const todaysLectures = [
    { id: 1, number: 'Lecture 1', time: '09:00 - 10:00', room: 'Room 203', status: 'Scheduled' },
    { id: 2, number: 'Lecture 2', time: '10:00 - 11:00', room: 'Lab 2', status: 'Scheduled' },
    { id: 3, number: 'Lecture 3', time: '11:15 - 12:15', room: '-', status: 'Cancelled' },
  ];

  return (
    <Layout 
      title="My Timetable" 
      role="Student" 
      sidebarItems={sidebarItems}
    >
      <div className="max-w-4xl mx-auto">
        <h2 className="text-2xl font-bold mb-6">Today's Schedule</h2>
        <div className="space-y-4 max-h-[450px] overflow-y-auto pr-1">
          {todaysLectures.map((lecture) => (
            <div 
              key={lecture.id} 
              className={`p-6 rounded-xl border ${
                lecture.status === 'Cancelled' 
                  ? 'bg-red-50 dark:bg-red-900/10 border-red-100 dark:border-red-800' 
                  : 'bg-white dark:bg-gray-800 border-gray-100 dark:border-gray-700 shadow-sm'
              } flex items-center justify-between transition-all hover:shadow-md`}
            >
              <div className="flex items-center gap-6">
                <div className="bg-blue-100 dark:bg-blue-900/50 w-16 h-16 flex flex-col items-center justify-center rounded-lg text-primary dark:text-blue-400">
                  <span className="text-xs font-semibold uppercase">Lec</span>
                  <span className="text-2xl font-bold">{lecture.id}</span>
                </div>
                <div>
                  <div className="flex items-center gap-2 text-gray-500 dark:text-gray-400 mb-1">
                    <Clock className="w-4 h-4" />
                    <span className="text-sm font-medium">{lecture.time}</span>
                  </div>
                  <div className="flex items-center gap-2 text-gray-900 dark:text-white">
                    <MapPin className="w-5 h-5 text-gray-400" />
                    <span className="font-semibold text-lg">{lecture.room}</span>
                  </div>
                </div>
              </div>
              
              <div className="text-right">
                <span className={`px-4 py-1.5 rounded-full text-sm font-semibold ${
                  lecture.status === 'Cancelled' 
                    ? 'bg-red-100 text-red-700 dark:bg-red-900/30 dark:text-red-400' 
                    : 'bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-400'
                }`}>
                  {lecture.status}
                </span>
              </div>
            </div>
          ))}
        </div>
      </div>
    </Layout>
  );
};

export default StudentDashboard;
