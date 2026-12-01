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
