import { Router, Request, Response } from 'express';
import { SchedulingEngine } from '../services/SchedulingEngine';

const router = Router();

router.post('/timetable', async (req: Request, res: Response) => {
  try {
    const { academicYearId } = req.body;
    
    if (!academicYearId) {
      return res.status(400).json({ error: 'academicYearId is required' });
    }

    const engine = new SchedulingEngine(academicYearId);
    const result = await engine.generateTimetable();
    
    // In a real app we might ask for confirmation before saving, but for now we auto-save
    await engine.saveToDatabase();
    
    res.json({
      success: true,
      message: 'Timetable generation complete.',
      stats: {
        scheduledLectures: result.scheduled.length,
        unresolvedConflicts: result.conflicts.length
      },
      conflicts: result.conflicts
    });

  } catch (error: any) {
    console.error("Engine Error:", error);
    res.status(500).json({ error: error.message || 'Internal Server Error' });
  }
});

export default router;
