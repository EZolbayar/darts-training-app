import type { Exercise, TrainingProgram } from './program.types.js';

const oneToTwenty = Array.from({ length: 20 }, (_, i) => i + 1);

/**
 * The first training program. The mobile app bundles a copy
 * (mobile/src/data/program.ts) so it works offline; keep the two in step.
 */
export const BASIC_PROGRAM: TrainingProgram = {
  id: 'basic-v1',
  // 2: around the clock became visits of three darts with a miss limit that restarts the run.
  version: 2,
  title: 'Үндсэн бэлтгэл',
  description: 'Бие халаалт, нарийвчлалын дасгалууд, дүгнэлт: нийт 75 минутын бэлтгэл.',
  totalMinutes: 75,
  stages: [
    {
      id: 'warmup',
      order: 1,
      title: 'I үе шат',
      subtitle: 'Бие халаалт ба сунгалт',
      durationMin: 15,
      exercises: [
        {
          id: 'wrist-stretch',
          kind: 'routine',
          title: 'Бугуй ба сарвууны сунгалт',
          durationSec: 120,
          description:
            'Гараа урагш сайн сунгаад алгаа гадагш харуулан хуруугаа өөр рүүгээ татаж 10-15 секунд барина. Хоёр гараараа ээлжилж хийнэ. Мөн бугуйгаа цагийн зүүний дагуу болон эсрэг чиглэлд 10 удаа эргүүлнэ.',
          steps: [
            'Баруун гараа урагш сунгаж, хуруугаа өөр рүүгээ 10-15 секунд татна',
            'Зүүн гараар давтана',
            'Бугуйгаа цагийн зүүний дагуу 10 удаа эргүүлнэ',
            'Цагийн зүүний эсрэг 10 удаа эргүүлнэ',
          ],
        },
        {
          id: 'shoulder-stretch',
          kind: 'routine',
          title: 'Мөр ба гарын сунгалт',
          durationSec: 180,
          description:
            'Баруун гараа зүүн мөрөн дээгүүрээ зүүн тийш сайн сунгаж, зүүн гараараа тохой хэсгээс нь барин өөр рүүгээ зөөлөн татаж мөрөө сунгана (гар тус бүрт 15 секунд).',
          steps: ['Баруун гар: 15 секунд', 'Зүүн гар: 15 секунд', 'Хоёр гараар 2-3 удаа давтана'],
        },
        {
          id: 'neck-back-stretch',
          kind: 'routine',
          title: 'Хүзүү ба нурууны сунгалт',
          durationSec: 180,
          description:
            'Хүзүүгээ баруун, зүүн, урд, хойд тал руу зөөлөн эргүүлж суллана. Нуруу болон их биеэ зөөлөн эргүүлж халаана.',
        },
        {
          id: 'light-throwing',
          kind: 'routine',
          title: 'Хөнгөн шидэлтийн дасгал',
          durationSec: 420,
          description:
            'Самбар дээр шууд бай онох гэж яаралгүйгээр зөв байрлалаа олж, гараа суллах зорилгоор ойролцоогоор 20-30 удаа сул сум шидэж гартаа мэдрэмж оруулна.',
        },
      ],
    },
    {
      id: 'precision',
      order: 2,
      title: 'II үе шат',
      subtitle: 'Нарийвчлалын үндсэн дасгалууд',
      durationMin: 45,
      exercises: [
        {
          id: 'bull-90',
          kind: 'bull_rounds',
          title: 'Бухын нүд рүү 90 сум шидэх',
          durationSec: 1200,
          description: '3 сумаар нэг оролдлого хийж, 30 оролдлогоор нийт 90 сум бухын нүд рүү шиднэ.',
          goal: '3 сум тутмын 1 нь буюу нийт 90 сумаас 30 сум нь бухын нүдэнд онох.',
          config: { rounds: 30, dartsPerRound: 3, minHitsPerRound: 1, goalHits: 30 },
        },
        {
          id: 'around-the-clock',
          kind: 'visit_sequence',
          title: 'Сектор тойрох дасгал',
          durationSec: 900,
          description:
            '1-ээс 20 хүртэлх секторуудыг дарааллаар нь онох. Сектор бүр рүү 3 сум шидэж, сум бүрийг оносон эсвэл алдсан гэж тэмдэглэнэ. Сектор бүрийн аль ч хэсэг (гадна/дотор, давхар, гурвалсан) тооцогдоно. 3 сум бүгд оновол дараагийн сектор руу шилжинэ, алдвал тэр секторыг дахин шиднэ. Алдаа тохируулсан лимитэд хүрвэл 1-ээс дахин эхэлнэ.',
          goal: 'Сектор бүрийг 3 сумаар 3 онож, 1-ээс 20 хүртэл гүйцээх.',
          config: { targets: oneToTwenty, ring: 'any', dartsPerVisit: 3, missLimit: { default: 5, min: 1, max: 20 } },
        },
        {
          id: 'doubles-around',
          kind: 'target_sequence',
          title: '2-ын үржвэрүүдийг тойрох дасгал',
          durationSec: 600,
          description:
            'Double 1, Double 2 ... Double 20 гэсэн дарааллаар 2-ын үржвэрийн цагираг дээр онож тойрно.',
          goal: 'Цэвэр буюу ямар ч сумны хачиргүйгээр 1-ээс 20 хүртэлх тоонуудын 2-ын үржвэрүүдийг дарааллаар тойрч дуусгах.',
          config: { targets: oneToTwenty, ring: 'double' },
        },
      ],
    },
    {
      id: 'cooldown',
      order: 3,
      title: 'III үе шат',
      subtitle: 'Дүгнэлт ба тайвшрах сунгалт',
      durationMin: 15,
      exercises: [
        {
          id: 'reflection',
          kind: 'reflection',
          title: 'Сэтгэл зүй ба үр дүнгийн анализ',
          durationSec: 300,
          description:
            'Өнөөдрийн бэлтгэлээр аль дасгал дээр илүү алдаа гарсныг тэмдэглэж, дараагийн удаа юунд анхаарахаа бодох.',
        },
        {
          id: 'cooldown-stretch',
          kind: 'routine',
          title: 'Тайвшруулах сунгалт',
          durationSec: 600,
          description:
            'I үе шатанд хийсэн бугуй, мөрний сунгалтуудаа давтаж, ачаалал авсан булчингуудаа амрааж суллана.',
        },
      ],
    },
  ],
};

/** Checkout practice: 61 and up, three darts a total, finishing on a double. */
export const CHECKOUT_PROGRAM: TrainingProgram = {
  id: 'checkout-v1',
  version: 1,
  title: 'Гарааны бэлтгэл',
  description: '61-ээс сонгосон тоо хүртэл (170 хүртэл) тоо бүрийг 3 сумаар, double-аар дуусгах дасгал.',
  totalMinutes: 30,
  stages: [
    {
      id: 'checkouts',
      order: 1,
      title: 'Гараа',
      subtitle: '61-ээс 170 хүртэл',
      durationMin: 30,
      exercises: [
        {
          id: 'checkout-61',
          kind: 'checkout',
          title: '61-ээс дээш гараа',
          durationSec: 1800,
          description:
            '61 онооноос эхэлнэ. 3 сумандаа яг 0 болгож, сүүлийн сумаа double-д (эсвэл 50-д) оруулбал "Дуусгасан" дараад хэдэн сумаар дуусгаснаа сонгоно, дараагийн тоо руу шилжинэ. Чадахгүй бол (bust ч мөн) "Алдсан" дараад тэр тоогоо дахин шиднэ. 3 сумаар дуусгах боломжгүй 159, 162, 163, 165, 166, 168, 169-ийг алгасна.',
          goal: 'Сонгосон тоо хүртэл бүгдийг нь дуусгах.',
          config: { start: 61, finish: { default: 100, min: 61, max: 170 }, dartsPerVisit: 3 },
        },
      ],
    },
  ],
};

/** Doubles around the board, each thrown after a setup of 80 (T20 and 20). */
export const SETUP_DOUBLES_PROGRAM: TrainingProgram = {
  id: 'doubles80-v1',
  version: 1,
  title: '80 суурьтай зах тойрох',
  description: 'Эхний 2 сумаар 80 (T20 + 20) аваад 3 дахь сумаар захаа онох. 1-20 дарааллаар эсвэл өөрийн сонгосон захуудаар.',
  totalMinutes: 30,
  stages: [
    {
      id: 'doubles80',
      order: 1,
      title: 'Зах',
      subtitle: '80 + зах',
      durationMin: 30,
      exercises: [
        {
          id: 'doubles-80',
          kind: 'setup_doubles',
          title: '80 + зах тойрох',
          durationSec: 1800,
          description:
            'Оролдлого бүрт эхний 2 сумаар 80 авна: нэг нь заавал T20, нөгөө нь 20. 80 авсан бол 3 дахь сумаа ээлжийн зах руу шиднэ. Зах оносон бол дараагийн зах руу шилжиж, дахиад 80 авч байж түүнийг шиднэ. 80 болоогүй эсвэл зах алдсан бол тэр захаа дахин оролдоно.',
          goal: 'Сонгосон бүх захаа 80-ын дараа онох.',
          config: { setupScore: 80, targets: oneToTwenty },
        },
      ],
    },
  ],
};

export const PROGRAMS: Record<string, TrainingProgram> = {
  [BASIC_PROGRAM.id]: BASIC_PROGRAM,
  [CHECKOUT_PROGRAM.id]: CHECKOUT_PROGRAM,
  [SETUP_DOUBLES_PROGRAM.id]: SETUP_DOUBLES_PROGRAM,
};

/** The program holding the exercise and the exercise; ids are unique across programs. */
export function findAnyExercise(exerciseId: string): { program: TrainingProgram; exercise: Exercise } | undefined {
  for (const program of Object.values(PROGRAMS)) {
    const exercise = findExercise(program.id, exerciseId);
    if (exercise) return { program, exercise };
  }
  return undefined;
}

export function findExercise(programId: string, exerciseId: string): Exercise | undefined {
  for (const stage of PROGRAMS[programId]?.stages ?? []) {
    const exercise = stage.exercises.find((e) => e.id === exerciseId);
    if (exercise) return exercise;
  }
  return undefined;
}
