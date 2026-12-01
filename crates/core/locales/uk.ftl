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
setup-set-servon-function-outputs = Задайте SERVOn_FUNCTION на виходах, до яких під'єднані регулятори: 33 для мотора 1, 34 для мотора 2 і так далі.
setup-dshot-esc-protocol = Протокол регуляторів DShot{ $v1 }
setup-no-esc-calibration-needed = Калібрування регуляторів не потрібне, і він дає телеметрію обертів.
setup-analog-esc-protocol-pwm = Аналоговий протокол регуляторів (PWM/OneShot)
setup-needs-esc-calibration-if = Потрібне калібрування регуляторів. Якщо ваші регулятори підтримують DShot (більшість BLHeli_32/AM32/Bluejay підтримують), DShot600 (MOT_PWM_TYPE = 6) простіший і дає телеметрію обертів.
setup-esc-protocol-mot-pwm = Протокол регуляторів MOT_PWM_TYPE = { $v }
setup-armed-spin-below-minimum = Оберти після армінгу ({ $arm }) не нижчі за мінімальні оберти ({ $min })
setup-mot-spin-arm-must = MOT_SPIN_ARM має бути нижчим за MOT_SPIN_MIN, щоб після армінгу мотори крутились повільніше, ніж на найменшому польотному газі.
setup-frame-motors = Рама і мотори
setup-flight-controller-must-know = Польотний контролер має знати схему рами і який вихід керує кожним мотором.
setup-bidirectional-dshot-outputs = Двонаправлений DShot на виходах { $v1 }
setup-each-esc-reports-motor = Кожен регулятор передає оберти свого мотора: найкраще джерело для гармонічного режекторного фільтра. На деяких платах потрібна прошивка «-bdshot».
setup-serial-esc-telemetry = Послідовна телеметрія регуляторів на { $v1 }
setup-escs-report-rpm-temperature = Регулятори передають оберти, температуру і струм окремим дротом телеметрії.
setup-no-esc-rpm-telemetry = Немає телеметрії обертів від регуляторів
setup-servo-blh-bdmask-set = SERVO_BLH_BDMASK задано, але протокол регуляторів не DShot: двонаправленому DShot потрібен MOT_PWM_TYPE 4-7.
setup-without-rpm-notch-filter = Без обертів режекторний фільтр стежить за газом, а це менш точно. З DShot-регуляторами двонаправлений DShot (SERVO_BLH_BDMASK) дає оберти тим самим дротом.
setup-motor-poles = Полюсів мотора: { $v1 }
setup-must-match-your-motors = Має відповідати вашим моторам (порахуйте магніти на дзвоні; у 5" моторів зазвичай 14), інакше всі оберти будуть хибні.
setup-hover-throttle-mot-thst = газ висіння (MOT_THST_HOVER)
setup-positive-value = додатне значення
setup-harmonic-notch-doesn-t = Гармонічний режекторний фільтр не стежить за моторами: INS_HNTCH_REF дорівнює 0, тож він стоїть на { $freq } Гц
setup-ref-turns-tracking-off = REF = 0 вимикає стеження в усіх режимах. Задайте INS_HNTCH_REF як { $how } і перезавантажте.
setup-let-harmonic-notch-follow = Хай гармонічний режекторний фільтр стежить за обертами моторів (діє після перезавантаження)
setup-harmonic-notch-follows-although = Гармонічний режекторний фільтр стежить за { $v1 }, хоча телеметрія обертів є
setup-ins-hntch-mode-makes = INS_HNTCH_MODE = 3 змушує його стежити за обертами регуляторів. Потім перевірте фільтри за логом польоту.
setup-track-motor-rpm-from = Стежити за обертами моторів із телеметрії регуляторів
setup-harmonic-notch-filter-off = Гармонічний режекторний фільтр вимкнено
setup-enable-ins-hntch-enable = Увімкніть його (INS_HNTCH_ENABLE = 1, перезавантаження) і налаштуйте за логом висіння в аналізі шуму і фільтрів ArduTune.
setup-esc-telemetry-rpm = Телеметрія регуляторів і оберти
setup-motor-rpm-lets-notch = Оберти моторів дозволяють режекторному фільтру точно прибирати шум моторів, а телеметрія регуляторів показує мотори, що виходять з ладу.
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
setup-radio-failsafe-off = Фейлсейф радіо вимкнено
setup-if-radio-link-lost = Якщо радіозв'язок втрачено, дрон продовжує робити останнє, що йому сказали. FS_THR_ENABLE = 1 повертає додому (або садить без GPS).
setup-return-home-land-when = Повертатися додому або сідати, коли радіозв'язок втрачено
setup-throttle-failsafe-value-below = Значення фейлсейфу газу { $fs } не нижче найменшого газу { $min }
setup-fs-thr-value-must = FS_THR_VALUE має бути щонайменше на 10 нижче RC3_MIN, інакше фейлсейф спрацьовує при опущеному газі. Перекалібруйте пульт або зменште FS_THR_VALUE.
setup-radio-failsafe = Фейлсейф радіо увімкнено
setup-ekf-failsafe-off = Фейлсейф EKF вимкнено
setup-fs-ekf-action-lands = FS_EKF_ACTION = 1 садить дрон, якщо оцінка позиції стає хибною.
setup-crash-check-off = Перевірку аварії вимкнено
setup-fs-crash-check-disarms = FS_CRASH_CHECK = 1 дизармить після аварії, щоб мотори зупинились.
setup-disarm-automatically-after-crash = Автоматично дизармити після аварії
setup-return-home = повернення додому
setup-no-action-low-battery = Немає дії при низькому заряді
setup-low-battery-action-set = Дію при низькому заряді задано, але без порогу
setup-set-batt-fs-low = Задайте BATT_FS_LOW_ACT (2 = повернення додому, 1 = посадка) і BATT_LOW_VOLT: близько 3,5 В на банку для LiPo, 3,1 В для Li-ion, під навантаженням. Задайте MOT_BAT_VOLT_MAX/MIN для вашої батареї, і ArduTune запропонує значення.
setup-low-battery-failsafe-set = Фейлсейф низького заряду задано
setup-battery-s = Батарея: { $cells }S { $v1 } ({ $from })
setup-suggested-failsafes-pack-low = Рекомендовані фейлсейфи для цієї батареї: низький { $low } В ({ $low_cell } В на банку) → { $rtl_name }, критичний { $crit } В ({ $crit_cell } В на банку) → посадка.
setup-isn-t-set = { $v1 } не задано
setup-v-v-per-cell = { $v1 } = { $v2 } В — це { $per_cell } В на банку: занадто низько для рівня «{ $what }» на { $v3 }
setup-v-v-per-cell-2 = { $v1 } = { $v2 } В — це { $per_cell } В на банку: спрацює зі справною батареєю
setup-v-v-per-cell-3 = { $v1 } В ({ $v2 } В на банку) — типово для рівня «{ $what }».
setup-failsafe-v-per-cell = Фейлсейф «{ $v1 }» на { $v2 } В на банку
setup-level-v-v-per = Рівень «{ $v1 }» на { $v2 } В ({ $per_cell } В на банку)
setup-nothing-happens-level-warning = На рівні «{ $what }» нічого не відбувається ({ $v1 } = 0, лише попередження)
setup-makes-vehicle = { $v1 } = { $v2 }: дрон виконує «{ $name }».
setup-when-battery-reaches-level = { $v1 }, коли батарея досягає рівня «{ $what }»
setup-no-battery-monitor = Немає монітора батареї
setup-battery-voltage-isn-t = Напруга батареї не вимірюється, тож фейлсейфу низького заряду немає. Більшість польотних контролерів використовують BATT_MONITOR = 4 (напруга і струм).
setup-voltage-only = лише напруга
setup-voltage-current = напруга і струм
setup-solder-module = модуль, що припаюється
setup-esc-telemetry = телеметрія регуляторів
setup-battery-monitor-batt-monitor = Монітор батареї: { $kind } (BATT_MONITOR { $m })
setup-reads-v = Показує { $v } В
setup-connect-flight-battery-if = Під'єднайте польотну батарею. Якщо вона під'єднана, неправильний пін напруги або множник (BATT_VOLT_PIN, BATT_VOLT_MULT).
setup-reads-v-2 = Показує { $v } В
setup-compare-voltmeter-battery-adjust = Порівняйте з вольтметром на батареї; підправте BATT_VOLT_MULT, якщо різниця більша за 0,1 В.
setup-battery-capacity-set = Ємність батареї не задано
setup-set-batt-capacity-mah = Задайте BATT_CAPACITY (мА·год), щоб показувався залишок ємності.
setup-battery-monitor = Монітор батареї
setup-battery-voltage-drives-low = Напруга батареї керує фейлсейфом низького заряду і підказує, коли сідати.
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
battery-low-battery-failsafe-quarter = Фейлсейф низького заряду, коли лишається чверть батареї ({ $low } мА·год), на додачу до напруги
battery-critical-failsafe-pack-mah = Критичний фейлсейф, коли лишається 15% батареї ({ $crit } мА·год)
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
