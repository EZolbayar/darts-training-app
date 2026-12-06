import { createContext, use, useEffect, useState, type ReactNode } from 'react';

import { BASIC_PROGRAM } from '@/data/program';
import { api } from '@/lib/api';
import { Keys, readJson, writeJson } from '@/lib/storage';
import type { Exercise, Stage, TrainingProgram } from '@/lib/types';

const KNOWN_KINDS = new Set(['routine', 'bull_rounds', 'target_sequence', 'visit_sequence', 'reflection']);

function isUsable(program: TrainingProgram | null | undefined): program is TrainingProgram {
  return (
    !!program &&
    program.id === BASIC_PROGRAM.id &&
    Array.isArray(program.stages) &&
    program.stages.every((s) => Array.isArray(s.exercises) && s.exercises.every((e) => KNOWN_KINDS.has(e.kind)))
  );
}

function initialProgram(): TrainingProgram {
  const cached = readJson<TrainingProgram>(Keys.program);
  return isUsable(cached) && cached.version >= BASIC_PROGRAM.version ? cached : BASIC_PROGRAM;
}

const ProgramContext = createContext<TrainingProgram>(BASIC_PROGRAM);

/** The bundled program, replaced by the server's when it is newer. */
export function ProgramProvider({ children }: { children: ReactNode }) {
  const [program, setProgram] = useState(initialProgram);

  useEffect(() => {
    api
      .currentProgram()
      .then((remote) => {
        if (isUsable(remote) && remote.version >= program.version) {
          writeJson(Keys.program, remote);
          setProgram(remote);
        }
      })
      .catch(() => {
        // Offline or no server: the bundled program is enough.
      });
    // Once per app start.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return <ProgramContext value={program}>{children}</ProgramContext>;
}

export function useProgram() {
  return use(ProgramContext);
}

export function allExercises(program: TrainingProgram): Exercise[] {
  return program.stages.flatMap((s) => s.exercises);
}

export function findExercise(program: TrainingProgram, id: string): Exercise | undefined {
  return allExercises(program).find((e) => e.id === id);
}

export function stageOf(program: TrainingProgram, exerciseId: string): Stage | undefined {
  return program.stages.find((s) => s.exercises.some((e) => e.id === exerciseId));
}
