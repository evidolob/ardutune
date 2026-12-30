# Повідомлення ядра ArduTune, українською.
# Ключі мають збігатися з en.ftl.
# Глосарій (тримайте однаково в обох каталогах):
#   arm / disarm — заармити / дизармити; armed / disarmed — заармлено / дизармлено;
#     arming — армінг; pre-arm check — перевірка перед армінгом
#   vehicle — дрон; flight controller — польотний контролер; log — лог
#   failsafe — аварійна дія; Radio (RC page) — канали; parameter — параметр
#   Initial setup — налаштування; Tuning — тюнінг; Drone build — характеристики дрона

test-hello = Привіт, { $name }
test-flights = { $n ->
    [one] { $n } політ
    [few] { $n } польоти
   *[many] { $n } польотів
}

## Характеристики дрона
profile-missing-frame = розмір рами
profile-missing-prop = розмір пропелерів
profile-missing-blades = кількість лопатей
profile-missing-kv = KV моторів
profile-missing-esc = прошивка ESC
profile-missing-battery = батарея
profile-missing-capacity = ємність батареї
profile-out-of-range = { $what }: має бути від { $lo } до { $hi }.
profile-field-frame = Розмір рами (мм)
profile-field-weight = Злітна вага (г)
profile-field-prop = Розмір пропелерів (дюйми)
profile-field-blades = Кількість лопатей
profile-field-kv = KV моторів
profile-field-cells = Кількість банок
profile-field-capacity = Ємність батареї (мА·год)
reason-pack-full = { $cells }S { $chem } заряджена ({ $volts } В на банку)
reason-pack-empty = { $cells }S { $chem } розряджена ({ $volts } В на банку)
reason-capacity = Ємність батареї, { $mah } мА·год: для оцінки залишку й аварійних дій
reason-dshot-esc = Команди й таймінги DShot для ESC { $esc }
power-hover-low = Дрон висить на { $pct }% газу, біля нижньої межі: потужності стільки, що під час корекцій деякі мотори падають до мінімуму, і запасу для корекцій мало. Важча батарея, менші пропелери чи мотори з меншим KV піднімуть газ висіння.
power-hover-high = Дрон висить на { $pct }% газу: мало запасу потужності, щоб набирати висоту, коригувати чи боротися з вітром. Полегшіть його або додайте тяги.
power-hover-good = Дрон висить на { $pct }% газу (вивчено в польоті): добрий запас в обидва боки.
power-tw-low = Тяга до ваги близько { $ratio }:1: нижче 2:1 дрон висить вище половини газу з малим запасом. Це груба оцінка; перші польоти покажуть.
power-tw-high = Тяга до ваги близько { $ratio }:1: дрон висітиме біля нижньої межі газу, де під час корекцій мотори падають до мінімуму. Це груба оцінка; перші польоти покажуть.
power-tw-ok = Тяга до ваги близько { $ratio }:1: робочий запас. Це груба оцінка; перші польоти покажуть.
power-no-weight = Вкажіть злітну вагу, щоб порівняти з нею тягу, або політайте: дрон сам вивчить газ висіння.
change-props = пропелери { $before } → { $after }
change-motors = мотори { $before } → { $after } KV
change-battery = батарея { $before } → { $after }
change-escs = ESC { $before } → { $after }
change-weight = злітна вага { $before } → { $after } г
change-frame = рама { $before } → { $after } мм

## Початкові значення
reason-notch-enable = Увімкнути гармонічний notch-фільтр проти шуму моторів; після перезавантаження розрахуйте знову, щоб налаштувати його для цієї збірки
reason-notch-esc = Стежити за обертами кожного мотора з телеметрії ESC
reason-notch-throttle = Стежити за газом (немає телеметрії обертів ESC)
reason-notch-ref-throttle = Газ висіння: на ньому фільтр стоїть на своїй частоті й далі стежить за газом
reason-notch-freq = Оцінені оберти моторів у висінні { $hz } Гц для { $kv } KV на { $cells }S; лог першого висіння їх виміряє
reason-notch-freq-floor = Оцінені оберти моторів у висінні { $hz } Гц для { $kv } KV на { $cells }S; лог першого висіння їх виміряє. Нижня межа під обертами моторів
reason-notch-bw = Половина частоти, як радить ArduPilot
reason-notch-harmonics = Пропелери з { $blades } лопатями: раз за оберт і частота проходу лопатей ({ $blades }× оберти мотора); діє після перезавантаження
tune-err-prop = Розмір пропелерів має бути від 2 до 40 дюймів.
tune-err-cells = Кількість банок має бути від 1 до 14.
reason-gyro-filter = Фільтр нижніх частот гіроскопа для пропелерів { $prop }″: більші пропелери повільніші й шумлять на нижчих частотах
reason-rate-filter-large = 10 Гц для пропелерів від 13 дюймів (порада ArduPilot для AutoTune)
reason-rate-filter-half = половина фільтра гіроскопа
reason-fltd = Фільтр D-складової: { $why }
reason-fltt = Фільтр цілі: { $why }
reason-flte-rp = Без фільтра похибки для крену й тангажу
reason-yaw-fltd = Без фільтра D-складової для рискання
reason-yaw-fltt = Фільтр цілі рискання — половина фільтра гіроскопа
reason-yaw-flte = Згладжує похибку рискання: у рискання мало керувального впливу
reason-accel = Межа прискорення для пропелерів { $prop }″ ({ $value } { $units }); AutoTune її уточнить
reason-acro-yaw = Швидкість рискання в Acro відповідно до межі прискорення рискання
reason-thr-mix-man = Низький пріоритет змішування газу для перших польотів; підніміть до 0.5 після вдалого висіння
reason-accel-filter = Фільтр акселерометра для утримання висоти
reason-thst-expo = Типова крива тяги для пропелерів { $prop }″
reason-bat-volt-max = { $cells }S { $chem } заряджена ({ $volts } В на банку): реакція лишається однаковою, поки батарея сідає
tune-after-1 = Зробіть перше коротке висіння в AltHold і перевірте вібрацію та шум аналізом ArduTune, перш ніж іти далі.
tune-after-2 = Коли MOT_THST_HOVER вивчить газ висіння, задайте { $p } і { $i }.
tune-after-3 = Задайте ATC_THR_MIX_MAN = 0.5, потім налаштуйте фільтри за логом висіння й запустіть AutoTune.

## setup.rs

battery-pack-from-build = з характеристик дрона
setup-level-low = низький
setup-level-critical = критичний
setup-monitor-configured = налаштовано
setup-action-land = посадка
setup-sensor-gyro = гіроскоп
setup-sensor-accelerometer = акселерометр
setup-sensor-compass = компас
setup-sensor-barometer = барометр
setup-second-gyro = другий гіроскоп
setup-second-accelerometer = другий акселерометр
setup-second-compass = другий компас
setup-attitude-estimate-ahrs = оцінка положення (AHRS)
setup-checked = Не перевірено
setup-vehicle-didn-t-report = Дрон не передав параметри, які перевіряє цей крок.
setup-frame-class-set = Клас рами не задано
setup-set-frame-class-quad = Задайте FRAME_CLASS (1 = квадрокоптер) і FRAME_TYPE, потім перезавантажте. Без цього армінг неможливий.
setup-layout-frame-class-frame = { $class_name }, схема { $v1 } (FRAME_CLASS { $c }, FRAME_TYPE { $t })
setup-check-layout-matches-motor = Перевірте, що схема збігається з діаграмою порядку моторів для цього типу рами; Перевірка моторів в ArduTune підтвердить порядок і напрямок.
setup-frame-type-y-x = FRAME_TYPE 19 — це Y4, а не X-квадрокоптер
setup-y-has-two-motors = У Y4 два мотори спереду і два один над одним ззаду. Попередня версія ArduTune помилково пропонувала 19 як «BetaFlight X reversed»: насправді це 18. Задайте тип рами, що відповідає вашому квадрокоптеру (Перевірка моторів пропонує перемикання), перезавантажте і знову перевірте мотори.
setup-all-motors-have-output = Усі { $n } мотори мають вихід
setup-servon-function = SERVOn_FUNCTION 33…
setup-no-output-assigned = Не призначено виходу для { $list }
setup-set-servon-function-outputs = Задайте SERVOn_FUNCTION на виходах, до яких під'єднані ESC: 33 для мотора 1, 34 для мотора 2 і так далі.
setup-dshot-esc-protocol = Протокол ESC DShot{ $v1 }
setup-no-esc-calibration-needed = Калібрування ESC не потрібне, і він дає телеметрію обертів.
setup-analog-esc-protocol-pwm = Аналоговий протокол ESC (PWM/OneShot)
setup-needs-esc-calibration-if = Потрібне калібрування ESC. Якщо ваші ESC підтримують DShot (більшість BLHeli_32/AM32/Bluejay підтримують), DShot600 (MOT_PWM_TYPE = 6) простіший і дає телеметрію обертів.
setup-esc-protocol-mot-pwm = Протокол ESC MOT_PWM_TYPE = { $v }
setup-armed-spin-below-minimum = Оберти після армінгу ({ $arm }) не нижчі за мінімальні оберти ({ $min })
setup-mot-spin-arm-must = MOT_SPIN_ARM має бути нижчим за MOT_SPIN_MIN, щоб після армінгу мотори крутились повільніше, ніж на найменшому польотному газі.
setup-frame-motors = Рама і мотори
setup-flight-controller-must-know = Польотний контролер має знати схему рами і який вихід керує кожним мотором.
setup-bidirectional-dshot-outputs = Двонаправлений DShot на виходах { $v1 }
setup-each-esc-reports-motor = Кожен ESC передає оберти свого мотора: найкраще джерело для гармонічного режекторного фільтра. На деяких платах потрібна прошивка «-bdshot».
setup-serial-esc-telemetry = Послідовна телеметрія ESC на { $v1 }
setup-escs-report-rpm-temperature = ESC передають оберти, температуру і струм окремим дротом телеметрії.
setup-no-esc-rpm-telemetry = Немає телеметрії обертів від ESC
setup-servo-blh-bdmask-set = SERVO_BLH_BDMASK задано, але протокол ESC не DShot: двонаправленому DShot потрібен MOT_PWM_TYPE 4-7.
setup-without-rpm-notch-filter = Без обертів режекторний фільтр стежить за газом, а це менш точно. З DShot ESC двонаправлений DShot (SERVO_BLH_BDMASK) дає оберти тим самим дротом.
setup-motor-poles = Полюсів мотора: { $v1 }
setup-must-match-your-motors = Має відповідати вашим моторам (порахуйте магніти на дзвоні; у 5" моторів зазвичай 14), інакше всі оберти будуть хибні.
setup-hover-throttle-mot-thst = газ висіння (MOT_THST_HOVER)
setup-positive-value = додатне значення
setup-harmonic-notch-doesn-t = Гармонічний режекторний фільтр не стежить за моторами: INS_HNTCH_REF дорівнює 0, тож він стоїть на { $freq } Гц
setup-ref-turns-tracking-off = REF = 0 вимикає стеження в усіх режимах. Задайте INS_HNTCH_REF як { $how } і перезавантажте.
setup-let-harmonic-notch-follow = Хай гармонічний режекторний фільтр стежить за обертами моторів (діє після перезавантаження)
setup-harmonic-notch-follows-although = Гармонічний режекторний фільтр стежить за { $v1 }, хоча телеметрія обертів є
setup-ins-hntch-mode-makes = INS_HNTCH_MODE = 3 змушує його стежити за обертами з ESC. Потім перевірте фільтри за логом польоту.
setup-track-motor-rpm-from = Стежити за обертами моторів із телеметрії ESC
setup-harmonic-notch-filter-off = Гармонічний режекторний фільтр вимкнено
setup-enable-ins-hntch-enable = Увімкніть його (INS_HNTCH_ENABLE = 1, перезавантаження) і налаштуйте за логом висіння в аналізі шуму і фільтрів ArduTune.
setup-esc-telemetry-rpm = Телеметрія ESC і оберти
setup-motor-rpm-lets-notch = Оберти моторів дозволяють режекторному фільтру точно прибирати шум моторів, а телеметрія ESC показує мотори, що виходять з ладу.
setup-receiver-signal-present = Сигнал приймача є
setup-no-receiver-signal = Немає сигналу приймача
setup-check-receiver-has-power = { $v1 } Перевірте, що приймач має живлення (часто лише з під'єднаною батареєю), забінджений (світлодіод світить постійно) і його TX іде на RX-пад цього порту.
setup-receiver-input = Вхід приймача
setup-radio-isn-t-calibrated = Пульт не відкалібровано
setup-rc-still-have-default = RC1-4 досі мають типовий діапазон 1100-1900. Відкалібруйте пульт у наземній станції.
setup-radio-calibrated = Пульт відкалібровано
setup-rssi-isn-t-read = RSSI не зчитується з приймача CRSF/ELRS
setup-rssi-type-receiver-protocol = RSSI_TYPE = 3 (протокол приймача) показує справжню якість зв'язку і дає помітити слабкий зв'язок.
setup-read-rssi-link-quality = Зчитувати RSSI і якість зв'язку з приймача CRSF/ELRS
setup-rssi-off = RSSI вимкнено
setup-set-rssi-type-match = Задайте RSSI_TYPE відповідно до вашого приймача, якщо він передає рівень сигналу.
setup-crsf-passthrough-telemetry-yaapu = Телеметрію CRSF passthrough увімкнено (для скрипта Yaapu)
setup-needs-generous-elrs-telemetry = Їй потрібне щедре співвідношення телеметрії ELRS (від 1:2 до 1:8); інакше пульт повідомляє «sensor lost».
setup-flight-modes-channel = Польотні режими на каналі { $v1 }: { $v2 }
setup-includes-mode-flies-without = Є режим, що літає без GPS.
setup-every-mode-needs-gps = Кожен режим потребує GPS: додайте Stabilize або AltHold, щоб літати (і армитися) без фіксу позиції.
setup-arm-switch-channel = перемикач армінгу на каналі { $ch }
setup-arm-switch-channel-throttle = перемикач армінгу на каналі { $ch } або газ донизу і рискання вправо
setup-ground-station-only = лише з наземної станції
setup-throttle-down-yaw-right = газ донизу і рискання вправо
setup-high-now-gps-off = Зараз він угорі: GPS вимкнено.
setup-low-now-gps = Зараз він унизу: GPS увімкнено.
setup-gps-off-switch-channel = Перемикач вимкнення GPS на каналі { $ch }
setup-high-turns-gps-off = Верхнє положення вимикає GPS (RC{ $ch }_OPTION = 65). { $position }
setup-calibrated-reliable-radio-link = Відкалібрований, надійний радіозв'язок — перша система безпеки.
setup-receiver-rc-input-pad = Приймач на паді RC-входу (жоден послідовний порт не задано як RC-вхід).
setup-receiver-serialn-protocol = Приймач на { $v1 } (SERIALn_PROTOCOL = 23).
setup-from-mot-bat-volt = з MOT_BAT_VOLT_MAX/MIN
setup-what-vehicle-does-own = Що дрон робить сам, коли відмовляє радіозв'язок, батарея або оцінка позиції.
setup-radio-failsafe-off = Аварійну дію при втраті зв'язку вимкнено
setup-if-radio-link-lost = Якщо радіозв'язок втрачено, дрон продовжує робити останнє, що йому сказали. FS_THR_ENABLE = 1 повертає додому (або садить без GPS).
setup-return-home-land-when = Повертатися додому або сідати, коли радіозв'язок втрачено
setup-throttle-failsafe-value-below = Значення аварійної дії за газом { $fs } не нижче найменшого газу { $min }
setup-fs-thr-value-must = FS_THR_VALUE має бути щонайменше на 10 нижче RC3_MIN, інакше аварійна дія спрацьовує при опущеному газі. Перекалібруйте пульт або зменште FS_THR_VALUE.
setup-radio-failsafe = Аварійну дію при втраті зв'язку увімкнено
setup-ekf-failsafe-off = Аварійну дію EKF вимкнено
setup-fs-ekf-action-lands = FS_EKF_ACTION = 1 садить дрон, якщо оцінка позиції стає хибною.
setup-crash-check-off = Перевірку аварії вимкнено
setup-fs-crash-check-disarms = FS_CRASH_CHECK = 1 дизармить після аварії, щоб мотори зупинились.
setup-disarm-automatically-after-crash = Автоматично дизармити після аварії
setup-return-home = повернення додому
setup-no-action-low-battery = Немає дії при низькому заряді
setup-low-battery-action-set = Дію при низькому заряді задано, але без порогу
setup-set-batt-fs-low = Задайте BATT_FS_LOW_ACT (2 = повернення додому, 1 = посадка) і BATT_LOW_VOLT: близько 3,5 В на банку для LiPo, 3,1 В для Li-ion, під навантаженням. Задайте MOT_BAT_VOLT_MAX/MIN для вашої батареї, і ArduTune запропонує значення.
setup-low-battery-failsafe-set = Аварійну дію при низькому заряді задано
setup-battery-s = Батарея: { $cells }S { $v1 } ({ $from })
setup-suggested-failsafes-pack-low = Рекомендовані аварійні дії для цієї батареї: низький { $low } В ({ $low_cell } В на банку) → { $rtl_name }, критичний { $crit } В ({ $crit_cell } В на банку) → посадка.
setup-isn-t-set = { $v1 } не задано
setup-v-v-per-cell = { $v1 } = { $v2 } В — це { $per_cell } В на банку: занадто низько для рівня «{ $what }» на { $v3 }
setup-v-v-per-cell-2 = { $v1 } = { $v2 } В — це { $per_cell } В на банку: спрацює зі справною батареєю
setup-v-v-per-cell-3 = { $v1 } В ({ $v2 } В на банку) — типово для рівня «{ $what }».
setup-failsafe-v-per-cell = Аварійна дія «{ $v1 }» на { $v2 } В на банку
setup-level-v-v-per = Рівень «{ $v1 }» на { $v2 } В ({ $per_cell } В на банку)
setup-nothing-happens-level-warning = На рівні «{ $what }» нічого не відбувається ({ $v1 } = 0, лише попередження)
setup-makes-vehicle = { $v1 } = { $v2 }: дрон виконує «{ $name }».
setup-when-battery-reaches-level = { $v1 }, коли батарея досягає рівня «{ $what }»
setup-no-battery-monitor = Немає монітора батареї
setup-battery-voltage-isn-t = Напруга батареї не вимірюється, тож аварійної дії при низькому заряді немає. Більшість польотних контролерів використовують BATT_MONITOR = 4 (напруга і струм).
setup-voltage-only = лише напруга
setup-voltage-current = напруга і струм
setup-solder-module = модуль, що припаюється
setup-esc-telemetry = телеметрія ESC
setup-battery-monitor-batt-monitor = Монітор батареї: { $kind } (BATT_MONITOR { $m })
setup-reads-v = Показує { $v } В
setup-connect-flight-battery-if = Під'єднайте польотну батарею. Якщо вона під'єднана, неправильний пін напруги або множник (BATT_VOLT_PIN, BATT_VOLT_MULT).
setup-reads-v-2 = Показує { $v } В
setup-compare-voltmeter-battery-adjust = Порівняйте з вольтметром на батареї; підправте BATT_VOLT_MULT, якщо різниця більша за 0,1 В.
setup-battery-capacity-set = Ємність батареї не задано
setup-set-batt-capacity-mah = Задайте BATT_CAPACITY (мА·год), щоб показувався залишок ємності.
setup-battery-monitor = Монітор батареї
setup-battery-voltage-drives-low = Напруга батареї запускає аварійну дію при низькому заряді і підказує, коли сідати.
setup-calibrated-accelerometers-compass-give = Відкалібровані акселерометри і компас дають правильне положення і курс.
setup-accelerometer-calibrated = Акселерометр не відкалібровано
setup-calibrate-accelerometer-page-six = Відкалібруйте його на сторінці Акселерометр (шість положень), перше — з дроном на рівній поверхні.
setup-accelerometer-calibrated-2 = Акселерометр відкалібровано
setup-compass-disabled = Компас вимкнено
setup-fine-flying-without-gps = Підходить для польотів у режимах без GPS; Loiter, RTL та інші GPS-режими потребують компаса.
setup-sensors-calibration = Датчики і калібрування
setup-no-compass-found = Компас не знайдено
setup-gps-modes-need-compass = GPS-режими потребують компаса. Перевірте дроти I2C (SDA, SCL) модуля GPS/компаса.
setup-compass-used = Компас { $n } ({ $kind }) не використовується
setup-compass-calibrated = Компас { $n } ({ $kind }) не відкалібровано
setup-calibrate-outdoors-battery-mounted = Калібруйте надворі зі встановленою батареєю, подалі від металу (сторінка Компас і GPS в ArduTune), потім перезавантажте.
setup-compass-has-large-offsets = Компас { $n } ({ $kind }) має великі зміщення ({ $size } з дозволених { $max })
setup-strong-magnetic-interference-near = Поруч сильні магнітні завади: відсуньте його від силових дротів і металу, потім перекалібруйте.
setup-compass-calibrated-2 = Компас { $n } ({ $kind }) відкалібровано
setup-orientation-compass-orient-check = Орієнтація COMPASS_ORIENT{ $s } = { $orient }: перевірте, що вона відповідає встановленню модуля (0 = стрілка вперед, горизонтально).
setup-reported-unhealthy = Несправні за звітом: { $v1 }
setup-reboot-vehicle-still-recalibrate = Перезавантажте з нерухомим дроном; якщо не минає — перекалібруйте.
setup-sensors-calibration-2 = Датчики і калібрування
setup-raw-gyro-logged-before = Сирий гіроскоп пишеться до і після фільтрів (INS_RAW_LOG_OPT = { $v1 })
setup-batch-sampler-logs-gyro = Пакетний семплер пише гіроскоп до і після фільтрів (INS_LOG_BAT_MASK = { $bat_mask }, INS_LOG_BAT_OPT = { $bat_opt })
setup-batch-sampler-logs-only = Пакетний семплер пише лише після фільтрів: шум, який прибирають фільтри, не проаналізувати
setup-high-rate-gyro-logging = Запис гіроскопа з високою частотою вимкнено: немає спектра шуму для налаштування фільтрів
setup-logging-off-log-backend = Запис логів вимкнено (LOG_BACKEND_TYPE = 0)
setup-set-log-backend-type = Задайте LOG_BACKEND_TYPE = 1, щоб писати логи на SD-карту.
setup-logging-sd-card = Логи пишуться не на SD-карту
setup-onboard-flash-mavlink-logging = Вбудована флеш-пам'ять або запис через MAVLink замалі чи заповільні для логів гіроскопа з високою частотою. Використайте SD-карту (LOG_BACKEND_TYPE = 1), якщо на платі є слот.
setup-logging-sd-card-fails = Запис на SD-карту не працює
setup-insert-sd-card-formatted = Вставте SD-карту, відформатовану у FAT32 (найнадійніше 32 ГБ або менше), і перезавантажте: карта визначається лише при ввімкненні. Якщо не минає, спробуйте іншу карту.
setup-logging-sd-card-2 = Логи пишуться на SD-карту
setup-vehicle-reports-logging-healthy = Дрон повідомляє, що запис логів справний.
setup-log-bitmask-has-everything = LOG_BITMASK містить усе, що потрібно для налаштування PID
setup-attitude-loop-rate-attitude = Положення з частотою циклу (ATTITUDE_FAST), PID, IMU, виходи моторів і газ.
setup-log-bitmask-missing = У LOG_BITMASK бракує { $v1 }
setup-without-these-step-response = Без них аналіз реакції на крок і висіння не запуститься.
setup-enough-noise-spectrum-filter = Достатньо для спектра шуму і симуляції фільтрів.
setup-needed-noise-filter-analysis = Потрібно для аналізу шуму і фільтрів.
setup-raw-imu-logging-batch = Увімкнено і запис сирого IMU, і пакетний семплер
setup-one-enough-both-make = Досить одного; обидва роблять логи більшими і можуть губити дані.
setup-turn-high-rate-gyro = Вимкніть запис гіроскопа з високою частотою, коли закінчите тюнінг
setup-makes-large-logs-tens = Він робить великі логи (десятки МБ за політ).
setup-logging-while-disarmed = Запис логів у дизармленому стані увімкнено
setup-useful-setup-fills-sd = Корисно для налаштування; SD-карта заповнюється швидше.
setup-logging-tuning = Логи для тюнінгу
setup-filter-pid-tuning-work = Налаштування фільтрів і PID працює з логами польотів: їм потрібні дані гіроскопа до і після фільтрів і швидкий запис положення та PID.

## battery.rs

battery-pack-s-capacity-mah = Ємність батареї, { $mah } мА·год: для оцінки залишку
battery-low-battery-failsafe-quarter = Аварійна дія при низькому заряді, коли лишається чверть батареї ({ $low } мА·год), на додачу до напруги
battery-critical-failsafe-pack-mah = Критична аварійна дія, коли лишається 15% батареї ({ $crit } мА·год)
battery-vehicle-has-no-batt = У цього дрона немає BATT_VOLT_MULT: його монітор батареї не має множника напруги.
battery-vehicle-reads-no-voltage = Дрон не бачить напруги: спершу під'єднайте польотну батарею.
battery-v-measured-against-v = Виміряно { $measured } В проти { $reported } В на дроні — забагато для множника: перевірте кількість банок і вольтметр.
battery-reads-v-where-voltmeter = Показує { $reported } В, а вольтметр — { $measured } В
battery-reading-already-matches-voltmeter = Показ уже збігається з вольтметром.
battery-vehicle-has-no-batt-2 = У цього дрона немає BATT_AMP_PERVLT: його монітор батареї не має масштабу струму.
battery-use-flight-least-few = Візьміть політ щонайменше на кілька сотень мА·год: і лічильник дрона, і зарядний пристрій мають показати понад 100 мА·год.
battery-mah-charged-against-mah = Заряджено { $charged } мА·год проти { $counted } мА·год за лічильником — забагато: перевірте проводку датчика струму і BATT_CURR_PIN.
battery-counted-mah-where-charger = Лічильник показав { $counted } мА·год, а зарядний пристрій повернув { $charged } мА·год
battery-count-already-matches-charger = Лічильник уже збігається із зарядним пристроєм.

## logging.rs

logging-ardupilot-s-default-logging = Типовий запис логів ArduPilot, достатній для щоденних польотів і розбору аварій
logging-raw-gyro-logging-off = Запис сирого гіроскопа вимкнено: він робить логи у багато разів більшими
logging-batch-sampler-off-makes = Пакетний семплер вимкнено: він робить логи більшими
logging-tuning-logs-fast-attitude = Логи для тюнінгу: швидкий запис положення, PID і гіроскоп до і після фільтрів. Логи великі, десятки МБ за політ.
logging-normal-logs-pid-fast = Звичайні логи з даними PID і швидким записом положення, але без гіроскопа з високою частотою: достатньо для PID, але не для аналізу шуму і фільтрів.
logging-normal-logs-enough-everyday = Звичайні логи: достатньо для щоденних польотів і розбору аварій, але не для тюнінгу.
logging-high-rate-gyro-logging = Запис гіроскопа з високою частотою увімкнено, але бракує частин, потрібних для тюнінгу.

## readiness.rs (logging parameters)

readiness-imu-raw-off = Вимкнути запис IMU_RAW, який конфліктує з пакетним семплером
readiness-add-logging = Додати запис { $list } (потрібно для аналізу PID і висіння)
readiness-raw-log = Писати основний гіроскоп до і після фільтрації (4.5+, плати H7; на платах F4/F7 натомість INS_LOG_BAT_MASK=1 і INS_LOG_BAT_OPT=4)
readiness-batch-off = Пакетний семплер вимкнено: замість нього використовується запис сирого IMU
readiness-batch-first-imu = Пакетний запис першого IMU для аналізу шуму
readiness-batch-pre-post = Записувати гіроскоп до і після фільтрації

## config.rs

config-set = Не задано
config-x-props = X (пропи всередину)
config-h-x-props-out = H (X, пропи назовні)
config-betaflight-x-props = BetaFlight X (пропи всередину)
config-betaflight-x-reversed-props = BetaFlight X (пропи назовні)
config-props-front-motors-spin = Пропи всередину: передні мотори вгорі обертаються назустріч один одному. Пропи назовні: один від одного. Перевірка моторів це підтвердить.
config-esc-protocol = Протокол ESC
config-dshot-current-blheli-am = DShot600 для сучасних ESC з BLHeli_32, AM32 і Bluejay; Normal PWM для старіших.
config-esc-firmware = Прошивка ESC
config-lets-ardupilot-reverse-motors = Дозволяє ArduPilot програмно змінювати напрямок моторів і читати розширену телеметрію (EDT).
config-motor-outputs = Увімкнено, виходи моторів { $v1 }
config-bidirectional-dshot = Двонаправлений DShot
config-escs-report-rpm-signal = ESC передають оберти сигнальним дротом, тож фільтр шуму стежить за швидкістю моторів. Потрібна прошивка ESC, що це підтримує (Bluejay, BLHeli_32, AM32).
config-motor-poles = Полюси мотора
config-count-magnets-bell-most = Порахуйте магніти в дзвоні: 14 у більшості 5-дюймових моторів, 12 у багатьох малих, 24-28 у великих. Хибна кількість полюсів дає хибні оберти.
config-spin-when-armed = Оберти після армінгу
config-throttle-motors-idle-once = Газ, на якому мотори крутяться одразу після армінгу. Має бути нижчим за Мінімальні оберти.
config-spin-minimum = Мінімальні оберти
config-lowest-throttle-flight-high = Найменший газ у польоті: достатній, щоб жоден мотор не зупинявся і не заїкався. Приблизно на 0,03 вище Обертів після армінгу.
config-esc-passthrough = ESC passthrough
config-motor-outputs-2 = Увімкнено для виходів моторів
config-lets-esc-configuration-tools = Дозволяє програмам налаштування ESC (AM32 Configurator, esc-configurator.com для Bluejay, BLHeliSuite32) зв'язуватися з ESC через польотний контролер. Потрібен DShot.
config-passthrough-connection = З'єднання для passthrough
config-console-usb-port-telemetry = Console — це USB-порт. Канал MAVLink радіомодема телеметрії — лише якщо налаштовуєте ESC через радіо.
config-board-orientation = Орієнтація плати
config-how-flight-controller-mounted = Як встановлено польотний контролер: None, коли його стрілка дивиться вперед і він не перевернутий. Після зміни перекалібруйте акселерометр.
config-battery-monitor = Монітор батареї
config-analog-voltage-current-most = Analog Voltage and Current для більшості польотних контролерів із датчиком струму.
config-escs-motors = ESC і мотори
config-esc-configuration = Налаштування ESC
config-frame-isn-t-set = Раму не задано
config-choose-frame-layout-write = Виберіть раму і її схему, запишіть і перезавантажте. Без цього армінг неможливий.
config-layout-y-quad = Схема Y4 на квадрокоптері
config-y-has-two-motors = У Y4 два мотори спереду і два один над одним ззаду. Для квадрокоптера з чотирма променями виберіть X або BetaFlight X (пропи всередину), або H чи BetaFlight X (пропи назовні).
config-only-motors-have-output = Лише { $have } з { $n } моторів мають вихід
config-set-servon-function-outputs = Задайте SERVOn_FUNCTION на виходах, до яких під'єднані ESC (33 для мотора 1, 34 для мотора 2…); потім перевірка моторів перевірить порядок.
config-bidirectional-dshot-without-dshot = Двонаправлений DShot увімкнено без DShot
config-only-works-dshot-protocol = Він працює лише з протоколом DShot: виберіть DShot300 або DShot600, або вимкніть його.
config-bidirectional-dshot-covers-outputs = Двонаправлений DShot охоплює виходи { $v1 }, але мотори на { $v2 }
config-every-motor-output-should = Кожен вихід мотора має передавати оберти, інакше фільтр шуму стежить лише за частиною моторів.
config-esc-firmware-set = Прошивку ESC не задано
config-set-ardupilot-can-reverse = Коли її задано, ArduPilot може програмно змінювати напрямок моторів (без перепаювання) і читати розширену телеметрію.
config-esc-passthrough-without-dshot = ESC passthrough увімкнено без DShot
config-esc-configuration-tools-only = Програми налаштування ESC дістаються до ESC, лише коли польотний контролер керує ними через DShot.
config-spin-when-armed-isn = Оберти після армінгу ({ $arm }) не нижчі за Мінімальні оберти ({ $min })
config-ardupilot-refuses-arm-keep = ArduPilot відмовляється армитися. Тримайте Мінімальні оберти приблизно на 0,03 вище Обертів після армінгу.
config-no-battery-monitor = Немає монітора батареї
config-without-there-s-no = Без нього немає напруги батареї, аварійної дії при низькому заряді і компенсації тяги за напругою. Більшість польотних контролерів вимірюють напругу і струм.
config-battery-capacity-set = Ємність батареї не задано
config-set-pack-s-capacity = Задайте ємність батареї, щоб працювали залишок у відсотках і аварійна дія за ємністю.
config-off = Вимкнено
config-capacity = Ємність
config-group-frame = Рама
config-group-board = Плата
config-group-battery = Батарея

## serial.rs

serial-gps-receiver-ardupilot-finds = Приймач GPS (ArduPilot сам визначає його швидкість)
serial-expresslrs-receiver = Приймач ExpressLRS
serial-crsf-kbaud-link-quality = CRSF на 420 кбод, якість зв'язку як RSSI, без повідомлень про режим на пульт
serial-tbs-crossfire-tracer-receiver = Приймач TBS Crossfire / Tracer
serial-crsf-link-quality-rssi = CRSF, якість зв'язку як RSSI
serial-digital-video-osd = OSD цифрового відео
serial-dji-o-o-walksnail = DJI O3/O4, Walksnail або HDZero: OSD через MSP DisplayPort
serial-esc-telemetry = Телеметрія ESC
serial-blheli-am-telemetry-wire = Дріт телеметрії BLHeli/AM32: оберти, струм, температура
serial-telemetry-radio = Радіомодем телеметрії
serial-sik-rfd-radio-mavlink = Радіомодем SiK або RFD900: MAVLink на 57600
serial-mavlink = MAVLink 115200
serial-wifi-bridge-elrs-backpack = WiFi-міст, ELRS backpack або бортовий комп'ютер
serial-turn-port-off = Вимкнути порт
serial-receiver-signal = приймач: сигнал є
serial-receiver-no-signal = приймач: немає сигналу
serial-receiving-sending = отримує { $v1 }, надсилає { $v2 }
serial-receiver-rc-input = Приймач (RC-вхід)
serial-rc-input = RC-вхід
serial-displayport-osd = DisplayPort OSD
serial-dji-fpv = DJI FPV
serial-set = { $what } задано на { $v1 }
serial-only-one-port-can = Таке може бути лише на одному порту. Вимкніть його на портах, де нічого такого не під'єднано.
serial-no-port-set-gps = Жоден порт не задано для GPS
serial-gps-turned-but-no = GPS увімкнено, але жоден послідовний порт його не слухає. Виберіть порт, до якого він під'єднаний, і налаштуйте його як GPS.
serial-gps = GPS
serial-receiver = приймач
serial-nothing-arrives-serial = На SERIAL{ $v1 } ({ $what }) нічого не надходить
serial-serial-receives-no-data = SERIAL{ $v1 }{ $v2 } не отримує даних. Перевірте, що { $what } має живлення і його TX іде на RX-пад цього порту на польотному контролері (TX до RX, RX до TX), або що він не під'єднаний до іншого порту.
serial-data-arrives-serial-which = На SERIAL{ $v1 } надходять дані, хоча його вимкнено
serial-something-sends-if-you = Щось надсилає на нього { $v1 }. Якщо ви під'єднали туди пристрій, налаштуйте порт для нього.
serial-board-has-no-serial = Ця плата не має SERIAL{ $n }.
serial-serial-usb-port-only = SERIAL0 — це USB-порт: він працює лише з MAVLink.
serial-rc-input-from-receiver = RC-вхід від приймача
serial-displayport-osd-2 = DisplayPort OSD
serial-esc-telemetry-2 = Телеметрія ESC
serial-mavlink-telemetry-radio = MAVLink для радіомодема телеметрії
serial-unknown-setup = Невідоме налаштування «{ $id }».
serial-serial-already-has-set = Це вже є на SERIAL{ $other }: спершу задайте тому порту щось інше (або «Нічого»).
serial-serial-does = SERIAL{ $n }: { $what }
serial-serial = SERIAL{ $n } на { $v1 }
serial-standard-wiring-inverted-tx = Стандартне підключення: без інверсії, TX і RX не переставлені
serial-turn-gps-type-detected = Увімкнути GPS, тип визначається автоматично
serial-signal-strength-from-receiver = Рівень сигналу з якості зв'язку приймача
serial-expresslrs-kbaud-no-crsf = ExpressLRS: 420 кбод, без повідомлень про режим через CRSF
serial-osd-drawn-video-system = OSD малює відеосистема (MSP DisplayPort)
serial-nothing = Нічого
serial-nothing-lower = нічого

## gps.rs

gps-rtk-float = RTK float
gps-rtk-fixed = RTK fixed
gps-receiver-default = типові для приймача
gps-gps-off = GPS вимкнено ({ $v1 } = 0)
gps-without-gps-only-stabilize = Без GPS працюють лише Stabilize, AltHold та інші режими, яким не потрібна позиція, і немає повернення додому. Якщо його вимкнули через підміну сигналу, увімкніть знову там, де GPS можна довіряти.
gps-turn-gps-type-detected = Увімкнути GPS, тип визначається автоматично (після перезавантаження)
gps-no-serial-port-set = Жоден послідовний порт не задано для GPS: налаштуйте порт, до якого під'єднано GPS, як GPS (Послідовні порти), потім перезавантажте.
gps-nothing-answers-check-wiring = Ніщо не відповідає{ $v1 }. Перевірте підключення (TX GPS до RX польотного контролера, RX до TX, 5 В і земля) і що GPS має живлення: його світлодіод зазвичай блимає. ArduPilot сам визначає швидкість.
gps-gps-isn-t-detected = GPS { $n } не виявлено
gps-gps-uses-only-one = GPS { $n } використовує лише одну супутникову систему ({ $v1 } супутників)
gps-more-systems-galileo-beidou = Більше систем (Galileo, BeiDou, ГЛОНАСС) дають більше супутників і стабільнішу позицію. Якщо залишити вибір приймачу, він використає свої типові налаштування — кілька систем на сучасних модулях u-blox.
gps-use-receiver-s-default = Використовувати типові супутникові системи приймача
gps-puts = {" "}і показує його в { $la }, { $lo }
gps-gps-says-vehicle-moves = GPS каже, що дрон рухається зі швидкістю { $v1 } м/с, хоча він стоїть: підміна або несправність
gps-gps-reports-m-s = GPS повідомляє { $v1 } м/с{ $at }. Якщо дрон не там, приймач отримує підроблені супутникові сигнали. EKF нахиляє оцінку положення, щоб пояснити хибну швидкість, у кожному польотному режимі: так не літайте. Щоб літати тут, вимкніть GPS (нижче), перезавантажте і літайте в Stabilize або AltHold, або винесіть GPS на перемикач.
gps-gps-puts-vehicle-km = GPS показує дрон за { $km } км від місця, де його бачили востаннє
gps-gps-was-trusted-now = { $v1 } GPS довіряли в { $v2 }, { $v3 }; тепер він каже { $la }, { $lo }. Якщо ви туди не їздили, GPS підмінено: вимкніть його або винесіть на перемикач. Якщо дрон справді тут, скажіть про це, і ArduTune запам'ятає нове місце.
gps-hdop-above-ardupilot-asks = HDOP { $v1 } вищий за { $hdop_good }, якого вимагає ArduPilot
gps-arming-position-modes-loiter = Армінг у режимах з позицією (Loiter, PosHold, RTL, Auto) заборонено, доки він не знизиться. Зачекайте на більше супутників, з чистим видом на небо.
gps-position-accuracy-m = Точність позиції { $v1 } м
gps-position-modes-drift-inaccurate = З неточним GPS режими з позицією дрейфують. Дайте йому кілька хвилин і чисте небо.
gps-no-d-fix-after = Немає 3D-фіксу після п'яти хвилин
gps-waiting-d-fix = Чекаємо на 3D-фікс
gps-outdoors-clear-sky-fix = Надворі з чистим небом фікс займає хвилину-дві. Перевірте, що GPS бачить небо (не під карбоном і не біля відеопередавача) і що ввімкнено потрібні супутникові системи.
gps-usually-under-minute-outdoors = Зазвичай менше хвилини надворі з чистим небом; холодний старт може тривати кілька хвилин. У приміщенні фіксу не буде.
gps-horizontal-position = Горизонтальна позиція
gps-ekf-reports-gps-glitch = EKF повідомляє про збій GPS
gps-gps-position-jumped-away = Позиція GPS стрибнула від місця, де її очікував EKF, тож EKF поки що перестав їй довіряти. Часто це багатопроменеве відбиття біля будівель або завади; повторні збої на нерухомому дроні вказують на підміну сигналу або погане розташування антени.
gps-ekf-rejects-gps = EKF відкидає GPS { $v1 }
gps-test-ratio-above-gps = Його тестове співвідношення понад 1: GPS не узгоджується з іншими датчиками. На нерухомому дроні це означає несправний або підмінений GPS.
gps-ardupilot-doesn-t-configure = ArduPilot не налаштовує GPS (GPS_AUTO_CONFIG = 0)
gps-update-rate-satellite-systems = Тоді частота оновлення і супутникові системи нижче беруться із власних збережених налаштувань приймача, а не з цих параметрів.
gps-receiver-type = Тип приймача
gps-satellite-systems = Супутникові системи
gps-update-rate = Частота оновлення
gps-antenna-offset-forward = Зміщення антени вперед
gps-antenna-offset-right = Зміщення антени вправо
gps-antenna-offset-down = Зміщення антени вниз
gps-ardupilot-configures-receiver = ArduPilot налаштовує приймач
gps-hdop-arm-position-modes = HDOP для армінгу в режимах з позицією
gps-two-gps = З двома GPS
gps-main-gps = Основний GPS
gps-fix-none = немає GPS
gps-fix-no-fix = немає фіксу
gps-fix-2d = 2D-фікс
gps-fix-3d = 3D-фікс
gps-fix-other = фікс
gps-ratio-velocity = Швидкість
gps-ratio-height = Висота
gps-ratio-compass = Компас
gps-group-general = Загальні

## motors.rs

motors-vehicle-has-no-frame = У цього дрона немає FRAME_TYPE.
motors-ardutune-only-switches-between = ArduTune перемикає лише між схемою та її оберненою версією (FRAME_TYPE { $now } не має такої як { $frame_type }).
motors-matches-motors-turn-other = { $name }: відповідає моторам, що обертаються в інший бік (діє після перезавантаження)
motors-spin-cw = за годинниковою
motors-spin-ccw = проти годинникової
motors-front = спереду
motors-front-right = спереду праворуч
motors-right = праворуч
motors-back = ззаду
motors-left = ліворуч
motors-back-right = ззаду праворуч
motors-back-left = ззаду ліворуч
motors-front-left = спереду ліворуч
motors-set-frame-class-quad = Спершу задайте FRAME_CLASS (1 = квадрокоптер) і FRAME_TYPE, потім перезавантажте.
motors-frame-type-y-two = FRAME_TYPE 19 — це Y4: два мотори спереду і два один над одним ззаду, з іншим міксуванням, ніж у X. Квадрокоптер із чотирма променями з такою схемою може перекинутися або закрутитися на зльоті. Попередні версії ArduTune помилково пропонували 19 як «BetaFlight X reversed»: насправді це 18. Перемкніть на тип рами, що відповідає вашому квадрокоптеру, перезавантажте і знову перевірте мотори.
motors-ardutune-knows-expected-motor = ArduTune знає очікувану схему моторів лише для квадрокоптерів.
motors-expected-results-motor-tests = Очікувані результати для { $n } перевірок моторів.
motors-nothing-spun-test = На перевірці { $v1 } нічого не оберталося
motors-check-battery-connected-escs = Перевірте, що під'єднано батарею (вона потрібна ESC), сигнальний дріт ESC і що вихід має функцію мотора (SERVOn_FUNCTION). Потім перевірте знову.
motors-result-names-motor-position = Результат називає положення мотора, якого немає.
motors-two-tests-spun-motor = Дві перевірки крутили мотор «{ $v1 }»
motors-each-test-spins-one = Кожна перевірка крутить один мотор, тож одна з відповідей хибна. Перевірте ще раз і уважно дивіться.
motors-motor-has-no-output = Мотору { $v1 } не призначено виходу (SERVOn_FUNCTION { $v2 }).
motors-test-spun-motor-instead = Перевірка { $v1 } крутила мотор «{ $v2 }» замість «{ $v3 }»
motors-output-wired-motor-should = Вихід { $output } під'єднано до мотора «{ $v1 }»: він має керувати мотором { $v2 } (SERVO{ $output }_FUNCTION = { $v3 }).
motors-motor-spins-should-spin = Мотор «{ $v1 }» обертається { $v2 }, а має { $v3 }
motors-reverse-software-output-servo = Змініть напрямок програмно (вихід { $output } у SERVO_BLH_RVMASK) або поміняйте місцями будь-які два з трьох дротів мотора.
motors-swap-any-two-three = Поміняйте місцями будь-які два з трьох дротів мотора або змініть напрямок у конфігураторі ESC.
motors-direction-motor-recorded = Напрямок мотора «{ $v1 }» не вказано
motors-output-drives-motor-motor = Вихід { $output } керує мотором у положенні мотора { $motor }
motors-every-motor-turns-other = Усі мотори обертаються в інший бік: це { $name }
motors-frame-type-so-ardupilot = FRAME_TYPE дорівнює { $v1 } ({ $v2 }), тож ArduPilot керуватиме рисканням навпаки і дрон закрутиться на зльоті. Задайте FRAME_TYPE = { $to } і перезавантажте. Якщо ви хотіли інший напрямок, натомість змініть напрямок усіх чотирьох моторів і переверніть пропелери.
motors-matches-way-motors-turn = { $name }: відповідає напрямку обертання моторів (діє після перезавантаження)
motors-reverse-motor-output-takes = Змінити напрямок мотора на виході { $list } (діє після перезавантаження)
motors-every-motor-right-place = Кожен мотор на своєму місці й обертається в правильний бік
motors-fit-propellers-match-each = Встановіть пропелери відповідно: передній край кожного пропелера (вищий бік) іде в напрямку обертання його мотора. Неправильний пропелер жене повітря вгору.
motors-ardutune-can-fix-software = ArduTune може виправити це програмно
motors-run-motor-test-again = { $names }. Потім знову перевірте мотори для підтвердження.

## rc.rs

rc-pos-mode-switch = режим перемикача режимів
rc-pos-keep = без змін
rc-pos-off = вимк.
rc-pos-disarm = дизармити
rc-pos-arm = заармити
rc-pos-arm-airmode = заармити, AirMode увімк.
rc-pos-motors-allowed = мотори дозволено
rc-pos-motors-stopped = мотори зупинено
rc-pos-gps-on = GPS увімк.
rc-pos-gps-off = GPS вимк.
rc-pos-fence-off = геозону вимк.
rc-pos-fence-on = геозону увімк.
rc-pos-release = відпустити
rc-pos-grab = захопити
rc-pos-photo = зробити фото
rc-pos-parachute-off = парашут вимк.
rc-pos-parachute-armed = парашут готовий
rc-pos-parachute-release = випустити парашут
rc-pos-sources-1 = набір джерел 1
rc-pos-sources-2 = набір джерел 2
rc-pos-sources-3 = набір джерел 3
rc-knob-s-lowest-value = Найменше значення крутилки має бути нижчим за найбільше.
rc-firmware-has-no-transmitter = Ця прошивка не має налаштування з пульта (TUNE).
rc-channel-already-tuning-knob = Канал { $other } уже є крутилкою налаштування: спершу приберіть її там.
rc-knob-tunes = Крутилка налаштовує { $name }
rc-value-knob-all-way = Значення з крутилкою повністю внизу
rc-value-knob-all-way-2 = Значення з крутилкою повністю вгорі
rc-flight-mode = Польотний режим
rc-radio-failsafe-value-s = Значення аварійної дії радіо ({ $fs } µs) не нижче найменшого газу ({ $min } µs)
rc-failsafe-would-trigger-throttle = Аварійна дія спрацює при опущеному газі. Задайте FS_THR_VALUE приблизно на 10 µs нижче мінімуму газу або перекалібруйте.
rc-radio-isn-t-calibrated = Пульт не відкалібровано
rc-sticks-still-have-default = Стіки досі мають типовий діапазон 1100-1900 µs: відкалібруйте пульт нижче.
rc-channel-didn-t-move = Канал { $v1 } не пройшов увесь діапазон: проведіть кожен стік до всіх його країв і спробуйте ще раз.
rc-channel-lowest = Канал { $ch }: найменше
rc-channel-highest = Канал { $ch }: найбільше
rc-channel-centre = Канал { $ch }: центр
rc-radio-failsafe-below-new = Аварійна дія радіо нижче нового найменшого газу

## switch.rs
switch-pos-up = угорі
switch-pos-down = унизу

switch-channel-doesn-t-exist = Каналу { $ch } немає: ArduPilot читає канали 1-16.
switch-channel-stick-roll-pitch = Канал { $ch } — це стік (крен, тангаж, газ або рискання).
switch-channel-selects-flight-mode = Канал { $ch } вибирає польотний режим (FLTMODE_CH).
switch-vehicle-has-no-rc = У цього дрона немає RC{ $ch }_OPTION.
switch-channel-already-does-rc = Канал { $ch } уже виконує «{ $v1 }» (RC{ $ch }_OPTION = { $o }).
switch-no-radio-input-turn = Немає сигналу з пульта: увімкніть пульт (і приймач: на багатьох платах він живиться лише від батареї).
switch-no-switch-moved-flip = Жоден перемикач не рухався. Кілька разів перемкніть перемикач з краю в край, поки ArduTune стежить.
switch-choose-another-switch = { $why } Виберіть інший перемикач.
switch-several-channels-moved-flip = Рухалися кілька каналів ({ $v1 }): перемикайте лише один перемикач.
switch-vehicle-has-no-rc-2 = У цього дрона немає RC{ $ch }_OPTION.
switch-channel-no-longer-does = Канал { $ch } більше не виконує «{ $v1 }»
switch-channel-turns-gps-off = Канал { $ch } вимикає GPS угорі й вмикає внизу
switch-channel = Канал { $ch }: { $v1 }
switch-two-positions-need-two = Двом положенням потрібні два різні канали.
switch-switch-channel-high = Перемикач { $pos } (канал { $ch } угорі): { $v1 }

## arming.rs sensors
arming-sensor-gyro = гіроскоп
arming-sensor-accelerometer = акселерометр
arming-sensor-compass = компас
arming-sensor-barometer = барометр
arming-sensor-gps = GPS
arming-sensor-motors = виходи моторів
arming-sensor-rc = RC-приймач
arming-sensor-gyro2 = другий гіроскоп
arming-sensor-accel2 = другий акселерометр
arming-sensor-compass2 = другий компас
arming-sensor-ahrs = оцінка положення (AHRS)
arming-sensor-logging = запис логів
arming-sensor-battery = батарея
arming-sensor-proximity = датчик відстані

## arming.rs

arming-no-rc-receiver-signal = Немає сигналу RC-приймача
arming-power-receiver-many-boards = Подайте живлення на приймач (на багатьох платах він живиться лише від батареї), перевірте, що він забінджений (світлодіод світить постійно) і що його TX іде на RX-пад послідовного порту, заданого як RC-вхід (SERIALn_PROTOCOL = 23).
arming-arming-which-needs-gps = Армінг у { $v1 }, якому потрібна позиція GPS
arming-switch-stabilize-althold-arm = Перемкніться на Stabilize або AltHold, щоб армитися без фіксу GPS.
arming-most-likely-caused-false = Найімовірніше, це через хибні дані GPS (див. вище): нічого не перекалібровуйте через це. Коли GPS буде в порядку (або вимкнений) і дрон перезавантажено, перевірте знову. { $v1 }
arming-compass-reading-doesn-t = Показ компаса не відповідає магнітному полю Землі тут
arming-two-attitude-estimates-disagree = Дві оцінки положення не збігаються
arming-accelerometer-gyro-check-failed = Перевірка акселерометра або гіроскопа не пройшла
arming-flight-controller-thinks-radio = Польотний контролер вважає, що триває калібрування пульта
arming-radio-check-failed = Перевірка пульта не пройшла
arming-logging-sd-card-failed = Запис логів на SD-карту не працює
arming-no-usable-gps-position = Немає придатної позиції GPS
arming-battery-check-failed = Перевірка батареї не пройшла
arming-safety-switch-4 = Кнопку безпеки не натиснуто
arming-motor-frame-setup-check = Перевірка налаштування моторів або рами не пройшла
arming-throttle-check-failed = Перевірка газу не пройшла
arming-compass-orient-so-gps = {" "}COMPASS_ORIENT дорівнює 0, тож стрілка модуля GPS/компаса має дивитися вперед.
arming-compass-orient-check-matches = {" "}COMPASS_ORIENT дорівнює { $o }; перевірте, що це відповідає встановленню компаса.
arming-reboot-vehicle-level-still = Перезавантажте з дроном на рівній поверхні й нерухомим. Поганий компас теж може нахиляти оцінку положення EKF, тож спершу виправте проблеми з компасом. Якщо не минає, відкалібруйте акселерометри.
arming-calibrate-accelerometers-vehicle-level = Відкалібруйте акселерометри (на кроці рівня дрон має стояти рівно) і перезавантажте. Помилки «Inconsistent», що лишаються після цього, вказують на несправний IMU або сильну вібрацію на столі.
arming-close-any-ground-station = Закрийте сторінку калібрування пульта в наземній станції (Mission Planner, QGroundControl), потім перезавантажте польотний контролер.
arming-calibrate-radio-ground-station = Відкалібруйте пульт у наземній станції і перевірте, що значення аварійної дії за газом (FS_THR_VALUE) нижче найменшого газу, який надсилає ваш пульт.
arming-insert-sd-card-formatted = Вставте SD-карту, відформатовану у FAT32 (найнадійніше 32 ГБ або менше), і перезавантажте: карта визначається лише при ввімкненні. Якщо все одно не працює, спробуйте іншу карту.
arming-connect-flight-battery-if = Під'єднайте польотну батарею. Якщо вона під'єднана й заряджена, перевірте монітор батареї (BATT_MONITOR, калібрування напруги) і напругу армінгу (BATT_ARM_VOLT).
arming-press-safety-switch-gps = Натисніть кнопку безпеки на GPS, доки її світлодіод не світитиме постійно, або вимкніть кнопку через BRD_SAFETY_DEFLT = 0, якщо її немає.
arming-check-frame-class-frame = Перевірте FRAME_CLASS і FRAME_TYPE, виходи моторів (SERVOn_FUNCTION) і протокол ESC (MOT_PWM_TYPE).
arming-put-throttle-stick-all = Перед армінгом опустіть стік газу повністю донизу.
arming-see-ardupilot-s-pre = Пошукайте це повідомлення в документації ArduPilot про перевірки перед армінгом.
arming-rtk-float = RTK float
arming-rtk-fixed = RTK fixed
arming-serial-baud = SERIAL{ $n } ({ $v1 } бод)
arming-towards = {" "}у напрямку { $c }°
arming-puts-m-altitude = {" "}і показує його в { $lat }, { $lon }, на висоті { $alt } м
arming-gps-says-vehicle-moving = GPS каже, що дрон рухається зі швидкістю { $speed } м/с, хоча він стоїть: GPS підмінено або він несправний
arming-turn-gps-off-ekf = Вимкнути GPS: EKF перестане використовувати його хибні позицію і швидкість (після перезавантаження)
arming-land-when-radio-link = Сідати при втраті радіозв'язку (повернення додому потребує GPS)
arming-land-battery-return-home = Сідати при рівні батареї «{ $what }» (повернення додому потребує GPS)
arming-gps-turned-off-gps = GPS вимкнено (GPS1_TYPE = 0)
arming-set-gps-type-gps = Задайте GPS1_TYPE (GPS_TYPE до версії 4.6) = 1 (авто) і перезавантажте.
arming-no-serial-port-set = Жоден послідовний порт не налаштовано для GPS
arming-find-which-serialn-your = З'ясуйте, до якого SERIALn під'єднано GPS (документація плати зіставляє пади UART з номерами SERIAL), задайте SERIALn_PROTOCOL = 5 і перезавантажте.
arming-check-can-wiring-can = Перевірте підключення CAN і що порт CAN увімкнено для DroneCAN (CAN_P1_DRIVER = 1, CAN_D1_PROTOCOL = 1), потім перезавантажте.
arming-no-gps-detected = GPS не виявлено{ $on }
arming-on-ports = {" "}на { $ports }
arming-common-causes-indoors-under = Поширені причини: у приміщенні чи під дахом, модуль щойно ввімкнено (перший фікс може тривати кілька хвилин, довше після зберігання або далекої поїздки), або завади від відеопередавача, пристроїв USB 3 чи самого польотного контролера: спробуйте з вимкненим VTX і піднявши GPS подалі від іншої електроніки.
arming-gps-connected-but-sees = GPS під'єднано, але він не бачить супутників
arming-go-outside-clear-view = Вийдіть надвір, де видно небо, і зачекайте кілька хвилин. { $interference }
arming-gps-sees-satellite-but = { $sats ->
    [one] GPS бачить { $sats } супутник, але фіксу ще немає
    [few] GPS бачить { $sats } супутники, але фіксу ще немає
   *[other] GPS бачить { $sats } супутників, але фіксу ще немає
}
arming-wait-clear-view-sky = Зачекайте там, де видно небо. { $interference }
arming-only-d-fix = Лише 2D-фікс
arming-d-fix-needs-more = Для 3D-фіксу потрібно більше супутників. { $interference }
arming-fix-accurate-enough-yet = Фікс ще недостатньо точний (HDOP { $v1 })
arming-ardupilot-wants-hdop-below = ArduPilot вимагає HDOP нижче { $v1 } (GPS_HDOP_GOOD). Зачекайте ще трохи там, де видно небо.
arming-gps-has-fix-but = GPS має фікс, але оцінка позиції ще не готова
arming-wait-minute-ekf-settle = Зачекайте хвилину, поки EKF стабілізується. Якщо є проблема з компасом, спершу виправте її.
arming-throttle-input-s-below = Газ ({ $thr } µs) нижчий за значення аварійної дії
arming-recalibrate-radio-lower-fs = Перекалібруйте пульт або зменште FS_THR_VALUE нижче найменшого газу вашого пульта.
arming-throttle-isn-t-bottom = Газ не внизу ({ $thr } µs, мінімум { $min })
arming-put-throttle-stick-all-2 = Для армінгу опустіть стік газу повністю донизу. Якщо він унизу, перекалібруйте пульт.
arming-reported-unhealthy = Несправні за звітом: { $v1 }
arming-these-usually-match-problems = Зазвичай це ті самі проблеми, що й вище; виправлення їх прибирає й ці.
arming-now-switch-off-again = {" "}Зараз він увімкнений: вимкніть і ввімкніть знову, бо армінгу потрібна зміна положення.
arming-off-now = {" "}Зараз він вимкнений.
arming-arm-switch-channel-flip = Перемикач армінгу на каналі { $ch }: перемкніть його знизу вгору.{ $position }
arming-sticks-throttle-down-yaw = Стіки: газ донизу і рискання вправо на 2 с (дизарм перемикачем або з наземної станції).
arming-sticks-throttle-down-yaw-2 = Стіки: газ донизу і рискання вправо на 2 с для армінгу, рискання вліво для дизарму.
arming-no-arm-switch-stick = Немає ні перемикача армінгу, ні армінгу стіками: армтеся з наземної станції.

## Поради калібрування компаса (крейт link)
compass-advice-fit = Показання не лягли на правильну сферу: зазвичай поруч метал або дроти під струмом, або дрон не обертали в усіх напрямках. Відійдіть від сталі, столів і автомобілів і спробуйте ще раз, повільно.
compass-advice-radius = Виміряна сила поля не відповідає вашому місцю: сильні завади (дроти батареї, мотори, сталь поруч) або несправний компас. Калібруйте подалі від металу; якщо не минає, відсуньте компас від силових дротів.
compass-advice-orientation = Схоже, компас встановлено під іншим кутом, ніж каже COMPASS_ORIENT. Перевірте, що стрілка модуля GPS/компаса дивиться вперед, або дозвольте ArduPilot визначити це (COMPASS_AUTO_ROT = 2) і відкалібруйте знову.
compass-advice-offsets = Зміщення завеликі: щось магнітне розташоване близько до компаса. Відсуньте компас від батареї, силових дротів і моторів.
compass-advice-scaling = Осі масштабуються дуже по-різному: зазвичай через завади під час калібрування. Спробуйте ще раз подалі від металу.
compass-advice-large-offsets = Відкалібровано, але зміщення великі (понад 600): магнітна деталь або силовий дріт розташовані близько до компаса і можуть заважати в польоті, коли змінюється струм.

## autotune.rs

autotune-vehicle-has-starting-values = Дрон має початкові значення для { $v1 }-дюймових пропелерів.
autotune-value-s-differ-from = Значень, що відрізняються від початкових для { $v2 }-дюймових пропелерів: { $v1 }.
autotune-enter-prop-size-compare = Вкажіть розмір пропелерів, щоб порівняти з початковими значеннями.
autotune-starting-values = Початкові значення
autotune-noise-filter = Фільтр шуму
autotune-harmonic-notch-filter = Гармонічний режекторний фільтр увімкнено.
autotune-fly-hover-open-log = Зробіть висіння, відкрийте його лог і налаштуйте за ним гармонічний режекторний фільтр (Фільтри).
autotune-optional-quick-first-tune = Необов'язково: швидкий перший тюн коефіцієнтів швидкості у висінні, до AutoTune.
autotune-hover-mode-loiter-althold = Режим висіння (Loiter або AltHold) і AutoTune на перемикачах: можна летіти на тюн.
autotune-put-loiter-althold-autotune = Винесіть Loiter або AltHold і AutoTune на перемикачі (перевірки нижче).
autotune-check-result = Перевірте результат
autotune-open-autotune-flight-s = Відкрийте лог польоту з AutoTune: що збережено і реакція на крок до і після (PID).
autotune-neither-loiter-nor-althold = Ні Loiter, ні AltHold немає на перемикачі режимів
autotune-autotune-started-from-hover = AutoTune запускають із висіння, що тримає висоту. З Loiter (або PosHold) він також тримає позицію, тож не дрейфує з вітром, поки смикається; AltHold працює без GPS. Задайте одне з них на положенні перемикача режимів (сторінка Канали).
autotune-loiter-isn-t-flight = Loiter немає на перемикачі режимів
autotune-started-from-althold-autotune = Запущений з AltHold, AutoTune не тримає позицію: він дрейфує з вітром, і кожна корекція ставить його на паузу, тож тюн триває довше. Запущений з Loiter (або PosHold) з добрим фіксом GPS, він сам тримає позицію.
autotune-autotune-isn-t-switch = AutoTune немає на перемикачі
autotune-put-autotune-two-three = Винесіть AutoTune на дво- або трипозиційний перемикач: угорі запускає тюн, унизу зупиняє і повертає старі коефіцієнти.
autotune-harmonic-notch-filter-off = Гармонічний режекторний фільтр вимкнено
autotune-autotune-pushes-gains-high = AutoTune піднімає коефіцієнти так високо, як дозволяє шум. Без режекторного фільтра шум моторів їх обмежує, або тюн коливається. Спершу налаштуйте його за логом висіння.
autotune-battery-voltage-compensation-off = Компенсацію напруги батареї вимкнено
autotune-without-gains-autotune-finds = Без неї коефіцієнти, які AutoTune знайде на повній батареї, будуть зависокі на розрядженій. Початкові значення задають MOT_BAT_VOLT_MAX і MOT_BAT_VOLT_MIN за батареєю.
autotune-thrust-curve-doesn-t = Крива тяги не відповідає розміру пропелерів
autotune-wrong-mot-thst-expo = Хибний MOT_THST_EXPO змушує мотори реагувати нерівномірно по діапазону газу, і AutoTune не може це обійти. Початкові значення його задають.
autotune-spin-minimum-very-low = Мінімальні оберти дуже низькі
autotune-autotune-s-twitches-drop = Посмикування AutoTune опускають деякі мотори до мінімуму; нижче приблизно 0,05 вони можуть зупинитися або втратити синхронізацію. Збільште MOT_SPIN_MIN (Рама та обладнання).
autotune-hz-props-inches-more = 10 Гц для пропелерів від 13 дюймів (порада AutoTune в ArduPilot)
autotune-rate-filters-above-hz = Фільтри швидкості вище 10 Гц для великих пропелерів
autotune-ardupilot-s-autotune-page = Сторінка AutoTune в ArduPilot радить 10 Гц для фільтрів цілі й D по крену і тангажу на пропелерах від 13 дюймів.
autotune-hovers-near-bottom-throttle = Він висить біля нижньої межі газу
autotune-learned-hover-throttle-mot = Вивчений газ висіння { $v1 } (MOT_THST_HOVER). Тоді посмикування AutoTune опускають деякі мотори до мінімуму, де вони реагують повільно або зупиняються, і контролеру лишається мало запасу. Важча батарея, менші пропелери або мотори з нижчим KV піднімуть газ висіння; принаймні переконайтеся, що MOT_SPIN_MIN тримає всі мотори впевнено обертовими.
autotune-switch-tuning-logs-autotune = Увімкніть логи для тюнінгу на політ з AutoTune
autotune-them-log-shows-step = З ними лог показує реакцію на крок до і після, і шум, тож тюн можна перевірити. Коли закінчите тюнінг, поверніться до звичайних логів.
autotune-large-more-flexible-frame = 0,075 для великої, гнучкішої рами
autotune-ardupilot-s-default = Типове значення ArduPilot 0,1
autotune-roll-pitch-yaw = Крен, тангаж і рискання
autotune-large-props-gentler-autotune = Великі пропелери: м'якший AutoTune (0,075), і тюн може потребувати більше однієї батареї. Якщо батареї не вистачає на весь тюн, налаштовуйте одну вісь за політ: задайте Axes = Roll, летіть і збережіть, потім Pitch, потім Yaw.
autotune-ardupilot-s-defaults-suit = Типові значення ArduPilot підходять для цього розміру: повна агресивність і всі три осі за один політ (приблизно 5-10 хвилин посмикувань).
autotune-enter-prop-size-settings = Вкажіть розмір пропелерів, щоб отримати налаштування під дрон.
autotune-softer-response-if-tune = М'якша реакція, якщо тюн здається зажорстким (на малих акробатичних квадрокоптерах лишіть високе значення)
autotune-softer-yaw-if-feels = М'якше рискання, якщо воно здається зажорстким
autotune-yaw-i-tenth-yaw = I рискання — десята частина P рискання
autotune-less-pitch-overshoot-althold = Менше перерегулювання по тангажу в AltHold на великих пропелерах, після доброго тюну
autotune-turn-quiktune = Увімкнути QuikTune
autotune-tune-roll-pitch-yaw = Налаштовувати крен, тангаж і рискання
autotune-turn-lua-scripting-after = Увімкнути Lua-скрипти (після перезавантаження), щоб запускати скрипт QuikTune

## compare.rs

compare-after-filter-changes = {" "}після змін фільтрів
compare-after-filters = після фільтрів
compare-gyro-noise = Шум гіроскопа { $what }: { $a } → { $b } °/с ({ $p }%){ $why }.
compare-vibration = Вібрація: { $a } → { $b } м/с² ({ $p }%).
compare-axis-roll = крен
compare-axis-pitch = тангаж
compare-axis-yaw = рискання
compare-axis-roll-cap = Крен
compare-axis-pitch-cap = Тангаж
compare-axis-yaw-cap = Рискання
compare-before-filters = до фільтрів
compare-after-gain-changes = {" "}після змін коефіцієнтів ({ $v1 })
compare-overshoot = { $v1 }, перерегулювання: { $a }% → { $b }%{ $why }.
compare-delay-ms = { $v1 }, затримка: { $a } → { $b } мс{ $v2 }.
compare-rise-time-ms = { $v1 }, час наростання: { $a } → { $b } мс{ $why }.
compare-now-oscillates-hz = { $v1 }: тепер коливання на { $f } Гц{ $why }.
compare-oscillation-hz-gone = Коливання ({ $v1 }) на { $f } Гц зникли{ $why }.
compare-hover-throttle-different-pack = Газ висіння: { $v1 }% → { $v2 }% (інша батарея, вантаж чи пропелери, або заряд батареї).
compare-motor-balance-outputs-apart = Баланс моторів: розкид виходів { $a }% → { $b }% (зміщена батарея або вантаж його змінює).
compare-flight-includes-autotune-step = Цей політ містить AutoTune; реакція на крок береться з частин польоту поза AutoTune.
compare-no-clear-difference-from = Немає чіткої різниці з опорним польотом.
compare-pick-least-two-flights = Виберіть щонайменше два польоти для порівняння.

## Історія польотів (застосунок)
history-not-a-log = { $path } — не лог із теки логів ArduTune.
history-unknown-fc = Невідомий польотний контролер

## plot.rs
plot-noise-title = Спектр шуму гіроскопа (усі осі, { $selection })
plot-peak-motor = { $n }× мотор
plot-peak-fixed = фіксований
plot-peak-control = смуга керування
plot-peak-label = { $f } Гц { $what }
plot-tradeoff-title = Компроміс: затримка на { $hz } Гц проти залишку шуму понад 45 Гц
plot-incl-autotune = {" "}(разом з AutoTune)
plot-overshoot = { $label }: перерегулювання { $pct }%{ $note }
plot-after-filters = після фільтрів
plot-before-filters = до фільтрів
plot-flight = { $label } ({ $what })
plot-flight-reference = { $label }, опорний ({ $what })
plot-frequency = Частота (Гц)
plot-before = До фільтрів
plot-after = Після фільтрів
plot-motor-harmonic = Гармоніка моторів (вирізана)
plot-spectrogram = Спектрограма до фільтрів (лінія: оберти моторів)
plot-time-s = Час (с)
plot-time-ms = Час (мс)
plot-rate-target = Швидкість / ціль
plot-power = Потужність (дБ)
plot-db = дБ відн. (°/с)²/Гц
plot-delay = Затримка (градуси фази)
plot-noise-rms = Шум (°/с RMS)
plot-filters-title = Шум гіроскопа через фільтри (усі осі)
plot-pid-title = Реакція контуру швидкості на крок (відгук на одиничний крок цільової швидкості)
plot-noise-overlay-title = Шум гіроскопа за польотами (пунктир: режекторний фільтр кожного польоту)
plot-steps-overlay-title = Реакція на крок за польотами
plot-recorded = Записаний шум (до фільтрів)
plot-logged-after = Записано після фільтрів
plot-sim-current = Симуляція: поточні налаштування
plot-sim-recommended = Симуляція: рекомендовані
plot-sim-quieter = Симуляція: тихіші
plot-current = Поточні
plot-recommended = Рекомендовані
plot-quieter = Тихіші
plot-axis-roll = крен
plot-axis-pitch = тангаж
plot-axis-yaw = рискання
diagnose-ekf-velocity = швидкості
diagnose-ekf-position = позиції
diagnose-ekf-height = висоти
diagnose-ekf-compass = компаса

## readiness.rs

readiness-log = немає в лозі
readiness-copter-firmware-detected = Виявлено прошивку Copter.
readiness-firmware-older-than-some = Прошивка старша за 4.3: деяких опцій фільтрів і логування немає. Рекомендуємо оновити.
readiness-firmware-vehicle-type-unknown = Прошивка { $v1 }.{ $v2 }.{ $v3 } (тип апарата невідомий)
readiness-could-confirm-arducopter-log = Не вдалося підтвердити, що це лог ArduCopter; результати розраховані на мультикоптер.
readiness-copter-log = Не лог Copter: { $v1 }
readiness-ardutune-targets-multicopters-checks = ArduTune розрахований на мультикоптери; перевірки можуть не стосуватися цього апарата.
readiness-firmware-version-found = Версію прошивки не знайдено
readiness-log-has-no-firmware = У лозі немає стартового повідомлення прошивки (MSG) чи повідомлення VER; поради щодо параметрів можуть не відповідати вашій версії.
readiness-flight-found = Політ не знайдено
readiness-no-arming-events-motor = Немає подій армінгу чи виходів моторів; весь лог аналізується як політ.
readiness-armed-s-period-s = Заармлено { $flight_s } с, відрізків: { $v1 }
readiness-motors-running-s-period = Мотори працювали { $flight_s } с, відрізків: { $v1 }
readiness-enough-flight-time-analyse = Часу польоту достатньо для аналізу.
readiness-short-flight-aim-least = Короткий політ: прагніть щонайменше 60 с у повітрі.
readiness-arming-isn-t-recorded = Армінг у цьому лозі не записано, тож політ визначено за виходами моторів. { $detail }
readiness-messages-were-dropped-while = Під час запису втрачено повідомлень: { $dropped } (SD-карта заповільна або частота логування зависока)
readiness-corrupt-bytes-skipped = пропущено пошкоджених байтів: { $v1 }
readiness-messages-unreadable-formats = повідомлень з нечитабельним форматом: { $v1 }
readiness-corrupt-messages-dropped = відкинуто пошкоджених повідомлень: { $v1 }
readiness-file-ends-mid-message = файл обривається посеред повідомлення
readiness-log-intact = Лог цілий
readiness-messages-read = Прочитано повідомлень: { $v1 }.
readiness-log-has-gaps-damage = Лог має пропуски або пошкодження
readiness-no-vibration-data-vibe = Немає даних вібрації (VIBE)
readiness-enable-imu-bit-log = Увімкніть біт IMU в LOG_BITMASK. Вібрацію треба перевірити перед тюнінгом.
readiness-vibration-data-empty = Дані вібрації порожні
readiness-vibe-has-no-samples = VIBE не має вибірок під час польоту.
readiness-vibration-within-limits = Вібрація в межах норми.
readiness-vibration-elevated-check-prop = Вібрація підвищена: перед тюнінгом перевірте балансування пропелерів і кріплення польотного контролера.
readiness-vibration-too-high-tune = Вібрація зависока для надійного тюнінгу: спершу виправте пропелери, мотори або кріплення.
readiness-vibration-m-s-th = Вібрація { $level } м/с² ({ $axis }, 95-й процентиль)
readiness-clipping-checked = Кліпінг не перевірено
readiness-no-vibe-data = Немає даних VIBE.
readiness-clipping-checked-2 = Кліпінг не перевірено
readiness-no-clip-counter-vibe = У VIBE немає лічильника кліпінгу.
readiness-no-accelerometer-clipping = Кліпінгу акселерометра немає
readiness-accelerometer-clipped-times = Кліпінг акселерометра: { $n } разів
readiness-accelerometer-hit-limit-vibration = Акселерометр досягав межі: сплески вібрації або жорсткі посадки. Виправте перед тюнінгом.
readiness-raw-gyro-logging = Запис сирого гіроскопа на { $v1 }
readiness-pre-post-filter-gyro = Є дані гіроскопа до і після фільтрів: можна аналізувати шум і перевіряти фільтри.
readiness-pre-filter-gyro-only = Лише гіроскоп до фільтрів. Задайте біт 3 в INS_RAW_LOG_OPT, щоб записувати й дані після фільтрів для перевірки фільтрів.
readiness-pre-post-filter-batches = Є пакети до і після фільтрів.
readiness-only-post-filter-batches = Лише пакети після фільтрів: годиться для перевірки фільтрів, але аналізу шуму потрібні дані до фільтрів (INS_LOG_BAT_OPT=4).
readiness-pre-filter-batches-only = Лише пакети до фільтрів. INS_LOG_BAT_OPT=4 додає дані після фільтрів для їх перевірки.
readiness-batch-sampler-logged-no = Пакетний семплер не записав даних гіроскопа
readiness-set-ins-log-bat = Задайте INS_LOG_BAT_MASK=1.
readiness-batch-sampled-gyro-batches = Пакетний гіроскоп: { $gyro_batches } пакетів на { $v1 }
readiness-no-high-rate-gyro = Немає гіроскопа з високою частотою
readiness-noise-analysis-needs-raw = Аналізу шуму потрібен запис сирого IMU (INS_RAW_LOG_OPT) або пакетний семплер (INS_LOG_BAT_MASK). Див. рекомендовані параметри.
readiness-sample-rate-too-low = Частота вибірки занизька: шум вище { $v1 } Гц невидимий або накладається.
readiness-only-noise-below-hz = Видно лише шум нижче { $v1 } Гц. { $note }
readiness-altitude-held-no-manoeuvres = висота утримувалась, без маневрів
readiness-steady-throttle = рівний газ
readiness-hover-checked-no-ctun = Висіння не перевірено (немає даних CTUN)
readiness-enable-ctun-bit-log = Увімкніть біт CTUN в LOG_BITMASK, щоб знаходити рівне висіння.
readiness-s-steady-hover = { $hover_s } с рівного висіння ({ $method })
readiness-enough-steady-hover-clean = Рівного висіння достатньо для чистого спектра шуму.
readiness-some-hover-found-s = Висіння знайдено, але 30-60 с висіння без рук дадуть чистіший спектр.
readiness-no-steady-hover-found = Рівного висіння не знайдено. Повисіть без рук 30-60 с в AltHold.
readiness-esc-rpm-telemetry-available = Є телеметрія обертів ESC
readiness-best-source-harmonic-notch = Найкраще джерело для гармонічного режекторного фільтра (INS_HNTCH_MODE=3, телеметрія ESC): стежить за кожним мотором.
readiness-rpm-sensor-available = Є датчик обертів
readiness-harmonic-notch-can-track = Гармонічний режекторний фільтр може стежити за обертами моторів (INS_HNTCH_MODE=2, датчик обертів).
readiness-no-motor-rpm-data = Немає даних обертів моторів
readiness-notch-will-follow-throttle = Режекторний фільтр стежитиме за газом (INS_HNTCH_MODE=1). ESC з двонаправленим DShot дають стеження за обертами, що прибирає шум точніше.
readiness-mode-hz-bandwidth-hz = { $prefix }: режим { $v1 }, { $v2 } Гц, ширина { $v3 } Гц, ref { $v4 }
readiness-gyro-low-pass-ins = {" "}ФНЧ гіроскопа INS_GYRO_FILTER = { $v1 } Гц.
readiness-no-harmonic-notch-enabled = Гармонічний режекторний фільтр не ввімкнено
readiness-current-filters-low-pass = Поточні фільтри: лише ФНЧ.{ $lpf }
readiness-harmonic-notch-enabled = Гармонічний режекторний фільтр увімкнено
readiness-rate-pid-messages-missing = Немає повідомлень PID швидкості (PIDR/PIDP/PIDY)
readiness-enable-pid-attitude-fast = Увімкніть біти PID і ATTITUDE_FAST в LOG_BITMASK.
readiness-rate-pids-logged-hz = PID швидкості записано на { $rate } Гц
readiness-fast-enough-step-response = Достатньо швидко для аналізу реакції на крок.
readiness-rate-pids-logged-only = PID швидкості записано лише на { $rate } Гц
readiness-step-response-analysis-needs = Аналізу реакції на крок потрібен запис PID з частотою циклу: увімкніть ATTITUDE_FAST в LOG_BITMASK.
readiness-no-rate-target-logged = Ціль швидкості ({ $name }) не записано
readiness-sharp-inputs = Різких рухів ({ $name }): { $snaps }
readiness-enough-stick-inputs-estimate = Рухів стіками достатньо для оцінки реакції на крок.
readiness-do-least-quick-stick = Зробіть щонайменше { $v1 } швидких ривків стіком ({ $name }): центр, повне відхилення, назад.
readiness-load-recommended-parameters-reboot = Завантажте рекомендовані параметри і перезавантажте польотний контролер.
readiness-check-props-motors-undamaged = Перевірте, що пропелери й мотори цілі й затягнуті; використовуйте повністю заряджену батарею.
readiness-take-off-althold-climb = Злетіть в AltHold і підніміться на 3-5 м, подалі від перешкод.
readiness-hover-hands-off-s = Повисіть без рук 30-60 с (для спектра шуму).
readiness-stick-snaps-one-axis = Ривки стіком, по одній осі: швидко відхиліть крен до кінця і назад у центр, зачекайте 1 с, потім в інший бік. Повторіть 5+ разів, потім те саме для тангажу і рискання.
readiness-land-disarm-download-latest = Сядьте, дизарміться і завантажте останній лог .bin з польотного контролера.
readiness-when-tuning-finished-set = Коли закінчите тюнінг, знову задайте INS_RAW_LOG_OPT=0 / INS_LOG_BAT_MASK=0: запис гіроскопа з високою частотою робить дуже великі логи.
readiness-unknown-rate = невідома частота
readiness-rate-hz = { $r } Гц
readiness-firmware = Прошивка: { $v }

## noise.rs

noise-log-has-no-high = у цьому лозі немає гіроскопа з високою частотою; параметри логування, які треба задати, підкаже `ardutune check`
noise-notch-covers = {" "}Режекторний фільтр його покриває.
noise-notch-doesn-t-cover = {" "}Режекторний фільтр його не покриває: додайте гармоніку { $k } до { $v1 }_HMNCS.
noise-no-notch-covers-turn = {" "}Жоден режекторний фільтр його не покриває: увімкніть гармонічний режекторний фільтр (INS_HNTCH_ENABLE).
noise-peak-hz-blade-pass = Пік на { $v1 } Гц — частота лопатей: { $blades }-лопатеві пропелери проходять { $blades } рази за оберт, тож це гармоніка моторів { $k }.{ $coverage }
noise-no-gyro-batches-were = під час польоту не записано пакетів гіроскопа
noise-steady-flight-batches = рівний політ ({ $v1 } з { $v2 } пакетів)
noise-too-little-steady-flight = Замало рівного польоту; спектри включають маневри.
noise-whole-flight-batches = увесь політ ({ $v1 } пакетів)
noise-no-motor-rpm-data = Немає даних обертів моторів, тож піки не зіставити зі швидкістю моторів.
noise-only-post-filter-data = Записано лише дані після фільтрів; піки шукаються у відфільтрованому шумі.
noise-gyro-batches-too-short = пакети гіроскопа закороткі для аналізу
noise-unknown-amount = невідому частину
noise-strong-motion-hz-db = Сильний рух ({ $v1 }) на { $v2 } Гц ({ $v3 } дБ над фоном). Він заблизько до контуру керування, щоб фільтри прибрали його без додаткової затримки (вони знімають { $v4 }), тож це, ймовірно, справжній рух: коливання, турбулентність від пропелерів або гнучка рама. Перевірте його в налаштуванні PID.
noise-strong-vibration-motors-own = Сильна вібрація ({ $v1 }) на власних обертах моторів ({ $v2 } Гц, { $v3 } дБ над фоном): трусіння раз за оберт, зазвичай незбалансований пропелер (особливо дволопатеві), погнутий вал або розхитаний адаптер пропелера чи дзвін мотора. Збалансуйте пропелери і перевірте мотори; фільтри лише приховують це.
noise-enable-harmonic-notch-ins = увімкніть гармонічний режекторний фільтр (INS_HNTCH_ENABLE)
noise-add-harmonic-hmncs = додайте гармоніку { $harmonic } до { $v1 }_HMNCS
noise-motor-harmonic-hz-targeted = Гармоніка моторів { $harmonic } на { $v1 } Гц не охоплена режекторним фільтром, а фільтри прибирають лише { $v2 }: { $target }.
noise-notch-covers-motor-harmonic = Режекторний фільтр покриває гармоніку моторів { $harmonic } на { $v1 } Гц, але прибирає лише { $v2 }: його центр чи ширина можуть не збігатися.
noise-fixed-frequency-noise-hz = Шум фіксованої частоти на { $v1 } Гц ({ $v2 }), що не залежить від обертів моторів: резонанс рами чи кріплення. Фільтри прибирають { $v3 }; статичний режекторний фільтр (INS_HNTC2 у режимі 0) може його охопити.
noise-ref-esc-telemetry-mode = { $name }_REF дорівнює { $r }: у режимі телеметрії ESC REF множить частоту моторів, тож фільтр цілиться в { $r2 } × мотори або стоїть на своїй нижній межі ({ $name }_FREQ × FM_RAT), а не на них. Задайте { $name }_REF = 1 (значення менше 1 використовує режим газу — газ висіння).
noise-can-t-reach-motors = { $name } не дістає до моторів: він ніколи не опускається нижче { $name }_FREQ × { $name }_FM_RAT = { $min } Гц, а найповільніший мотор у рівному польоті обертається на { $slowest } Гц, тож фільтр стоїть вище шуму моторів. Задайте { $name }_FREQ близько { $low } Гц (трохи нижче найповільнішого мотора); сторінка Фільтри це пропонує.
noise-motor-rpm = мотор { $m } { $v1 } об/хв
noise-motors-run-quite-different = Мотори в рівному польоті обертаються з досить різною швидкістю ({ $v1 }; розкид { $v2 }%). Швидші працюють важче: центр ваги може бути зміщений, мотор чи пропелер — слабшим, або мотор перекошений (дисбаланс по рисканню).
noise-fixed-frequency = фіксована частота
noise-rpm-sensor = датчик обертів
noise-esc-telemetry = телеметрія ESC
noise-flight-fft = FFT у польоті
noise-second-rpm-sensor = другий датчик обертів
noise-mode-name = { $name } (режим { $mode })

## filters.rs

filters-rpm-sensor = датчик обертів
filters-esc-telemetry-per-motor = телеметрія ESC, на кожен мотор
filters-esc-telemetry = телеметрія ESC
filters-flight-fft = FFT у польоті
filters-notch-harmonics-bandwidth-hz = режекторний фільтр: { $mode }, гармоніки { $v1 }, ширина { $v2 } Гц на { $v3 } Гц
filters-low-pass-hz = ФНЧ { $v1 } Гц
filters-no-notch = без режекторного фільтра
filters-log-only-has-post = у цьому лозі лише дані гіроскопа після фільтрів; для симуляції фільтрів потрібен шум до них (INS_LOG_BAT_OPT=4 або INS_RAW_LOG_OPT=9)
filters-gyro-batches-too-short = пакети гіроскопа закороткі для аналізу
filters-double-triple-notches-simulated = Подвійні й потрійні режекторні фільтри симулюються як одинарні, тож їхній ефект занижено.
filters-simulation-your-current-settings = Симуляція ваших поточних налаштувань погано збігається із записаними відфільтрованими даними, тож ставтеся до рекомендації обережно.
filters-no-harmonic-notch-enabled = Гармонічний режекторний фільтр не ввімкнено; пошук включає фільтр за телеметрією ESC.
filters-no-harmonic-notch-no = Немає ні гармонічного режекторного фільтра, ні даних обертів моторів: шукається лише ФНЧ. Двонаправлений DShot (телеметрія обертів ESC) дозволив би режекторний фільтр, що стежить за моторами.
filters-ref-esc-telemetry-mode = { $p }_REF дорівнює { $r }: у режимі телеметрії ESC REF множить частоту моторів, тож фільтр цілиться в { $r } × мотори (або стоїть на нижній межі, { $p }_FREQ × FM_RAT). Має бути 1; кандидати використовують 1.
filters-ref-so-notch-doesn = { $v1 }_REF дорівнює 0, тож фільтр не стежить: він стоїть на { $v2 } Гц. Режимам стеження потрібен REF = 1 (оберти, телеметрія ESC) або газ висіння (режим газу); запропоновані налаштування це включають.
filters-freq-fm-rat-hz = { $v1 }_FREQ × FM_RAT ({ $v2 } Гц) вище найповільнішого мотора у висінні ({ $v3 } Гц): фільтр не опускається до моторів і промахується. Кандидати використовують { $v4 } Гц.
filters-mode-fixed = фіксований
filters-mode-throttle = газ
filters-mode-other = інший

## pid.rs

pid-log-has-no-rate = у цьому лозі немає повідомлень RATE; увімкніть ATTITUDE_FAST в LOG_BITMASK
pid-rate-has-no-timestamps = RATE не має позначок часу
pid-too-few-rate-messages = замало повідомлень RATE
pid-rate-logged-only-hz = RATE записано лише на { $fs } Гц; аналізу реакції на крок потрібен запис з частотою циклу (ATTITUDE_FAST в LOG_BITMASK)
pid-turn-slew-limiter-automatically = Увімкніть обмежувач швидкості зміни ({ $v1 }): він автоматично знижує P і D, якщо контур починає коливатися, — запобіжник, який радить ArduPilot.
pid-some-axes-had-too = Деякі осі мали замало звичайного польоту з рухами стіків, тож їхня реакція на крок включає відрізки AutoTune, де AutoTune постійно змінює коефіцієнти. Для цих осей поради щодо коефіцієнтів пропущено; для чистого виміру зробіть тестовий політ з ривками стіків в AltHold.
pid-autotune-only-finished-other = AutoTune завершив лише { $v1 }; інші осі збережуть поточні коефіцієнти, якщо застосувати його результати.
pid-enough-sharp-inputs-measure = Замало різких рухів ({ $axis }), щоб виміряти реакцію на крок; зробіть ривки стіком по цій осі.
pid-includes-autotune-periods = {" "}(включає відрізки AutoTune)
pid-response-overshoots-loop-under = Реакція ({ $axis }) перерегулює на { $v1 }%{ $caveat }: контур недодемпфований.
pid-rate-settles-target-tracking = Швидкість ({ $axis }) встановлюється на { $v1 }% цілі{ $caveat }: стеження слабке (I або FF замалі).
pid-response-slow-rise-time = Реакція ({ $axis }) повільна (час наростання { $v1 } мс) без перерегулювання{ $caveat }: є запас для більшого P.
pid-visible-measured-rate-so = видно у виміряній швидкості, тож дрон справді рухається
pid-error-only = лише в помилці
pid-rate-error-has-hz = Помилка швидкості ({ $axis }) має коливання { $v1 } Гц ({ $v2 } °/с RMS, { $real }).
pid-most-d-term-above = Більша частина D ({ $axis }) вище 40 Гц ({ $v1 }%): D переважно підсилює шум. Покращте фільтрацію гіроскопа або зменште ATC_RAT_{ $v2 }_D / ATC_RAT_{ $v3 }_FLTD.
pid-output-was-limit-time = Вихід ({ $axis }) був на межі { $v1 }% часу: дронові може бракувати керованості.
pid-slew-limiter-atc-rat = Обмежувач швидкості зміни ({ $axis }, ATC_RAT_{ $v1 }_SMAX) вимкнено.
pid-overshoots-less-p-damps = { $axis }: перерегулювання { $v1 }%, менший P його гасить
pid-rings-hz-less-d = { $axis }: дзвенить на { $v1 } Гц, менший D
pid-slow-no-overshoot-more = { $axis }: повільно без перерегулювання, більший P зробить різкішим
pid-settles-short-target-more = { $axis }: не дотягує до цілі, більший I
pid-found-autotune = { $v1 }: { $what } від AutoTune
pid-angle-p-3 = P кута
pid-max-acceleration = макс. прискорення
pid-max-acceleration-2 = макс. прискорення
pid-rate-term = швидкість { $field }

## diagnose.rs

diagnose-motors = Мотори { $v1 } і { $last }
diagnose-no-motor = Жоден мотор
diagnose-attitude-starts-diverge-from = Положення починає відходити від цілі
diagnose-peak-rotation-s = Пікове обертання { $v1 } °/с
diagnose-log-ends-s-after = Лог обривається через { $v1 } с після втрати керування, що відповідає удару або втраті живлення
diagnose-log-ends-while-flying = Лог обривається в польоті з працюючими моторами
diagnose-lost-control-s = Втрата керування на { $onset } с
diagnose-log-ends-flight-s = Лог обривається в польоті на { $onset } с
diagnose-no-clear-cause-found = {"."} Чіткої причини в лозі не знайдено
diagnose-most-likely-cause = {"."} Найімовірніша причина: { $v1 }
diagnose-attitude-out-control-roll = Положення поза контролем: крен { $r }°, тангаж { $p }°
diagnose-esc-telemetry-stops = { $who }: телеметрія ESC зникає
diagnose-s-before-control-was = за { $v1 } с до втрати керування
diagnose-s-after-control-was = через { $v1 } с після втрати керування
diagnose-sent-no-esc-telemetry = { $who } не надсилав телеметрію ESC після { $first } с ({ $lead }).
diagnose-kept-reporting-until-s = { $v1 } передавав дані до { $esc_end } с, тож сам канал телеметрії працював.
diagnose-they-stopped-within-same = Вони зникли в межах тих самих 50 мс, що вказує на спільну причину.
diagnose-several-escs-dropping-out = Коли кілька ESC зникають разом, причина зазвичай спільна: одна половина чи живлення 4-в-1 ESC, роз'єм чи земля, група виходів DShot, на якій вони, або дроти моторів, протерті дзвонами, що замикають між собою чи на карбонову раму (шукайте оголену мідь; таке замикання часто нестабільне і зникає на столі). Огляньте цю проводку й пайку і перевірте мотори на столі на повному газі без пропелерів. Зменшення агресивності AutoTune (AUTOTUNE_AGGR) і ATC_ACCEL_*_MAX (ATC_ACC_*_MAX з 4.7) знижує сплески струму під час тестів.
diagnose-esc-stops-reporting-has = ESC, що перестає відповідати, зазвичай перезавантажився, втратив синхронізацію або сигнал. Перевірте ESC, його мотор і роз'єми, а також дроти мотора на протерту дзвоном ізоляцію; втрата синхронізації проявляється при різкому прискоренні, тож тестуйте ривками повного газу.
diagnose-stopped-responding-esc-telemetry = { $who } перестав відповідати (телеметрію ESC втрачено { $lead })
diagnose-ardupilot-detected-loss-thrust = ArduPilot виявив втрату тяги
diagnose-s-number-motor-hit = { $t } с: «{ $m }» (число — мотор, що вийшов на повний вихід).
diagnose-check-motor-prop-esc = Перевірте цей мотор, його пропелер і ESC; також перевірте, що дрон не перевантажений.
diagnose-motor-slowed-rpm-while = Мотор { $m } сповільнився до { $min } об/хв, тоді як інші оберталися близько { $typical }
diagnose-window-s-around-onset = Вікно { $v1 }-{ $v2 } с навколо початку.
diagnose-motor-lost-thrust-check = Мотор { $m } втратив тягу: перевірте втрату синхронізації, розхитаний пропелер, несправний мотор чи ESC.
diagnose-rate-control-was-oscillating = { $v1 }: керування швидкістю коливалося перед втратою
diagnose-rate-error-rms-s = { $v1 }: помилка швидкості RMS { $pre_rms } °/с за 2 с до цього проти { $base_rms } °/с раніше в польоті.
diagnose-gains-too-high-too = Зависокі коефіцієнти або замало фільтрації. Якщо працював AutoTune, крок, який він перевіряв, вивів коефіцієнти за межу стабільності: перезапустіть AutoTune з меншим AUTOTUNE_AGGR або налаштуйте вручну.
diagnose-flight-controller-supply-dropped = Живлення польотного контролера впало до { $min } В
diagnose-powr-vcc-below-v = POWR.Vcc нижче 4,5 В може перезавантажити датчики й виходи.
diagnose-check-bec-power-module = Перевірте BEC / модуль живлення і його проводку.
diagnose-battery-sagged-v-before = Батарея просіла до { $min_before } В{ $v1 } перед втратою
diagnose-low-voltage-under-load = Низька напруга під навантаженням може перезавантажити ESC або залишити замало тяги.
diagnose-use-healthier-higher-c = Використайте справнішу батарею або з вищим C; перевірте роз'єми й проводку батареї.
diagnose-battery-held-v-up = Батарея: трималась на { $start }-{ $min_before } В{ $v1 } до події
diagnose-battery-sags-v = Батарея просідає до { $min_after } В{ $v1 }
diagnose-sag-v-came-after = ; просідання до { $min_after } В сталося потім, від моторів на повному виході
diagnose-vibration-reached-m-s = Вібрація сягнула { $worst } м/с² перед втратою
diagnose-above-m-s-attitude = Понад 60 м/с² оцінка положення може відмовити.
diagnose-look-damaged-prop-loose = Шукайте пошкоджений пропелер, розхитаний мотор або зламаний демпфер.
diagnose-vibration-most-m-s = Вібрація: щонайбільше { $worst } м/с² за 5 с до цього.
diagnose-ekf-s-estimate-was = Оцінка { $what } в EKF була нестабільною (XKF4.{ $field } у середньому { $mean })
diagnose-ekf-innovation-ratios-above = Співвідношення інновацій EKF понад 1 означають, що датчики не узгоджуються з оцінкою.
diagnose-check-gps-compass-vibration = Перевірте GPS, компас і вібрацію.
diagnose-navigation-estimate-ekf-innovations = Навігаційна оцінка: інновації EKF у середньому нижче 1 за 5 с до цього (найвища: { $what }, { $mean }).
diagnose-compass-disagrees-other-sensors = Компас значну частину часу не узгоджується з іншими датчиками, зазвичай через магнітні завади від силових дротів, ESC або моторів. Відсуньте компас від них (або використайте зовнішній), виконайте калібрування завад компаса від моторів або MagFit і перевірте COMPASS_ORIENT.
diagnose-check-sensor-behind-estimate = Перевірте датчик, що стоїть за цією оцінкою (GPS для швидкості/позиції, барометр для висоти), і вібрацію.
diagnose-ekf-s-innovations-were = Інновації { $what } в EKF були високими весь політ (XKF4.{ $field }, 95-й процентиль { $p95 }, піки { $max })
diagnose-values-above-mean-sensor = Значення понад 1 означають, що датчик і оцінка не узгоджуються.
diagnose-full-output-around-onset = { $v1 } на повному виході близько початку.
diagnose-minimum-output = { $v1 } на мінімальному виході.
diagnose-attitude-kept-diverging-anyway = Положення все одно продовжувало відходити, тож бракувало тяги або керованості.
diagnose-controller-ran-out-authority = Контролеру забракло керованості: виходи моторів досягли меж
diagnose-without-esc-telemetry-confirm = Без телеметрії ESC для підтвердження підозрюйте мотор, пропелер або ESC з боку, що не втримав.
diagnose-motor-esc-telemetry-error = Мотор { $m }: частка помилок телеметрії ESC { $mean }% (піки { $max }%)
diagnose-other-motors-average = Інші мотори в середньому { $typical }%.
diagnose-motor-one = Мотор { $n }
diagnose-message = Повідомлення: { $m }
diagnose-in-mode = {" "}у { $m }

## views.rs

views-unknown-analysis = невідомий аналіз { $other }

## Бекенди застосунку і вебверсії
app-not-connected = Дрон не підключено.
app-no-log = На дроні немає логу { $id }.
app-no-prop = Не вказано розмір пропелерів.
app-no-rc-cal = Калібрування пульта не записано.
app-no-motor-results = Немає результатів перевірки моторів.
app-no-readings = Немає показів.
app-no-param-file = Не вказано файл параметрів.
app-open-log = Спершу відкрийте лог.
app-run-analysis = Спершу запустіть аналіз: { $what }.
app-no-chip-build = Цей польотний контролер не повідомляє ID чипа, тож ArduTune не може запам'ятати його характеристики.
app-no-chip-position = Цей польотний контролер не повідомляє ID чипа, тож ArduTune не може запам'ятати його місце.
app-no-gps-position = Позиції GPS ще немає.
app-no-compass-cal = Калібрування компаса не виконується.
app-no-accel-cal = Калібрування акселерометра не виконується.
app-nothing-to-write = Нічого записувати.
app-no-fw-file = Не вказано файл прошивки.
app-no-board-name = Дрон не повідомив назву плати, тож ArduTune не може підібрати прошивку.
app-external-flash = Ця прошивка потребує ще й зовнішньої флеш-пам'яті, яку ArduTune поки не вміє записувати.
app-board-mismatch = Ця прошивка для плати з ID { $fw } ({ $name }), а польотний контролер має ID плати { $fc }. Вона не працюватиме, тож ArduTune її не прошиє.
app-no-fw-prepared = Прошивку не підготовлено.
app-armed-flash = Дрон заармлено; дизарміться перед прошиванням.
app-newest-open = Найновіший лог ще відкритий на дроні: перезавантажте його (сторінка Підключення), підключіться знову, потім видаліть.
app-manual-backup = Резервна копія вручну
app-same-accel = Її калібрування акселерометра таке саме, як у підключеного дрона.
app-no-chip = Підключений польотний контролер не повідомляє ID чипа.
app-backup-owned = Ця резервна копія вже належить дрону.
app-backups-folder = Тут можна змінювати лише файли з теки резервних копій.
app-give-name = Дайте дрону назву.
app-name-long = Назва має бути коротшою за 40 символів.
app-name-taken = Інший дрон уже має назву «{ $name }».
app-not-file = Це не файл.
app-fc-short = Польотний контролер …{ $id }
app-another-board = інша плата

## Сторінка PID

gains-on = Увімкнено
gains-group-filters = Фільтри гіроскопа
gains-group-notch2 = Другий гармонічний notch
gains-group-feel = Відчуття стіків
gains-gyro-lowpass = Фільтр низьких частот
gains-gyro-lowpass-help = Нижча частота прибирає більше шуму, але додає затримку, яка обмежує P і D.
gains-notch = Гармонічний notch
gains-notch-help = Прибирає шум моторів на частоті їхніх обертів. Після ввімкнення збережіть і перезавантажте дрон, щоб побачити тут його налаштування.
gains-notch-follows = Джерело частоти
gains-follow-nothing = немає, фіксована частота
gains-follow-throttle = газ
gains-follow-rpm2 = другий датчик обертів
gains-notch-freq = Базова частота
gains-notch-freq-help = З телеметрією ESC — найнижча частота, до якої опускається notch. З газом — частота моторів у висінні.
gains-notch-bw = Ширина notch
gains-notch-bw-help = Ширший прибирає більше навколо частоти моторів, але додає затримку. Зазвичай половина базової частоти.
gains-notch-harmonics = Гармоніки
gains-notch-harmonics-help = Які кратні частоти обертів фільтрувати. Кожна додає затримку й навантаження на процесор.
gains-input-tc = Час реакції на стіки
gains-input-tc-help = Як швидко дрон реагує на рух стіка: 0,05 — дуже різко, 0,15 — середньо, 0,5 — дуже м'яко.
gains-no-notch = Гармонічний notch-фільтр вимкнено.
gains-no-notch-detail = Шум моторів потрапляє в PID. Запишіть висіння, і «Фільтри» в розділі «Логи» підберуть налаштування.
gains-no-rpm = Notch стежить за телеметрією ESC, але оберти моторів не надходять.
gains-no-rpm-detail = Увімкніть двонаправлений DShot у розділі «Рама та обладнання» або під'єднайте дріт телеметрії ESC. Доти notch залишається на базовій частоті.

## OSD
osd-items-battery = Батарея
osd-items-flight = Політ
osd-items-position = Позиція та дім
osd-items-radio = Радіозв'язок
osd-items-motors = Регулятори та мотори
osd-items-other = Інше
osd-item-bat-volt = Напруга батареї
osd-item-avgcellv = Напруга на банку
osd-item-restvolt = Напруга без навантаження
osd-item-acrvolt = Напруга на банку без навантаження
osd-item-current = Струм
osd-item-batused = Витрачена ємність
osd-item-eff = Витрата на відстань
osd-item-climbeff = Ефективність підйому
osd-item-bat2-vlt = Напруга другої батареї
osd-item-current2 = Струм другої батареї
osd-item-bat2used = Витрачено з другої батареї
osd-item-cellvolt = Напруга на банку (MSP)
osd-item-battbar = Смужка заряду
osd-item-power = Потужність
osd-item-fltmode = Режим польоту
osd-item-message = Повідомлення
osd-item-altitude = Висота
osd-item-vspeed = Вертикальна швидкість
osd-item-gspeed = Швидкість відносно землі
osd-item-throttle = Газ
osd-item-fltime = Час польоту
osd-item-heading = Курс
osd-item-compass = Стрічка компаса
osd-item-horizon = Штучний горизонт
osd-item-sidebars = Шкали швидкості та висоти
osd-item-roll = Кут крену
osd-item-pitch = Кут тангажа
osd-item-arming = Стан армінгу
osd-item-crsshair = Перехрестя
osd-item-home = Напрямок і відстань до дому
osd-item-sats = Супутники
osd-item-hdop = Точність GPS (HDOP)
osd-item-gpslat = Широта
osd-item-gpslong = Довгота
osd-item-dist = Пройдена відстань
osd-item-waypoint = Наступна точка маршруту
osd-item-xtrack = Відхилення від маршруту
osd-item-wind = Вітер
osd-item-ter-hgt = Висота над рельєфом
osd-item-rngf = Далекомір
osd-item-fence = Стан геозони
osd-item-pluscode = Позиція як Plus Code
osd-item-homedir = Напрямок до дому
osd-item-homedist = Відстань до дому
osd-item-rssi = Сигнал (RSSI)
osd-item-link-q = Якість зв'язку
osd-item-rc-lq = Якість зв'язку ELRS/CRSF
osd-item-rssidbm = Сигнал ELRS/CRSF, dBm
osd-item-rc-snr = Сигнал/шум ELRS/CRSF
osd-item-rc-ant = Антена ELRS/CRSF
osd-item-rc-pwr = Потужність радіопередавача
osd-item-vtx-pwr = Потужність відеопередавача
osd-item-callsign = Позивний
osd-item-esctemp = Температура регуляторів
osd-item-escrpm = Оберти моторів (регулятор)
osd-item-escamps = Струм регулятора
osd-item-rpm = Оберти з датчика RPM
osd-item-stats = Статистика польоту
osd-item-clk = Годинник
osd-item-temp = Температура барометра
osd-item-btemp = Температура другого барометра
osd-item-atemp = Температура датчика повітряної швидкості
osd-item-aspeed = Повітряна швидкість
osd-item-aspd1 = Датчик повітряної швидкості 1
osd-item-aspd2 = Датчик повітряної швидкості 2
osd-group-display = Відображення
osd-group-warnings = Елементи блимають нижче
osd-group-switching = Перемикання екранів у польоті
osd-screen-n = Екран { $n }
osd-channel-n = Канал { $n }
osd-yes = Увімкнено
osd-no = Вимкнено
osd-set-enable = Цей екран
osd-set-grid = Сітка для окулярів
osd-set-font = Номер шрифту
osd-set-from = Показувати від
osd-set-to = Показувати до
osd-set-units = Одиниці
osd-set-metric = Метричні
osd-set-imperial = Імперські
osd-set-si = СІ (м/с)
osd-set-aviation = Авіаційні
osd-set-symbols = Символи
osd-set-cells = Банок у батареї
osd-set-message-time = Показувати повідомлення
osd-set-options = Вигляд
osd-set-option-0 = Вузькі десяткові
osd-set-option-1 = Стрілка вітру показує, звідки він дме
osd-set-option-2 = Горизонт хилиться в інший бік
osd-set-option-3 = Фути стають милями з 5280
osd-set-option-4 = Горизонт без перехрестя
osd-set-option-5 = Прості стрілки
osd-set-option-6 = Авіаційний горизонт
osd-set-option-7 = Режим радіо перед якістю зв'язку
osd-set-batvolt = Напруга батареї
osd-set-restvolt = Напруга без навантаження
osd-set-avgcellv = Напруга на банку
osd-set-acrvolt = На банку без навантаження
osd-set-rssi = Сигнал (RSSI)
osd-set-lq = Якість зв'язку
osd-set-snr = Сигнал/шум
osd-set-nsat = Супутники
osd-set-terr = Висота над рельєфом
osd-set-channel = Канал
osd-set-no-channel = Немає
osd-set-method = Перемикач
osd-set-method-0 = Будь-який рух: наступний екран
osd-set-method-1 = Кожне положення має свій екран
osd-set-method-2 = Вгору: наступний екран, утримання: далі
osd-set-on-arm = Після армінгу
osd-set-on-disarm = Після дизармінгу
osd-set-on-failsafe = Під час аварійної дії
osd-set-keep = Без змін
osd-help-grid = ArduPilot повідомляє окулярам цю сітку. Деякі окуляри мають власну й не зважають на неї.
osd-help-font = Для окулярів з кількома шрифтами; 0 – перший.
osd-help-symbols = Чий шрифт мають окуляри. Якщо замість значків з'являються інші символи, спробуйте Betaflight або INAV.
osd-help-cells = Для напруги на банку: кількість банок, 0 – визначити за повною батареєю, -1 – вимкнено.
osd-layout-minimal = Мінімальний
osd-layout-minimal-detail = Напруга, сигнал, режим, час, напрямок додому та повідомлення
osd-layout-everyday = Щоденний
osd-layout-everyday-detail = Додає горизонт, струм, витрачену ємність, висоту, швидкості та позицію
osd-layout-tuning = Тюнінг
osd-layout-tuning-detail = Для AutoTune і тестових польотів: повідомлення, газ, вітер, температура регуляторів та оберти моторів
osd-reason-layout = Початковий макет: { $name }
osd-reason-never-drawn = { $item }: цей OSD його не малює
osd-reason-instead = { $item } замість елемента «{ $of }»
osd-reason-type = Малювати OSD в HD-окулярах (MSP DisplayPort)
osd-reason-push = Для DisplayPort надсилання телеметрії без запиту має бути вимкнене
osd-screen-hidden = Екран { $n } вимкнено: спершу увімкніть його, збережіть і перезапустіть дрон.
osd-check-no-port = Немає послідовного порту для окулярів.
osd-check-no-port-detail = OSD налаштовано на HD-окуляри, але жоден порт з ними не працює. Призначте HD OSD порту, до якого під'єднано відеопередавач.
osd-check-type = Порт готовий для HD-окулярів, але OSD його не використовує.
osd-check-type-detail = Встановіть тип OSD на MSP DisplayPort. Зміна діє після перезапуску.
osd-check-off = OSD вимкнено.
osd-check-off-detail = Для окулярів DJI, Walksnail або HDZero виберіть порт, до якого під'єднано відеопередавач.
osd-check-push = Увімкнено надсилання телеметрії без запиту.
osd-check-push-detail = Воно для окулярів, під'єднаних одним дротом; для HD-окулярів через DisplayPort його треба вимкнути.
osd-check-never-drawn = На екрані { $n } є елементи, яких ці окуляри не показують: { $items }.
osd-check-never-drawn-detail = ArduPilot має їх лише для старіших окулярів DJI. Вимкніть їх; якщо інший елемент показує те саме, він стане на їхнє місце.
osd-check-cells = Замість напруги на банку будуть риски.
osd-check-cells-detail = ArduPilot не знає, скільки банок у батареї.
osd-check-no-switch = Екранів кілька, але немає перемикача.
osd-check-no-switch-detail = Виберіть канал у розділі «Перемикання екранів у польоті».
osd-check-channel = Канал { $ch } перемикає екрани, а також { $what }.
osd-check-channel-detail = Один перемикач робитиме і те, і те. Виберіть вільний канал для чогось одного.
osd-channel-modes = режими польоту
osd-channel-function = має іншу функцію
