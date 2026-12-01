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
