# پیکان جوانان — جادهٔ دماوند

بازی رانندگی سینمایی و بی‌پایان در مرورگر: پشت فرمان یک پیکان جوانان آبی، در جاده‌ای خیس و کوهستانی، به سمت دماوند در غروب طلایی.

**بازی آنلاین:** https://abadeh777iu-jpg.github.io/bazi/

## اجرا
- آنلاین: لینک بالا (GitHub Pages).
- تک‌فایل: `peykan-3d.html` را در مرورگر باز کن.
- منبع: `index.html` + `dist/game.js`.
- توسعه:
  ```bash
  npm install
  npm run build        # باندل مینیفای‌شده → dist/game.js
  npm run build:single # ساخت peykan-3d.html
  npm run test         # تست‌های node:test
  npm run smoke        # بررسی‌های دود
  npm run verify       # همهٔ مراحل بالا
  ```
- پارامترهای آدرس: `?lowq=1` کیفیت سبک، `?hq=1` کیفیت کامل بدون افت خودکار، `?nofx=1` بدون افکت، `?autostart=1` شروع فوری، `?still=1` تک‌فریم تستی.

## کنترل‌ها
| کلید | کار |
| --- | --- |
| `←`/`→` یا `A`/`D` | فرمان |
| `↑`/`↓` یا `W`/`S` | گاز و ترمز |
| `Space` یا دکمهٔ نیترو | نیترو |
| `Enter` | شروع / تلاش دوباره |
| `P` / `Esc` | توقف |
| `M` | قطع/وصل صدا |
| `R` | ریست سریع |

موبایل: کنترل‌های لمسی (چپ/راست + نیترو) خودکار ظاهر می‌شوند.

## معماری
```
index.html, styles.css     پوستهٔ HUD فارسی (RTL)
src/main.js                ارکستراسیون: رندر، دوربین، ورودی، HUD، کیفیت تطبیقی
src/core/*                 ماشین حالت، ایونت‌باس، ذخیرهٔ نسخه‌دار، RNG، حلقهٔ گام‌ثابت (تست‌شده)
src/world.js               آسمان، کوه، جاده، صخره، درخت، مه، نور، AO، بازتاب گودال
src/cars.js                پیکان بازیکن (پوستهٔ loft) + ترافیک
src/textures.js            بافت‌های رویه‌ای (albedo/normal/roughness/AO)
src/track.js               ریاضی مسیر
src/postfx.js              Bloom + بلور شعاعی + ACES
src/audio.js               صدای سنتز Web Audio
```
اسناد: [docs/GDD.md](docs/GDD.md)، [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md)، [docs/CONTRACTS.md](docs/CONTRACTS.md)، [docs/AUDIT.md](docs/AUDIT.md)، [docs/QA_REPORT.md](docs/QA_REPORT.md)، [CHANGELOG.md](CHANGELOG.md).

## گیم‌پلی
- رد شدن نزدیک از ماشین‌ها امتیاز، نیترو و ضریب (تا ×۵) می‌دهد.
- دریفت با فرمان تند در سرعت بالا یا ترمز وسط پیچ، امتیاز اضافه دارد.
- سه برخورد بدنه را از کار می‌اندازد؛ رکورد در `localStorage` ذخیره می‌شود (مهاجرت از نسخهٔ قدیمی).
- نسخهٔ دوبعدی قدیمی در `peykan-damavand.html` و `js/` به‌عنوان پشتیبان باقی مانده است.
