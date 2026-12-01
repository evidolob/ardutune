# Інтерфейс ArduTune, українською. Ключі мають збігатися з en.ftl.
# Ідентифікатори із закінченням -html можуть містити розмітку.
# Глосарій (тримайте однаково в обох каталогах):
#   arm / disarm — заармити / дизармити; armed / disarmed — заармлено / дизармлено;
#     arming — армінг; pre-arm check — перевірка перед армінгом
#   vehicle — дрон; flight controller — польотний контролер; log — лог
#   failsafe — аварійна дія; Radio (RC page) — канали; parameter — параметр
#   Initial setup — налаштування; Tuning — тюнінг; Drone build — характеристики дрона

vehicle = Дрон
open-page = Відкрити: { $page }

## Заголовок
header-open-log = Відкрити лог…
header-no-vehicle = Дрон не підключено
header-armed = ЗААРМЛЕНО
header-disarmed = дизармлено
header-language = Мова

## Бічна панель
nav-section-initial-setup = Налаштування
nav-section-configuration = Конфігурація
nav-section-tuning = Тюнінг
nav-section-log-analysis = Аналіз логів
nav-section-troubleshoot = Несправності
nav-section-assistant = Помічник
nav-setup = Огляд
nav-firmware = Прошивка
nav-build = Характеристики дрона
nav-config = Рама та обладнання
nav-ports = Послідовні порти
nav-motors = Перевірка моторів
nav-rc = Канали
nav-accel = Акселерометр
nav-compass = Компас і GPS
nav-battery = Батарея та аварійні дії
nav-tune = Початкові значення
nav-prearm = Перевірка перед армінгом
nav-allparams = Параметри
nav-params = Резервні копії
nav-vlogs = Логи на дроні
nav-history = Історія польотів
nav-compare = Порівняння польотів
nav-autotune = AutoTune
nav-overview = Готовність
nav-noise = Шум
nav-filters = Фільтри
nav-pid = PID
nav-diagnose = Аналіз аварії
nav-assistant = ШІ-помічник
nav-needs-desktop = Поки що потребує настільного застосунку
nav-needs-log = Спершу відкрийте лог польоту
nav-connect = Підключити
nav-connect-title = Підключити дрон
navlog-open-another = Відкрити інший
navlog-close = Закрити
navlog-open-one = відкрийте лог
navlog-none-html = Лог не відкрито: { $open } або виберіть в { $history }
navdrone-no-build = Характеристики ще не вказано
navdrone-edit-build = Змінити характеристики
navdrone-to-fill = { $n ->
    [one] { $n } поле заповнити
    [few] { $n } поля заповнити
   *[many] { $n } полів заповнити
}

## Вітання
welcome-title = Діагностика й налаштування мультикоптера
welcome-lead = Відкрийте лог DataFlash тестового польоту. ArduTune перевірить, чи є в ньому дані для налаштування, пояснить аварії, проаналізує шум гіроскопа й порадить зміни фільтрів і PID, які можна одразу записати в дрон.
welcome-open-log = Відкрити лог польоту
welcome-open-log-hint-html = Файл <code>.bin</code> із SD-картки або завантажений.
welcome-connect = Підключити дрон
welcome-connect-web = Через USB у Chrome, Edge чи Opera: налаштувати, перевірити й записати параметри.
welcome-connect-desktop = Через USB або телеметрію: завантажити логи, зберегти резервну копію й записати параметри.
welcome-sample = Спробувати на прикладі
welcome-sample-hint = Синтетичний лог із висінням і різкими рухами стіків, щоб ознайомитися із застосунком.

## Не підключено
not-connected = Підключіть дрон, щоб { $what }.
connect-ellipsis = Підключити…
nc-starting-values = розрахувати початкові значення
nc-accel = відкалібрувати акселерометри
nc-compass-gps = відкалібрувати компас і побачити GPS
nc-compass = відкалібрувати компас
nc-setup = перевірити налаштування
nc-prearm = з'ясувати, чому він не армиться
nc-build = вказати його характеристики
nc-logs = завантажити логи
nc-autotune = підготувати AutoTune
nc-params = переглянути й змінити параметри
nc-firmware = переглянути й оновити прошивку
nc-gps = побачити GPS
nc-config = переглянути конфігурацію
nc-rc = побачити його канали
nc-ports = побачити послідовні порти
nc-battery = налаштувати батарею та аварійні дії
nc-motors = перевірити мотори

## Підключення
conn-title = Підключення дрона
conn-lead-desktop = Через USB, радіомодем телеметрії або мережу. ArduTune читає всі параметри під час підключення й ніколи нічого не записує, не показавши спершу зміни.
conn-lead-web = Через USB, просто з браузера. ArduTune читає всі параметри під час підключення й ніколи нічого не записує, не показавши спершу зміни.
conn-no-web-serial-html = <b>Цей браузер не може відкривати USB-порти.</b> Скористайтеся Chrome, Edge чи Opera на комп'ютері (або Firefox 151 і новішим). Телефони й Safari не підходять.
conn-usb-web-hint = Під'єднайте польотний контролер, натисніть «Підключити» й виберіть його у списку браузера (часто «STM32» або назва плати). Спершу закрийте інші програми, що його використовують: Mission Planner, QGroundControl, настільний застосунок.
conn-web-limits-html = Радіомодеми телеметрії через мережу, оновлення прошивки й резервні копії поки що потребують { $desktop }.
conn-desktop-app = настільного застосунку
conn-connect = Підключити
conn-connecting = Підключення…
conn-rescan = Шукати знову
conn-port = Порт
conn-looking-for-ports = Пошук послідовних портів…
conn-automatic = Автоматично
conn-automatic-hint = USB-порт, схожий на польотний контролер
conn-flight-controller-chip = польотний контролер
conn-address-formats-html = Формати адреси: <code>serial:&lt;порт&gt;:&lt;швидкість&gt;</code>, <code>udpin:0.0.0.0:14550</code>, <code>tcpout:&lt;хост&gt;:&lt;порт&gt;</code>.
conn-connected-over-html = Підключено через { $address }.
conn-type = Тип
conn-not-ardupilot = не ArduPilot
conn-flight-controller = Польотний контролер
conn-unknown-board = невідома плата
conn-system-id = Системний ID
conn-state = Стан
conn-armed = заармлено
conn-disarmed = дизармлено
conn-parameters = Параметри
conn-armed-no-writes = Дрон заармлено. Параметри можна записувати лише після дизарму.
conn-refresh = Оновити стан
conn-reboot = Перезавантажити
conn-disconnect = Відключити

## Покрокове налаштування
wizard-step-name = Назва
wizard-step-finish = Перше висіння

## Загальне
cancel = Скасувати
close = Закрити
later = Пізніше
back = Назад
optional = необов'язково
unset = не задано
read-again = Прочитати знову
reading-vehicle = Читання даних дрона…
connect-first = Спершу підключіть дрон.
suggested-changes = Запропоновані зміни
write-to-vehicle = Записати в дрон…
rebooting = Перезавантаження…
rebooting-reconnecting = Перезавантаження й повторне підключення…
rebooted-reconnected = Перезавантажено й підключено знову: зміни набули чинності.
rebooting-reconnect-later = Польотний контролер перезавантажується. Підключіться знову за кілька секунд.
status-pass = норма
status-warn = увага
status-fail = помилка
status-info = інфо
col-parameter = Параметр
col-current = Зараз
col-on-vehicle = У дроні
col-proposed = Пропонується
col-why = Чому
unit-g = г
unit-kg = кг
unit-mm = мм
unit-inches = дюймів
unit-mah = мА·год
unit-v = В
unit-a = А
chem-lipo = LiPo (4,2 В заряджена)
chem-lipo-hv = LiPo HV (4,35 В заряджена)
chem-liion = Li-ion (4,1 В заряджена)
esc-other = Інша / не знаю

## Діалог запису
modal-title-write = Запис: { $what }
modal-title-restore = Відновлення: { $what }
modal-connect-first = Спершу підключіть дрон: перед записом зміни звіряються з його поточними параметрами.
modal-comparing = Порівняння з параметрами дрона…
modal-armed = Дрон заармлено. Дизармте його, щоб записати параметри.
modal-other-vehicle = Резервна копія іншого дрона.
modal-select-all = Вибрати все
modal-nothing-to-change = Змінювати нічого: дрон уже має ці значення.
modal-already-match = { $n ->
    [one] { $n } значення вже збігається.
    [few] { $n } значення вже збігаються.
    *[many] { $n } значень уже збігаються.
    }
modal-already-set = Уже задано: { $names }
modal-skipped = { $n ->
    [one] Пропущено { $n } значення, яким керує сама прошивка (статистика, версії, ID датчиків).
    [few] Пропущено { $n } значення, якими керує сама прошивка (статистика, версії, ID датчиків).
    *[many] Пропущено { $n } значень, якими керує сама прошивка (статистика, версії, ID датчиків).
    }
modal-unknown = У дрона немає параметра { $names }; пропущено.
modal-write-n = { $n ->
    [one] Записати { $n } параметр
    [few] Записати { $n } параметри
    *[many] Записати { $n } параметрів
    }
modal-backup-and-write = Зберегти копію й записати
modal-backup-advice-big-html = <b>Радимо зробити резервну копію</b> для такої великої зміни: «Зберегти копію й записати» спершу зберігає всі параметри, тож зміну можна скасувати в розділі «Резервні копії».
modal-backup-advice = «Зберегти копію й записати» спершу зберігає всі параметри, тож зміну можна скасувати в розділі «Резервні копії». Варто робити перед більшими змінами; підійде й копія з розділу «Резервні копії».
modal-web-no-backup = Вебверсія поки не вміє робити резервні копії: щоб мати змогу скасувати зміну, спершу збережіть параметри в настільному застосунку чи наземній станції.
modal-backing-up-writing = Резервна копія, запис і перевірка…
modal-writing = Запис і перевірка…
modal-backup-saved-html = Попередні параметри збережено в { $path }.
modal-failed = помилка
modal-ok = гаразд
modal-written-html = <b>{ $ok } з { $total }</b> записано й перевірено.
modal-effect-now = Вони діють одразу.
modal-n-of-them = { $n } з них
modal-effect-after-reboot = { $n ->
    [one] { $which } набуде чинності після перезавантаження.
    *[other] { $which } наберуть чинності після перезавантаження.
    }
modal-reboot-now = Перезавантажити зараз
modal-reboot-end-of-step = Перезавантажити наприкінці цього кроку

## Огляд налаштування
setup-lead = Налаштування дрона, перевірене крок за кроком, від рами до логування, за його поточними параметрами й станом. Виправляйте кроки по черзі; кожну зміну ви бачите перед записом, а кожне значення перевіряється.
setup-guided = Покрокове налаштування.
setup-guided-text = Пройдіть сторінки налаштування по черзі, від прошивки до першого висіння; прогрес зберігається для цього дрона.
setup-check = Перевірити налаштування
setup-check-again = Перевірити знову
setup-status-pass = гаразд
setup-status-warn = перевірити
setup-status-fail = виправити
setup-status-info = не перевірено
setup-count-fix = Виправити
setup-count-check = Перевірити
setup-count-ok = Гаразд
setup-step-settings = налаштування: { $step }

## Покрокове налаштування
wizard-start = Почати покрокове налаштування
wizard-again = Пройти покрокове налаштування знову
wizard-continue = Продовжити покрокове налаштування (виконано { $done } з { $n })
wizard-short-start = Налаштувати
wizard-short-again = Налаштувати знову
wizard-short-progress = Налаштування { $done }/{ $n }
wizard-step-of = Покрокове налаштування · крок { $i } з { $n }
wizard-leave = Вийти з покрокового налаштування
wizard-skip = Поки пропустити
wizard-next = Готово, далі
wizard-finish = Завершити
wizard-reboot-next = Перезавантажити й далі
wizard-name-needed = Назвіть дрон або пропустіть цей крок.
wizard-finished = Покрокове налаштування завершено. Пройти його знову можна з «Огляду».
wizard-name-title = Назвіть цей дрон
wizard-name-lead = Назва відрізняє резервні копії, логи й польоти цього дрона від інших ваших дронів. Вона зберігається на цьому комп'ютері за ID польотного контролера.
wizard-name-label = Назва
wizard-name-placeholder = 15-дюймовий далекобійний
wizard-tuning-logs-chip = логи для тюнінгу
wizard-tuning-logs-on = Перші польоти запишуться в лог для аналізу.
wizard-switch-logs = Увімкніть логи для тюнінгу на перші польоти.
wizard-switch-logs-why = Аналізу шуму й фільтрів потрібні дані гіроскопа з високою частотою, які вони записують.
wizard-switch-logs-button = Увімкнути логи для тюнінгу…
logging-title-tuning = логи для тюнінгу
wizard-finish-title = Готово до першого висіння
wizard-finish-lead = Дрон налаштовано. Перший політ — коротке висіння, з якого ArduTune дізнається, як дрон поводиться насправді: його шум, газ висіння й реакцію на керування.
wizard-first-flight = Перший політ
wizard-flight-1 = Пропелери встановлено, кожен правильним боком для свого мотора (напрямки показала перевірка моторів). Батарея заряджена.
wizard-flight-2 = Безвітряний день і відкритий простір. Заармте в Stabilize чи AltHold, злетіть на 2–3 м.
wizard-flight-3 = Повисіть 30–60 с в AltHold, не торкаючись стіків, потім кілька плавних рухів стіками по кожній осі.
wizard-flight-4-html = Сядьте, дизармте й завантажте лог у розділі { $logs }.
wizard-flight-5-html = Відкрийте його: спершу { $readiness }, потім { $filters } налаштує notch-фільтр за виміряним шумом. Після цього — { $autotune }.

## Характеристики дрона
build-lead = З чого складається цей дрон — вказується один раз: початкові значення, AutoTune, notch-фільтр і налаштування батареї беруть дані звідси.
build-card = Характеристики
build-frame = Розмір рами
build-frame-hint = від мотора до мотора по діагоналі
build-props = Пропелери
build-blades-n = { $n ->
    [one] { $n } лопать
    [few] { $n } лопаті
    *[many] { $n } лопатей
    }
build-blades-blank = лопатей?
build-kv = KV моторів
build-esc = Прошивка ESC
build-esc-blank = ще не знаю
build-battery = Батарея
build-cells-blank = банок?
build-type-blank = тип?
build-weight = Злітна вага
build-calculator = Калькулятор
build-weight-hint = Злітна вага необов'язкова: зважте дрон, готовий до польоту (з батареєю, GPS, камерою — усім, що літає), на кухонних чи багажних вагах або складіть вагу деталей у калькуляторі. Без неї ArduTune оцінить потужність за газом висіння, який дрон вивчить у перших польотах.
build-blades-hint = Кількість лопатей визначає, які гармоніки шуму моторів має приглушувати notch-фільтр: дволопатеві пропелери найгучніші на подвійній частоті мотора, трилопатеві — на потрійній.
build-to-fill = заповнити
build-save = Зберегти характеристики
build-saved = Характеристики збережено.
build-not-a-number = Вводьте в числові поля лише числа.
build-layout-hint = Схема рами й порядок моторів:
build-mismatch = Польотний контролер не відповідає цим характеристикам
build-mismatch-hint = Ці налаштування випливають із характеристик. Запишіть їх або виправте характеристики, якщо вони неправильні.
build-mismatch-title = налаштування з характеристик
weight-title = Калькулятор ваги
weight-lead = Початкові значення типові для такого розміру пропелерів і батареї; замініть їх вагою з характеристик ваших деталей. Дроти, ремінці й гвинти додають близько 5%.
weight-frame = Рама (промені, пластини, стійки)
weight-motors = Мотори ({ $n } ×)
weight-props = Пропелери ({ $n } ×)
weight-escs = ESC
weight-fc = Польотний контролер і приймач
weight-gps = GPS і компас
weight-payload = Камера, підвіс чи вантаж
weight-battery = Батарея
weight-use-total = Використати цю суму
power-title = Потужність
power-thrust = Тяга
power-thrust-sub = близько { $kg } кг на мотор × { $n }, оцінка
power-tw = Тяга до ваги
power-hover-expected = очікуване висіння близько { $pct }%
power-hover = Газ висіння
power-hover-learned = вивчено в польоті (MOT_THST_HOVER)
power-note = Тягу оцінено за розміром пропелерів, KV і батареєю (для типових пропелерів, з точністю близько третини від вимірювань на стенді). Після польотів вирішальним стає вивчений газ висіння.

## Батарея та аварійні дії
battery-lead = Монітор батареї та його калібрування, низький і критичний рівні для батареї, а також що дрон робить сам, коли батарея сідає або зникає зв'язок із пультом.
battery-reading = Читання батареї…
battery-voltage = Напруга
battery-current = Струм
battery-used = Витрачено
battery-remaining = Залишок
battery-since-power-up = від увімкнення
battery-no-current-sensor = немає датчика струму
battery-from-build = з характеристик дрона
battery-from-vehicle = прочитано з MOT_BAT_VOLT_MAX/MIN
battery-enter-pack = Вкажіть батарею в характеристиках дрона
battery-unknown-pack = ArduTune не знає батареї, тож не може запропонувати рівні аварійних дій.
battery-title-settings = налаштування батареї та аварійних дій
battery-calibrate = Калібрування датчиків
battery-volts-hint = Виміряйте напругу підключеної батареї вольтметром і порівняйте. Різницю понад 0,1 В варто виправити: від неї залежать рівні аварійних дій.
battery-drone-reads = Дрон показує
battery-voltmeter-shows = Вольтметр показує
battery-calibrate-button = Відкалібрувати…
battery-current-hint = Після польоту, ще до відключення, запишіть, скільки дрон нарахував витраченим. Потім зарядіть батарею й запишіть, скільки повернув зарядний пристрій. Якщо числа різняться, масштаб струму неточний, а отже, і залишок ємності.
battery-drone-counted = Дрон нарахував
battery-charger-put-back = Зарядний повернув
battery-card = Батарея
battery-failsafes = Аварійні дії
battery-enter-voltmeter = Введіть показ вольтметра.
battery-enter-capacities = Введіть обидві ємності.
battery-title-volts = калібрування напруги
battery-title-current = калібрування струму

## Початкові значення
tune-lead = Початкові значення для нової збірки за розміром пропелерів і батареєю: фільтри гіроскопа й контуру кутової швидкості, межі прискорень, крива тяги й діапазон батареї. Це ті самі значення, що дає калькулятор початкових параметрів ArduPilot, тож перше висіння й AutoTune починаються з розумної точки.
tune-reading-build = Читання характеристик дрона…
tune-from-build = З характеристик дрона
tune-build-line = Пропелери { $prop }″, { $battery }.
tune-battery-vehicle = батарея як задано в дроні (4S LiPo, якщо не задано)
tune-calculate = Розрахувати
tune-calculating = Розрахунок…
tune-describe-first = Спершу вкажіть характеристики.
tune-describe-why = Початкові значення залежать від розміру пропелерів і батареї.
tune-no-prop = Спершу вкажіть розмір пропелерів у характеристиках дрона.
tune-looks-tuned = Цей дрон, схоже, уже налаштований:
tune-looks-tuned-text = коефіцієнти крену чи тангажу відрізняються від типових. Це початкові значення для нової збірки; їх запис замінить налаштування фільтрів і прискорень, які міг підібрати тюнінг. Зніміть позначки з того, що хочете залишити.
tune-values-for = Початкові значення для пропелерів { $prop }″, { $cells }S { $chem }
tune-already = Дрон уже має ці значення.
tune-after-hover = Після першого висіння
tune-title = початкові значення для пропелерів { $prop }″

## Акселерометр
recommended = рекомендовано
accel-lead = Калібрування акселерометрів дає польотному контролеру правильне відчуття горизонту й сили тяжіння, тож він точно тримає положення й висоту. ArduPilot попросить шість положень; спершу зніміть пропелери й тримайте дрон нерухомо в кожному положенні.
accel-calibration = Калібрування
accel-unknown = невідомо
accel-done = виконано
accel-not-yet = ще ні
accel-level-offset = Поправка горизонту
accel-level-value = крен { $roll }°, тангаж { $pitch }°
accel-pos-1 = Рівно
accel-pos-1-how = На рівній поверхні, як перед зльотом.
accel-pos-2 = На лівому боці
accel-pos-2-how = Покладіть на лівий бік: ліві промені донизу, рама стоїть вертикально.
accel-pos-3 = На правому боці
accel-pos-3-how = Покладіть на правий бік: праві промені донизу.
accel-pos-4 = Носом донизу
accel-pos-4-how = Поставте на ніс, прямо донизу.
accel-pos-5 = Носом догори
accel-pos-5-how = Поставте на хвіст, носом прямо догори.
accel-pos-6 = Догори дном
accel-pos-6-how = Переверніть догори дном, рівно на спину.
accel-position-n = Положення { $n }
accel-measuring = Вимірювання…
accel-in-position = Уже в положенні
accel-stop = Зупинити
accel-gyros = Калібрування гіроскопів: тримайте нерухомо…
accel-calibrated = Відкалібровано.
accel-calibrated-text = Рівне положення також задало поправку горизонту; вирівнюйте окремо нижче, лише якщо дрон зносить в AltHold.
accel-again = Відкалібрувати знову
accel-failed = Калібрування не вдалося.
accel-failed-hint = Тримайте дрон нерухомо в кожному положенні й рівно.
accel-try-again = Спробувати знову
accel-start = Почати калібрування
accel-six = Калібрування за шістьма положеннями
accel-six-hint = Польотний контролер просить кожне положення по черзі. Вирівняйте дрон у кожному (допомагає кут коробки), дочекайтеся нерухомості й підтвердьте.
accel-level = Горизонт
accel-level-hint = Калібрування за шістьма положеннями вирівнює горизонт за першим положенням. Вирівняйте окремо, коли дрон зносить в AltHold за відцентрованих стіків і без вітру: поставте його на поверхню, рівну для рами, і виміряйте.
accel-level-now = Вирівняти зараз
accel-too-big = Завеликий, щоб перевертати?
accel-too-big-large = Дрон такого розміру перевертати може бути незручно.
accel-simple-hint = Спрощене калібрування ArduPilot потребує лише рівного положення. Воно виправляє зміщення, але не масштаб, тож менш точне: користуйтеся ним, лише коли шість положень неможливі.
accel-simple = Спрощене калібрування
accel-calibrated-toast = Акселерометри відкалібровано.
accel-calibrating-still = Калібрування, тримайте нерухомо…
accel-levelling-still = Вирівнювання, тримайте нерухомо…
accel-simple-done = Спрощене калібрування виконано.
accel-level-saved = Горизонт збережено.
