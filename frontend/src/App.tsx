import React from 'react';
import { BrowserRouter, Routes, Route } from 'react-router-dom';
import LandingPage from './pages/LandingPage';
import AdminDashboard from './pages/AdminDashboard';
import StudentDashboard from './pages/StudentDashboard';
import StudentAuth from './pages/StudentAuth';
import FacultyAuth from './pages/FacultyAuth';
import FacultyDashboard from './pages/FacultyDashboard';
import AdminAuth from './pages/AdminAuth';
import { AuthProvider } from './context/AuthContext';

function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <Routes>
          <Route path="/" element={<LandingPage />} />
          {/* Placeholder routes for the dashboards */}
          <Route path="/student/auth" element={<StudentAuth />} />
          <Route path="/student/*" element={<StudentDashboard />} />
          <Route path="/faculty/auth" element={<FacultyAuth />} />
          <Route path="/faculty/*" element={<FacultyDashboard />} />
          <Route path="/admin/auth" element={<AdminAuth />} />
          <Route path="/admin/*" element={<AdminDashboard />} />
        </Routes>
      </BrowserRouter>
    </AuthProvider>
  );
}

export default App;
