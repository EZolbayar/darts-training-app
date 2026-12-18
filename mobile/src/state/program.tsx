import { createContext, use, useEffect, useState, type ReactNode } from 'react';

import { BUNDLED_PROGRAMS } from '@/data/program';
import { api } from '@/lib/api';
import { Keys, readJson, writeJson } from '@/lib/storage';
import type { Exercise, Stage, TrainingProgram } from '@/lib/types';

const KNOWN_KINDS = new Set<Exercise['kind']>([
  'routine',
  'bull_rounds',
  'target_sequence',
  'visit_sequence',
  'checkout',
  'setup_doubles',
  'reflection',
]);

/** A program from the cache or the server that can replace `current`: same id, not older, every exercise known. */
function canReplace(program: TrainingProgram | null | undefined, current: TrainingProgram): program is TrainingProgram {
  return (
    !!program &&
    program.id === current.id &&
    program.version >= current.version &&
    Array.isArray(program.stages) &&
    program.stages.every((s) => Array.isArray(s.exercises) && s.exercises.every((e) => KNOWN_KINDS.has(e.kind)))
  );
}

function initialPrograms(): TrainingProgram[] {
  const cached = readJson<Record<string, TrainingProgram>>(Keys.programs) ?? {};
  return BUNDLED_PROGRAMS.map((bundled) => (canReplace(cached[bundled.id], bundled) ? cached[bundled.id] : bundled));
}

const ProgramsContext = createContext<TrainingProgram[]>(BUNDLED_PROGRAMS);

/** The bundled programs, each replaced by the server's copy when that is newer. */
export function ProgramsProvider({ children }: { children: ReactNode }) {
  const [programs, setPrograms] = useState(initialPrograms);

  useEffect(() => {
    api
      .programs()
      .then((remote) => {
        if (!Array.isArray(remote)) return;
        const next = programs.map((current) => {
          const update = remote.find((p) => p?.id === current.id);
          return canReplace(update, current) ? update : current;
        });
        writeJson(Keys.programs, Object.fromEntries(next.map((p) => [p.id, p])));
        setPrograms(next);
      })
      .catch(() => {
        // Offline or no server: the bundled programs are enough.
      });
    // Once per app start.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return <ProgramsContext value={programs}>{children}</ProgramsContext>;
}

/** Every program, in the order the app lists them. */
export function usePrograms() {
  return use(ProgramsContext);
}

export function findProgram(programs: TrainingProgram[], id: string | undefined): TrainingProgram | undefined {
  return programs.find((p) => p.id === id);
}

export function allExercises(program: TrainingProgram): Exercise[] {
  return program.stages.flatMap((s) => s.exercises);
}

export function findExercise(program: TrainingProgram, id: string): Exercise | undefined {
  return allExercises(program).find((e) => e.id === id);
}

/** An exercise by id in any program: ids are unique across programs. */
export function findAnyExercise(programs: TrainingProgram[], id: string): Exercise | undefined {
  for (const program of programs) {
    const exercise = findExercise(program, id);
    if (exercise) return exercise;
  }
  return undefined;
}

export function stageOf(program: TrainingProgram, exerciseId: string): Stage | undefined {
  return program.stages.find((s) => s.exercises.some((e) => e.id === exerciseId));
}
