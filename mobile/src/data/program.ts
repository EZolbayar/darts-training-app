import type { Exercise, TrainingProgram } from '@/lib/types';

const oneToTwenty = Array.from({ length: 20 }, (_, i) => i + 1);

/**
 * Bundled copy of backend/src/program/program.data.ts, so the app works
 * offline. The app replaces it with GET /programs/current when the server
 * has a newer version; keep the two in step.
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

export const PROGRAMS: Record<string, TrainingProgram> = { [BASIC_PROGRAM.id]: BASIC_PROGRAM };

export function findExercise(programId: string, exerciseId: string): Exercise | undefined {
  for (const stage of PROGRAMS[programId]?.stages ?? []) {
    const exercise = stage.exercises.find((e) => e.id === exerciseId);
    if (exercise) return exercise;
  }
  return undefined;
}
