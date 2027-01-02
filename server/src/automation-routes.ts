import type { FastifyInstance, FastifyReply, FastifyRequest } from 'fastify';
import type { AutomationEnabledRequest } from '../../shared/types.js';
import { AutomationError, type Automations } from './automations.js';
import { panelOnly } from './task-replies.js';

// The routes of the automations, which the «Automatizaciones» tab and the palette of the panel use:
// a refusal of automations.ts is answered with its status and its text. All are the panel's alone:
// running one types into an agent for the owner.

const id = (req: FastifyRequest) => (req.params as { id: string }).id;

async function answer<T>(reply: FastifyReply, run: () => T | Promise<T>): Promise<T | FastifyReply> {
  try {
    return await run();
  } catch (err) {
    if (err instanceof AutomationError) return reply.code(err.status).send({ error: err.message });
    throw err;
  }
}

/** Registers them. `fill` completes the body of a POST with what its machine decides (its agent). */
export function automationRoutes(app: FastifyInstance, automations: Automations, fill: (body: unknown) => unknown): void {
  app.get('/api/automations', panelOnly, async () => automations.info);

  /** A new automation (no id) or a change to one. */
  app.post('/api/automations', panelOnly, (req, reply) => answer(reply, () => automations.upsert(fill(req.body))));

  /** Pause or resume, and nothing else: a device with an old form never writes the rest. */
  app.post('/api/automations/:id/enabled', panelOnly, async (req, reply) => {
    const { enabled } = (req.body ?? {}) as Partial<AutomationEnabledRequest>;
    if (typeof enabled !== 'boolean') return reply.code(400).send({ error: 'Petición inválida' });
    return answer(reply, () => automations.setEnabled(id(req), enabled));
  });

  app.post('/api/automations/:id/delete', panelOnly, (req, reply) =>
    answer(reply, () => {
      automations.remove(id(req));
      return { ok: true };
    }),
  );

  app.post('/api/automations/:id/run', panelOnly, (req, reply) => answer(reply, () => automations.runNow(id(req))));
}
