# Darts Trainer

Дартсын бэлтгэлийн жижиг апп: үе шаттай бэлтгэлийн хөтөлбөр, сум бүрийн бүртгэл, түүх, статистик.

```
darts-training-app/
├── backend/   NestJS 12 REST API (Drizzle + PostgreSQL, JWT нэвтрэлт)
└── mobile/    Expo SDK 58 / React Native апп (Expo Router, EAS Build)
```

## Бэлтгэлийн хөтөлбөр (75 минут)

| Үе шат | Дасгал | Бүртгэл |
| --- | --- | --- |
| I. Бие халаалт ба сунгалт (15 мин) | Бугуй, мөр, хүзүү/нурууны сунгалт, хөнгөн шидэлт | Цаг хэмжигч, алхмууд |
| II. Нарийвчлал (45 мин) | Бухын нүд рүү 90 сум (30 × 3) | Сум бүр: алдсан / 25 / 50. Зорилго: ≥ 30 онолт |
| | Сектор тойрох 1→20 | Секторт 3 сум, сум бүр оносон/алдсан. 3/3 бол дараагийн сектор, үгүй бол дахин. Алдах лимит (анх 5, дасгалын дэлгэц дээр тохируулна) дуусвал 1-ээс дахин эхэлнэ. Зорилго: 20 хүртэл гүйцээх |
| | Double 1→20 тойрох | Оносон/алдсан. Зорилго: дуусгах |
| III. Дүгнэлт ба сунгалт (15 мин) | Үр дүнгийн анализ | Хамгийн их алдсан дасгалыг автоматаар тодруулж, тэмдэглэл бичнэ |
| | Тайвшруулах сунгалт | Цаг хэмжигч |

Хөтөлбөрийн агуулга `backend/src/program/program.data.ts`-д байна. Апп нь хуулбарыг (`mobile/src/data/program.ts`) offline ажиллахын тулд дотроо агуулдаг бөгөөд сервер дээр `version` нь их хөтөлбөр байвал түүнийг татаж авна.

## Шаардлага

- Node.js 22 LTS эсвэл 24 LTS (Node 23 дээр Metro "unsupported engine" анхааруулга өгдөг)
- PostgreSQL сервер (локал эсвэл hosted)
- Утсан дээр туршихад: [Expo Go](https://expo.dev/go) эсвэл development build
- EAS Build-д: [expo.dev](https://expo.dev) бүртгэл

## Backend ажиллуулах

```powershell
cd backend
npm install
copy .env.example .env   # JWT_SECRET-д 32+ тэмдэгттэй нууц үг, DATABASE_URL-д darts role-ийн нууц үг оруулна
npm run db:create        # DATABASE_URL дахь role, database-ийг үүсгэнэ ("postgres" хэрэглэгчийн нууц үгийг асууна)
npm run start:dev
```

- API: `http://localhost:3000`, Swagger баримт: `http://localhost:3000/docs`
- Өгөгдөл `DATABASE_URL`-д заасан PostgreSQL-д хадгалагдана; migration (`backend/drizzle/`) асах үед автоматаар ажиллана. Hosted сервер ихэвчлэн `?sslmode=require` шаарддаг.
- Тест: `npm test` (оноо тооцох логик), `npm run test:e2e` (API бүхэлдээ, санах ойд ажилладаг PostgreSQL буюу PGlite дээр: сервер шаардахгүй)

### API

| Method | Path | Тайлбар |
| --- | --- | --- |
| POST | `/auth/register` | Бүртгүүлэх → `{ accessToken, user }` |
| POST | `/auth/login` | Нэвтрэх |
| GET | `/auth/me` | Одоогийн хэрэглэгч |
| GET | `/programs/current` | Бэлтгэлийн хөтөлбөр (нэвтрэлтгүй) |
| POST | `/sessions` | Бэлтгэл хадгалах. Ижил `clientId`-аар дахин илгээвэл давхардахгүй (200) |
| GET | `/sessions?limit&cursor` | Бэлтгэлүүд, шинэ нь эхэндээ |
| GET / DELETE | `/sessions/:id` | Нэг бэлтгэл |
| GET | `/stats` | Дасгал тус бүрийн нэгтгэл |

Сервер онооны дүнг апп-аас ирсэн тоогоор биш, сум бүрийн түүхий бүртгэлээс (`details`) өөрөө дахин тооцдог.

## Mobile ажиллуулах

```powershell
cd mobile
npm install
npx expo start
```

QR кодыг Expo Go-оор уншуулна. Утас, компьютер нэг Wi-Fi-д байвал апп автоматаар `http://<компьютерийн IP>:3000` руу хандана; өөр хаяг хэрэгтэй бол `mobile/.env`-д `EXPO_PUBLIC_API_URL` тохируулна (Android emulator: `http://10.0.2.2:3000`).

Апп нь offline-first: бэлтгэлүүд утсан дээр (SQLite key-value store) хадгалагдаж, нэвтэрсэн үед сервер рүү синк хийгдэнэ. Нэвтрээгүй үед хийсэн бэлтгэлүүд анх нэвтэрсэн бүртгэл рүү шилжинэ. Дуусаагүй бэлтгэл сум бүрийн дараа хадгалагддаг тул апп хаагдсан ч үргэлжлүүлж болно.

## EAS Build

```powershell
cd mobile
npx eas-cli@latest login
npx eas-cli@latest init                                  # projectId-г тохируулна
npx eas-cli@latest build --profile development --platform android
npx eas-cli@latest build --profile preview --platform android   # туршилтын APK
npx eas-cli@latest build --profile production --platform all
```

| Profile | App ID | API |
| --- | --- | --- |
| `development` | `com.dartstrainer.app.development` | Metro-гийн компьютер (dev client) |
| `preview` | `com.dartstrainer.app.preview` | `eas.json` дахь `EXPO_PUBLIC_API_URL` (http зөвшөөрнө) |
| `production` | `com.dartstrainer.app` | `eas.json` дахь `EXPO_PUBLIC_API_URL` (зөвхөн https) |

Build хийхээс өмнө:

1. `mobile/app.json` дахь `ios.bundleIdentifier`, `android.package`-ийг өөрийн домэйноор солих.
2. `mobile/eas.json`-д preview болон production-ийн `EXPO_PUBLIC_API_URL`-ийг жинхэнэ серверийн хаягаар солих.
3. `mobile/assets/images/` дахь icon, splash зургийг өөрийн загвараар солих (одоогоор Expo template-ийн зураг).
