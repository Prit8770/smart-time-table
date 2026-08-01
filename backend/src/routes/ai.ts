/**
 * AI endpoints. See AI_INTEGRATION_PLAN.md §5.
 *
 * Only L2 (diagnose) is implemented, and its solver-verification loop is not
 * yet wired up — see DiagnosticService.ts. L0/L3/L4 are not built.
 */
import { Router, Request, Response } from 'express';
import { diagnose, SAMPLE_BUNDLE } from '../services/ai/DiagnosticService';
import { DiagnosticBundle } from '../services/ai/schemas';
import { AiError, aiConfig } from '../services/ai/provider';
import { loadDataset } from '../services/scheduling/dataset';
import { buildBundle } from '../services/ai/bundle';

const router = Router();

function handleAiError(err: unknown, res: Response) {
  if (err instanceof AiError) {
    const status =
      err.code === 'NOT_CONFIGURED' ? 500
      : err.code === 'AUTH' ? 401
      : err.code === 'NO_CREDITS' ? 402
      : err.code === 'RATE_LIMIT' ? 429
      : err.code === 'TIMEOUT' ? 504
      : 502;
    return res.status(status).json({ error: err.message, code: err.code });
  }
  console.error('[ai] unexpected error:', err);
  return res.status(500).json({
    error: err instanceof Error ? err.message : 'Internal Server Error',
    code: 'UNKNOWN',
  });
}

/** Config sanity check. Never returns the key itself. */
router.get('/status', (_req: Request, res: Response) => {
  res.json({
    configured: Boolean(aiConfig.apiKey),
    baseUrl: aiConfig.baseUrl,
    model: aiConfig.model,
    reasoningModel: aiConfig.reasoningModel,
    keyPreview: aiConfig.apiKey
      ? `...${aiConfig.apiKey.slice(-6)}`
      : null,
  });
});

/**
 * L2 — diagnose conflicts and propose repairs.
 *
 * POST body, in order of preference:
 *   { academicYearId }  -> loads the real dataset; proposals are SOLVER-VERIFIED
 *   { bundle: {...} }   -> explicit bundle; no verification (no dataset)
 *   {}                  -> SAMPLE_BUNDLE demo; no verification
 *
 * Optional: { useReasoningModel: true } to run the escalation model.
 */
router.post('/diagnose', async (req: Request, res: Response) => {
  try {
    const body = req.body ?? {};
    const useReasoningModel = Boolean(body.useReasoningModel);

    // Preferred path: verify against the real timetable.
    if (body.academicYearId) {
      const dataset = await loadDataset(String(body.academicYearId));
      if (dataset.divisions.length === 0) {
        return res.status(404).json({
          error: `No divisions found for academicYearId ${body.academicYearId}. ` +
            `Has the data been seeded?`,
        });
      }

      const { bundle, conflictCount } = buildBundle(dataset);
      if (conflictCount === 0) {
        return res.json({
          mode: 'live',
          conflictsBefore: 0,
          diagnosis: 'The timetable solves cleanly — there are no conflicts to repair.',
          proposals: [],
          rejected: [],
        });
      }

      const result = await diagnose(bundle, {
        useReasoningModel,
        dataset,
        conflictsBefore: conflictCount,
      });
      return res.json({ mode: 'live', bundle, ...result });
    }

    // Explicit bundle, or the sample demo. Neither can be verified: without a
    // Dataset there is nothing to re-run the solver against.
    const useSample = Object.keys(body).length === 0 || body.useSample;
    let bundle;
    if (useSample) {
      bundle = SAMPLE_BUNDLE;
    } else {
      const parsed = DiagnosticBundle.safeParse(body.bundle ?? body);
      if (!parsed.success) {
        return res.status(400).json({
          error: 'Invalid diagnostic bundle',
          issues: parsed.error.issues.map((i) => ({
            path: i.path.join('.'),
            message: i.message,
          })),
        });
      }
      bundle = parsed.data;
    }

    const result = await diagnose(bundle, { useReasoningModel });
    res.json({ mode: useSample ? 'sample' : 'bundle', ...result });
  } catch (err) {
    handleAiError(err, res);
  }
});

export default router;
