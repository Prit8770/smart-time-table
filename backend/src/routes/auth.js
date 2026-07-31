"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const express_1 = require("express");
const router = (0, express_1.Router)();
// Mock endpoints for now. To be implemented with Prisma later.
router.post('/login', (req, res) => {
    // Logic will be added in controllers
    res.json({ token: 'mock-token', role: 'ADMIN' });
});
router.post('/register', (req, res) => {
    res.json({ message: 'User registered' });
});
exports.default = router;
//# sourceMappingURL=auth.js.map