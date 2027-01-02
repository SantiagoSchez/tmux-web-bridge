import type { FastifyInstance } from 'fastify';
import { boardMail, endTask } from '../../shared/board-messages.js';
import type { AgentConversation, MessageSender, ServerMessage } from '../../shared/types.js';
import type { AgentMessageStore } from './agent-store.js';
import type { TaskBoard } from './board.js';
import { GONE_TASK, panelOnly } from './task-replies.js';

// The messages between agents as the «Agentes» board shows them: those it is sent on /ws, and the
// whole conversation of a card, which the panel asks for when the owner opens it.

export function agentMailRoutes(app: FastifyInstance, { board, messages }: { board: Pick<TaskBoard, 'list'>; messages: Pick<AgentMessageStore, 'list'> }): void {
  app.get<{ Params: { id: string } }>('/api/tasks/:id/messages', panelOnly, async (req, reply): Promise<AgentConversation | void> => {
    const tasks = board.list;
    const { id } = req.params;
    if (!tasks.some((t) => t.id === id)) return reply.code(404).send({ error: GONE_TASK });
    // The message of an automation is of no card by its sender, and of its receiver's by `to`.
    const isCard = (end: MessageSender) => endTask(tasks, end)?.id === id;
    return { messages: messages.list.filter((m) => isCard(m.from) || isCard(m.to)).sort((a, b) => a.at - b.at || a.id - b.id) };
  });
}

/**
 * The messages of the board (ServerMessage `agentMail`): `current` for a panel that connects, and
 * `changed`, after a change of the store, which tells every panel only when the list is another.
 */
export function mailRelay(messages: Pick<AgentMessageStore, 'list'>, tell: (message: ServerMessage) => void) {
  const current = (): ServerMessage => ({ t: 'agentMail', list: boardMail(messages.list) });
  let told = JSON.stringify(current());
  return {
    current,
    changed(): void {
      const message = current();
      const json = JSON.stringify(message);
      // The store changes for the notices to the senders too.
      if (json === told) return;
      told = json;
      tell(message);
    },
  };
}
