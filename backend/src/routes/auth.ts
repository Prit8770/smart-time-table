import { Router } from 'express';

const router = Router();

// Mock endpoints for now. To be implemented with Prisma later.
router.post('/login', (req, res) => {
  // Logic will be added in controllers
  res.json({ token: 'mock-token', role: 'ADMIN' });
});

router.post('/register', (req, res) => {
  res.json({ message: 'User registered' });
});

export default router;
