import React from 'react';
import { useNavigate } from 'react-router-dom';
import { 
  User, UserCog, GraduationCap, CalendarClock, 
  Sparkles, Zap, ShieldCheck, Clock, ArrowRight 
} from 'lucide-react';

const LandingPage = () => {
  const navigate = useNavigate();

  return (
    <div className="min-h-screen bg-white dark:bg-gray-900 font-sans selection:bg-blue-500 selection:text-white">
      {/* Navbar */}
      <nav className="fixed w-full z-50 top-0 transition-all duration-300 bg-white/70 dark:bg-gray-900/70 backdrop-blur-lg border-b border-gray-200 dark:border-gray-800">
        <div className="max-w-7xl mx-auto px-6 h-20 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="bg-primary p-2 rounded-xl">
              <CalendarClock className="w-6 h-6 text-white" />
            </div>
            <span className="text-2xl font-black tracking-tight text-gray-900 dark:text-white">
              Smart<span className="text-primary">Time</span>
            </span>
          </div>
          <div className="hidden md:flex items-center gap-8">
            <a href="#features" className="text-sm font-semibold text-gray-600 hover:text-primary dark:text-gray-300 transition-colors">Features</a>
            <a href="#portals" className="text-sm font-semibold text-gray-600 hover:text-primary dark:text-gray-300 transition-colors">Portals</a>
            <button 
              onClick={() => document.getElementById('portals')?.scrollIntoView({ behavior: 'smooth' })}
              className="bg-primary hover:bg-primary-dark text-white px-6 py-2.5 rounded-full font-semibold transition-all shadow-lg shadow-blue-500/30 hover:shadow-blue-500/50"
            >
              Get Started
            </button>
          </div>
        </div>
      </nav>

      {/* Hero Section */}
      <section className="relative pt-32 pb-20 lg:pt-48 lg:pb-32 overflow-hidden">
        {/* Background Gradients */}
        <div className="absolute top-0 left-1/2 -translate-x-1/2 w-full h-full max-w-7xl">
          <div className="absolute top-20 left-10 w-72 h-72 bg-blue-400/30 rounded-full mix-blend-multiply filter blur-3xl opacity-70 animate-blob"></div>
          <div className="absolute top-20 right-10 w-72 h-72 bg-purple-400/30 rounded-full mix-blend-multiply filter blur-3xl opacity-70 animate-blob animation-delay-2000"></div>
          <div className="absolute -bottom-8 left-1/2 w-72 h-72 bg-indigo-400/30 rounded-full mix-blend-multiply filter blur-3xl opacity-70 animate-blob animation-delay-4000"></div>
        </div>

        <div className="relative max-w-7xl mx-auto px-6 text-center">
          <div className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-blue-50 dark:bg-blue-900/30 border border-blue-100 dark:border-blue-800 text-primary dark:text-blue-400 mb-8 font-semibold text-sm">
            <Sparkles className="w-4 h-4" />
            <span>AI-Powered Scheduling Engine v1.0</span>
          </div>
          
          <h1 className="text-5xl md:text-7xl font-extrabold text-gray-900 dark:text-white tracking-tight mb-8 leading-tight">
            The Future of <br className="hidden md:block" />
            <span className="text-transparent bg-clip-text bg-gradient-to-r from-blue-600 to-purple-600">
              Campus Management
            </span>
          </h1>
          
          <p className="text-xl md:text-2xl text-gray-600 dark:text-gray-300 max-w-3xl mx-auto mb-12 leading-relaxed">
            Eliminate scheduling conflicts automatically. SmartTime uses advanced constraints algorithms to generate perfect timetables for students and faculty in seconds.
          </p>

          <div className="flex flex-col sm:flex-row items-center justify-center gap-4">
            <button 
              onClick={() => document.getElementById('portals')?.scrollIntoView({ behavior: 'smooth' })}
              className="w-full sm:w-auto px-8 py-4 bg-gray-900 dark:bg-white text-white dark:text-gray-900 rounded-2xl font-bold text-lg hover:scale-105 transition-transform flex items-center justify-center gap-2 shadow-xl"
            >
              Access Portals
              <ArrowRight className="w-5 h-5" />
            </button>
          </div>
        </div>
      </section>

      {/* Login Portals Section */}
      <section id="portals" className="py-24 bg-gray-50 dark:bg-gray-800/50">
        <div className="max-w-7xl mx-auto px-6">
          <div className="text-center mb-16">
            <h2 className="text-4xl font-bold text-gray-900 dark:text-white mb-4">Choose Your Portal</h2>
            <p className="text-gray-600 dark:text-gray-400 text-lg">Secure access customized for your role.</p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
            
            {/* Student Portal */}
            <div 
              onClick={() => navigate('/student/auth')}
              className="group cursor-pointer bg-white dark:bg-gray-800 rounded-3xl p-8 shadow-lg hover:shadow-2xl border border-gray-100 dark:border-gray-700 transition-all duration-300 hover:-translate-y-2 relative overflow-hidden"
            >
              <div className="absolute top-0 right-0 w-32 h-32 bg-gradient-to-br from-blue-100 to-transparent dark:from-blue-900/30 rounded-bl-full -mr-8 -mt-8 transition-transform group-hover:scale-110"></div>
              <div className="w-16 h-16 bg-blue-50 dark:bg-blue-900/40 rounded-2xl flex items-center justify-center mb-8 relative z-10 text-blue-600 dark:text-blue-400 group-hover:bg-blue-600 group-hover:text-white transition-colors">
                <GraduationCap className="w-8 h-8" />
              </div>
              <h3 className="text-2xl font-bold text-gray-900 dark:text-white mb-3 relative z-10">Student</h3>
              <p className="text-gray-600 dark:text-gray-400 relative z-10 mb-6">
                View your daily classes and room allocations blindly without distractions.
              </p>
              <div className="flex items-center text-blue-600 dark:text-blue-400 font-semibold group-hover:gap-2 transition-all">
                Login <ArrowRight className="w-4 h-4 ml-1" />
              </div>
            </div>

            {/* Faculty Portal */}
            <div 
              onClick={() => navigate('/faculty/auth')}
              className="group cursor-pointer bg-white dark:bg-gray-800 rounded-3xl p-8 shadow-lg hover:shadow-2xl border border-gray-100 dark:border-gray-700 transition-all duration-300 hover:-translate-y-2 relative overflow-hidden"
            >
              <div className="absolute top-0 right-0 w-32 h-32 bg-gradient-to-br from-purple-100 to-transparent dark:from-purple-900/30 rounded-bl-full -mr-8 -mt-8 transition-transform group-hover:scale-110"></div>
              <div className="w-16 h-16 bg-purple-50 dark:bg-purple-900/40 rounded-2xl flex items-center justify-center mb-8 relative z-10 text-purple-600 dark:text-purple-400 group-hover:bg-purple-600 group-hover:text-white transition-colors">
                <User className="w-8 h-8" />
              </div>
              <h3 className="text-2xl font-bold text-gray-900 dark:text-white mb-3 relative z-10">Faculty</h3>
              <p className="text-gray-600 dark:text-gray-400 relative z-10 mb-6">
                Access your complete teaching schedule, subjects, and real-time updates.
              </p>
              <div className="flex items-center text-purple-600 dark:text-purple-400 font-semibold group-hover:gap-2 transition-all">
                Login <ArrowRight className="w-4 h-4 ml-1" />
              </div>
            </div>

            {/* Admin Portal */}
            <div 
              onClick={() => navigate('/admin/auth')}
              className="group cursor-pointer bg-gray-900 dark:bg-gray-700 rounded-3xl p-8 shadow-lg hover:shadow-2xl border border-gray-800 dark:border-gray-600 transition-all duration-300 hover:-translate-y-2 relative overflow-hidden"
            >
              <div className="absolute top-0 right-0 w-32 h-32 bg-gradient-to-br from-gray-800 to-transparent dark:from-gray-600/30 rounded-bl-full -mr-8 -mt-8 transition-transform group-hover:scale-110"></div>
              <div className="w-16 h-16 bg-gray-800 dark:bg-gray-800 rounded-2xl flex items-center justify-center mb-8 relative z-10 text-gray-300 group-hover:bg-white group-hover:text-gray-900 transition-colors">
                <ShieldCheck className="w-8 h-8" />
              </div>
              <h3 className="text-2xl font-bold text-white mb-3 relative z-10">Administrator</h3>
              <p className="text-gray-400 relative z-10 mb-6">
                Manage master data, monitor analytics, and trigger AI rescheduling.
              </p>
              <div className="flex items-center text-gray-300 font-semibold group-hover:gap-2 transition-all">
                Login <ArrowRight className="w-4 h-4 ml-1" />
              </div>
            </div>

          </div>
        </div>
      </section>

      {/* Features Section */}
      <section id="features" className="py-24">
        <div className="max-w-7xl mx-auto px-6">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-16 items-center">
            <div>
              <h2 className="text-4xl font-bold text-gray-900 dark:text-white mb-6">
                Intelligent Scheduling at its Core
              </h2>
              <p className="text-lg text-gray-600 dark:text-gray-400 mb-8">
                Gone are the days of manual whiteboard planning and spreadsheet conflicts. Our system dynamically maps faculty, rooms, and labs.
              </p>
              
              <div className="space-y-6">
                <FeatureItem 
                  icon={<Zap className="w-6 h-6 text-yellow-500" />}
                  title="Auto-Conflict Resolution"
                  desc="Prevents double-booking of rooms, labs, and professors entirely."
                />
                <FeatureItem 
                  icon={<ShieldCheck className="w-6 h-6 text-green-500" />}
                  title="Real-Time Rebalancing"
                  desc="If a faculty member is marked absent, the entire schedule adjusts intelligently."
                />
                <FeatureItem 
                  icon={<Clock className="w-6 h-6 text-blue-500" />}
                  title="Theory vs Practical Awareness"
                  desc="Automatically assigns Labs for practicals and Classrooms for theory sessions."
                />
              </div>
            </div>
            
            <div className="relative">
              <div className="absolute inset-0 bg-gradient-to-tr from-blue-500 to-purple-500 rounded-3xl blur-2xl opacity-20"></div>
              <div className="relative bg-white dark:bg-gray-800 p-8 rounded-3xl shadow-xl border border-gray-100 dark:border-gray-700">
                <div className="flex items-center justify-between mb-6 pb-6 border-b border-gray-100 dark:border-gray-700">
                  <div className="flex items-center gap-3">
                    <div className="w-3 h-3 rounded-full bg-red-400"></div>
                    <div className="w-3 h-3 rounded-full bg-amber-400"></div>
                    <div className="w-3 h-3 rounded-full bg-green-400"></div>
                  </div>
                  <div className="text-sm font-medium text-gray-500">System Log</div>
                </div>
                <div className="space-y-4 font-mono text-sm">
                  <div className="flex text-gray-600 dark:text-gray-400"><span className="text-blue-500 mr-2">→</span> Analyzing constraints...</div>
                  <div className="flex text-gray-600 dark:text-gray-400"><span className="text-blue-500 mr-2">→</span> 84 Faculty profiles mapped.</div>
                  <div className="flex text-gray-600 dark:text-gray-400"><span className="text-blue-500 mr-2">→</span> 32 Rooms / 12 Labs validated.</div>
                  <div className="flex text-green-500 font-semibold"><span className="mr-2">✓</span> Timetable generated. 0 Conflicts.</div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>
      
      {/* Footer */}
      <footer className="border-t border-gray-200 dark:border-gray-800 bg-white dark:bg-gray-900">
        <div className="max-w-7xl mx-auto px-6 py-12 text-center">
          <p className="text-gray-500 font-medium">
            © 2026 SmartTime. Built for modern education.
          </p>
        </div>
      </footer>

      {/* Global Animation Styles */}
      <style>{`
        @keyframes blob {
          0% { transform: translate(0px, 0px) scale(1); }
          33% { transform: translate(30px, -50px) scale(1.1); }
          66% { transform: translate(-20px, 20px) scale(0.9); }
          100% { transform: translate(0px, 0px) scale(1); }
        }
        .animate-blob {
          animation: blob 7s infinite;
        }
        .animation-delay-2000 {
          animation-delay: 2s;
        }
        .animation-delay-4000 {
          animation-delay: 4s;
        }
      `}</style>
    </div>
  );
};

const FeatureItem = ({ icon, title, desc }: { icon: React.ReactNode, title: string, desc: string }) => (
  <div className="flex items-start gap-4">
    <div className="bg-gray-100 dark:bg-gray-800 p-3 rounded-xl border border-gray-200 dark:border-gray-700">
      {icon}
    </div>
    <div>
      <h4 className="text-lg font-bold text-gray-900 dark:text-white mb-1">{title}</h4>
      <p className="text-gray-600 dark:text-gray-400">{desc}</p>
    </div>
  </div>
);

export default LandingPage;
