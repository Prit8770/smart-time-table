import { Request, Response } from 'express';
import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

export const createCrudController = (modelName: keyof typeof prisma) => {
  // We need to assert types safely as PrismaClient index signature can be tricky
  const model = prisma[modelName] as any;

  return {
    getAll: async (req: Request, res: Response) => {
      try {
        const { skip = 0, take = 50, search, ...filters } = req.query;
        
        let whereClause = { ...filters };
        // Basic search capability if 'search' query param is provided
        if (search && typeof search === 'string') {
          whereClause = {
            ...whereClause,
            OR: [
              { name: { contains: search, mode: 'insensitive' } },
              { code: { contains: search, mode: 'insensitive' } }
            ]
          };
        }

        const [data, total] = await Promise.all([
          model.findMany({
            where: Object.keys(whereClause).length > 0 ? whereClause : undefined,
            skip: Number(skip),
            take: Number(take),
            orderBy: { id: 'desc' }
          }),
          model.count({
            where: Object.keys(whereClause).length > 0 ? whereClause : undefined
          })
        ]);
        
        res.json({ data, total, skip: Number(skip), take: Number(take) });
      } catch (error: any) {
        res.status(500).json({ error: error.message });
      }
    },

    getById: async (req: Request, res: Response) => {
      try {
        const data = await model.findUnique({ where: { id: req.params.id } });
        if (!data) return res.status(404).json({ error: 'Not found' });
        res.json(data);
      } catch (error: any) {
        res.status(500).json({ error: error.message });
      }
    },

    create: async (req: Request, res: Response) => {
      try {
        const data = await model.create({ data: req.body });
        res.status(201).json(data);
      } catch (error: any) {
        res.status(400).json({ error: error.message });
      }
    },

    update: async (req: Request, res: Response) => {
      try {
        const data = await model.update({
          where: { id: req.params.id },
          data: req.body
        });
        res.json(data);
      } catch (error: any) {
        res.status(400).json({ error: error.message });
      }
    },

    delete: async (req: Request, res: Response) => {
      try {
        await model.delete({ where: { id: req.params.id } });
        res.json({ success: true });
      } catch (error: any) {
        res.status(400).json({ error: error.message });
      }
    }
  };
};
