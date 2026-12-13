# Zaplecze AI AVA (prototyp)

Kod nie jest jeszcze wdrożony. GitHub Pages obsługuje wyłącznie interfejs. Katalog _server jest przeznaczony do osobnego uruchomienia jako Cloudflare Worker.

Wymagana konfiguracja: AVA_ACCESS_TOKEN (minimum 32 znaki), OPENAI_API_KEY, OPENAI_MODEL i AVA_RATE_LIMITER. Sekrety wyłącznie w konfiguracji usługi, nigdy w kodzie ani w czacie. Bez kompletnej konfiguracji serwer odmawia działania.

Serwer ma ograniczenie rozmiaru wiadomości, weryfikację dostępu, CORS i limit 6 zapytań na minutę na lokalizację Cloudflare. Nie jest to globalny limit kosztów. Przed wdrożeniem wymagane są przegląd bezpieczeństwa, kontrola kosztów i uprawniony dostęp do usług. Osoby niepełnoletnie powinny omówić konfigurację usług i płatności z opiekunem oraz przestrzegać zasad dostawców.

Nie przesyłaj danych poufnych. store:false nie gwarantuje braku retencji przez dostawcę. AVA nie jest antywirusem ani systemem skanowania telefonu.

Test lokalny bez kluczy: node --test test.mjs (Node 22).
