import { BASICS_COMMANDS } from './basics';
import { BRANCHING_COMMANDS } from './branching';
import { COLLABORATION_COMMANDS } from './collaboration';
import { COMMITS_COMMANDS } from './commits';
import { FILES_COMMANDS } from './files';
import { REMOTE_COMMANDS } from './remote';
import { UNDO_COMMANDS } from './undo';
import type { CategoryId, CommandGuide } from '../types';

export const ALL_COMMANDS: CommandGuide[] = [
  ...BASICS_COMMANDS,
  ...FILES_COMMANDS,
  ...COMMITS_COMMANDS,
  ...BRANCHING_COMMANDS,
  ...REMOTE_COMMANDS,
  ...UNDO_COMMANDS,
  ...COLLABORATION_COMMANDS,
];

export const COMMAND_BY_ID: Record<string, CommandGuide> = Object.fromEntries(
  ALL_COMMANDS.map((c) => [c.id, c]),
);

export function getCommandsForCategory(category: CategoryId): CommandGuide[] {
  return ALL_COMMANDS.filter((c) => c.category === category);
}
