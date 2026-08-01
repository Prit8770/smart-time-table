import React, { useMemo } from 'react';
import Layout from '../components/Layout';
import { Calendar, MapPin, BookOpen, Users, AlertCircle, Clock } from 'lucide-react';
import { useAuth } from '../context/AuthContext';

const FacultyDashboard = () => {
  const { user } = useAuth();
  const sidebarItems = [
    { label: 'Weekly Schedule', icon: <Calendar className="w-5 h-5" />, path: '/faculty' },
  ];

  // The faculty's chosen subjects from context, defaulting to placeholders if none
  const facultySubjects = user?.subjects?.length 
    ? user.subjects 
    : ['Data Structures', 'Operating Systems'];

  // Generate a mock weekly schedule tailored to the faculty's subjects
  const weeklySchedule = useMemo(() => {
    const days = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
    const times = ['09:00 - 10:00', '10:00 - 11:00', '11:15 - 12:15', '13:00 - 15:00'];
    const rooms = ['Room 201', 'Room 203', 'Lab 1', 'Lab 2', 'Room 305'];
    
    const schedule: Record<string, any[]> = {};
    
    days.forEach(day => {
      schedule[day] = [];
      // Assign 1 to 3 random lectures per day
      const numLectures = Math.floor(Math.random() * 3) + 1; 
      
      let usedTimes = new Set<number>();
      for (let i = 0; i < numLectures; i++) {
        let timeIndex;
        do {
          timeIndex = Math.floor(Math.random() * times.length);
        } while (usedTimes.has(timeIndex));
        usedTimes.add(timeIndex);

        const isLab = times[timeIndex].includes('15:00'); // make longer slots practicals
        const subject = facultySubjects[Math.floor(Math.random() * facultySubjects.length)];
        
        schedule[day].push({
          id: `${day}-${i}`,
          time: times[timeIndex],
          room: isLab ? 'Computer Lab' : rooms[Math.floor(Math.random() * rooms.length)],
          semester: `Sem ${Math.floor(Math.random() * 4) * 2 + 1}`, // Sem 1, 3, 5, 7
          division: ['Div A', 'Div B', 'Div C'][Math.floor(Math.random() * 3)],
          subject: subject,
          type: isLab ? 'PRACTICAL' : 'THEORY',
          duration: isLab ? '2 hrs' : '1 hr',
          students: Math.floor(Math.random() * 30) + 30, // 30-60
          status: Math.random() > 0.9 ? 'Room Changed' : 'Scheduled',
          sortKey: timeIndex
        });
      }
      // Sort by time
      schedule[day].sort((a, b) => a.sortKey - b.sortKey);
    });
    
    return schedule;
  }, [facultySubjects]);

  return (
    <Layout 
      title="Faculty Dashboard" 
      role="Faculty" 
      sidebarItems={sidebarItems}
    >
      <div className="max-w-7xl mx-auto">
        <div className="flex justify-between items-center mb-6">
          <div>
            <h2 className="text-2xl font-bold text-gray-900 dark:text-white">Your Weekly Schedule</h2>
            <p className="text-sm text-gray-500 dark:text-gray-400 mt-1">
              Showing lectures for: <span className="font-semibold text-purple-600 dark:text-purple-400">{facultySubjects.join(', ')}</span>
            </p>
          </div>
          <div className="bg-blue-50 dark:bg-blue-900/20 text-blue-700 dark:text-blue-400 px-4 py-2 rounded-lg font-medium text-sm flex items-center gap-2 border border-blue-100 dark:border-blue-800">
            <AlertCircle className="w-4 h-4" />
            1 Update Received
          </div>
        </div>

        <div className="grid grid-cols-1 xl:grid-cols-2 gap-6">
          {Object.entries(weeklySchedule).map(([day, lectures]) => (
            <div key={day} className="bg-gray-50/50 dark:bg-gray-800/50 rounded-2xl p-6 border border-gray-100 dark:border-gray-700">
              <h3 className="text-xl font-bold text-gray-800 dark:text-gray-100 mb-4 flex items-center gap-2">
                <Calendar className="w-5 h-5 text-purple-600 dark:text-purple-400" />
                {day}
              </h3>
              
              {lectures.length === 0 ? (
                <div className="text-center py-8 text-gray-500 dark:text-gray-400 bg-white dark:bg-gray-800 rounded-xl border border-dashed border-gray-200 dark:border-gray-700">
                  No lectures scheduled
                </div>
              ) : (
                <div className="space-y-4 max-h-[400px] overflow-y-auto pr-1">
                  {lectures.map((lecture) => (
                    <div 
                      key={lecture.id} 
                      className={`p-5 rounded-xl border ${
                        lecture.status === 'Room Changed' 
                          ? 'bg-amber-50 dark:bg-amber-900/10 border-amber-200 dark:border-amber-800' 
                          : 'bg-white dark:bg-gray-800 border-gray-100 dark:border-gray-700 shadow-sm'
                      } transition-all hover:shadow-md hover:-translate-y-0.5`}
                    >
                      <div className="flex flex-col gap-4">
                        {/* Header: Subject & Time */}
                        <div className="flex justify-between items-start">
                          <div>
                            <div className="flex items-center gap-2 text-gray-900 dark:text-white mb-1">
                              <BookOpen className="w-5 h-5 text-purple-600 dark:text-purple-400" />
                              <span className="font-bold text-lg">{lecture.subject}</span>
                            </div>
                            <div className="flex gap-2 items-center">
                              <span className={`px-2 py-0.5 rounded text-[10px] font-bold uppercase tracking-wider ${
                                lecture.type === 'THEORY' ? 'bg-indigo-100 text-indigo-700 dark:bg-indigo-900/30 dark:text-indigo-400' : 'bg-purple-100 text-purple-700 dark:bg-purple-900/30 dark:text-purple-400'
                              }`}>
                                {lecture.type}
                              </span>
                              <span className="text-sm text-gray-500 dark:text-gray-400 font-medium">({lecture.duration})</span>
                            </div>
                          </div>
                          
                          <div className="text-right">
                            <div className="flex items-center gap-1.5 justify-end text-gray-900 dark:text-white mb-1">
                              <Clock className="w-4 h-4 text-purple-600 dark:text-purple-400" />
                              <span className="font-bold">{lecture.time}</span>
                            </div>
                            <span className={`inline-block px-2 py-0.5 rounded text-[10px] font-bold uppercase tracking-wider mt-1 ${
                              lecture.status === 'Scheduled'
                                ? 'bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-400' 
                                : 'bg-amber-100 text-amber-700 dark:bg-amber-900/30 dark:text-amber-400'
                            }`}>
                              {lecture.status}
                            </span>
                          </div>
                        </div>

                        {/* Divider */}
                        <div className="h-px w-full bg-gradient-to-r from-transparent via-gray-200 dark:via-gray-700 to-transparent"></div>

                        {/* Footer: Room & Class */}
                        <div className="flex justify-between items-center">
                          <div className="flex items-center gap-2 text-gray-700 dark:text-gray-300">
                            <MapPin className="w-4 h-4 text-gray-400" />
                            <span className="font-semibold">{lecture.room}</span>
                          </div>
                          
                          <div className="flex items-center gap-3 text-sm">
                            <div className="font-semibold text-gray-700 dark:text-gray-300">
                              {lecture.semester} • {lecture.division}
                            </div>
                            <div className="flex items-center gap-1.5 text-gray-500 dark:text-gray-400 bg-gray-100 dark:bg-gray-700/50 px-2 py-1 rounded-md">
                              <Users className="w-3.5 h-3.5" />
                              <span>{lecture.students}</span>
                            </div>
                          </div>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          ))}
        </div>
      </div>
    </Layout>
  );
};

export default FacultyDashboard;
