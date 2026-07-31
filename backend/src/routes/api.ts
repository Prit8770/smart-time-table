import { Router } from 'express';
import { createCrudController } from '../controllers/crudFactory';

const router = Router();

// Master Data Models mapped to their route segments
const models = [
  { path: 'departments', model: 'department' },
  { path: 'semesters', model: 'semester' },
  { path: 'divisions', model: 'division' },
  { path: 'faculties', model: 'faculty' },
  { path: 'students', model: 'student' },
  { path: 'subjects', model: 'subject' },
  { path: 'rooms', model: 'room' },
  { path: 'buildings', model: 'building' },
  { path: 'working-days', model: 'workingDay' },
  { path: 'time-slots', model: 'timeSlot' },
  { path: 'academic-years', model: 'academicYear' },
  { path: 'holidays', model: 'holiday' },
  { path: 'faculty-availability', model: 'facultyAvailability' },
  { path: 'batches', model: 'batch' },
  { path: 'lab-batches', model: 'labBatch' },
  { path: 'elective-groups', model: 'electiveGroup' },
  { path: 'faculty-subjects', model: 'facultySubject' },
  { path: 'conflicts', model: 'timetableConflict' }
];

// Mount basic CRUD routes for all models dynamically
models.forEach(({ path, model }) => {
  const controller = createCrudController(model as any);
  
  router.get(`/${path}`, controller.getAll);
  router.get(`/${path}/:id`, controller.getById);
  router.post(`/${path}`, controller.create);
  router.put(`/${path}/:id`, controller.update);
  router.delete(`/${path}/:id`, controller.delete);
});

export default router;
