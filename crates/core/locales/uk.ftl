# Повідомлення ядра ArduTune, українською.
# Ключі мають збігатися з en.ftl.
# Глосарій (тримайте однаково в обох каталогах):
#   arm / disarm — заармити / дизармити; armed / disarmed — заармлено / дизармлено;
#     arming — армінг; pre-arm check — перевірка перед армінгом
#   vehicle — дрон; flight controller — польотний контролер; log — лог
#   failsafe — аварійна дія; Radio (RC) — пульт; parameter — параметр

test-hello = Привіт, { $name }
test-flights = { $n ->
    [one] { $n } політ
    [few] { $n } польоти
   *[many] { $n } польотів
}
