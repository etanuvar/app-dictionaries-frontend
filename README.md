# dictionaries-ui – frontend modułu Słowników

React + Vite + Module Federation: aplikacja samodzielna i mikro-frontend. Backend (REST + GraphQL) i dokumentacja
architektury (`docs/ARCHITECTURE.md`) są w osobnym repozytorium `app-dictionaries-backend`. Wymagany Node.js 20.14 lub nowszy (wersja w `.nvmrc`).
Narzędzia są przypięte do wersji, które działają na Node 20.14: Vite 6, Vitest 4.1, jsdom 26, MSW 2.13
i `@module-federation/vite` 1.16.4. Pole `overrides` w `package.json` wymusza `undici` 6.x (zgodność z Node 20.14)
oraz `ws` i `adm-zip` z poprawkami bezpieczeństwa. Przed podniesieniem tych pakietów sprawdź ich pole `engines`,
bo nowsze wersje wymagają Node 20.19+ lub 22+.

## Uruchomienie

```powershell
npm install
copy .env.example .env.local
npm run dev                     # tryb standalone z logowaniem OIDC
npm run test:coverage           # Vitest, progi 80%
npm run build                   # dist/ + remoteEntry.js (MFE)
```

## Konfiguracja frontendu (`.env.local`)

```
VITE_API_BASE_URL=https://localhost:7180
VITE_OIDC_AUTHORITY=https://<serwer-openid-connect>
VITE_OIDC_CLIENT_ID=dictionaries-ui
```

Tylko trzy wartości – scope OIDC to `openid profile`, reszta ustawiona w kodzie.

W trybie standalone nie ma ekranu logowania: bez sesji aplikacja od razu przekierowuje do serwera logowania.
Gdy to się nie uda (brak `VITE_OIDC_AUTHORITY`, serwer niedostępny, powrót bez sesji), pokazuje tylko komunikat błędu
i nie ponawia przekierowania samoczynnie – ponowna próba to odświeżenie strony. Serwer logowania musi mieć
adres aplikacji (np. `http://localhost:5173`) jako dozwolony adres powrotu.

## Wdrożenie w podkatalogu

Build używa ścieżek względnych (`base: './'` w `vite.config.ts`), więc ten sam `dist/` działa bez przebudowy
pod dowolnym adresem: `https://serwer/`, `https://serwer/dev/aplikacja/`, `https://serwer/prod/slowniki/`.
`remoteEntry.js` ładuje swoje chunki i CSS względem własnego adresu, także gdy host MFE jest w innej domenie.

- Skopiuj zawartość `dist/` do katalogu aplikacji, np. `/dev/aplikacja/`.
- Aplikację otwieraj z ukośnikiem na końcu (`/dev/aplikacja/`). Bez niego przeglądarka szuka plików
  piętro wyżej; IIS i nginx same przekierowują katalog na adres z ukośnikiem.
- W serwerze logowania dopisz adres powrotu z podkatalogiem, np. `https://serwer/dev/aplikacja/`
  (`redirect_uri` i `post_logout_redirect_uri` – aplikacja wylicza go sama z bieżącego adresu).
- Przy hostowaniu MFE z innej domeny serwer plików musi zwracać nagłówek CORS (`Access-Control-Allow-Origin`)
  dla `remoteEntry.js` i `assets/`.

IIS (`web.config` w katalogu aplikacji – pliki `.mjs` i CORS dla hosta MFE):

```xml
<configuration>
  <system.webServer>
    <staticContent>
      <remove fileExtension=".mjs" />
      <mimeMap fileExtension=".mjs" mimeType="text/javascript" />
    </staticContent>
    <httpProtocol>
      <customHeaders>
        <add name="Access-Control-Allow-Origin" value="https://<adres-hosta-mfe>" />
      </customHeaders>
    </httpProtocol>
  </system.webServer>
</configuration>
```

nginx:

```nginx
location /dev/aplikacja/ {
    alias /var/www/slowniki/;            # zawartość dist/
    try_files $uri $uri/ /dev/aplikacja/index.html;
    add_header Access-Control-Allow-Origin "https://<adres-hosta-mfe>";
}
```

## Osadzenie jako mikro-frontend

```ts
federation({
  name: 'host',
  remotes: {
    dictionaries: { type: 'module', name: 'dictionaries', entry: 'https://<adres-ui-slownikow>/remoteEntry.js' },
  },
  shared: { react: { singleton: true }, 'react-dom': { singleton: true } },
});
```

```tsx
const DictionaryManager = lazy(() => import('dictionaries/DictionaryManager'));

<DictionaryManager
  apiBaseUrl="https://<api-slownikow>"
  getAccessToken={async () => auth.user?.access_token}
  parentModuleId={APP_ID}            // opcjonalnie: tylko słowniki tej aplikacji
  theme={{ 'color-primary': '#003574' }}
/>
```

Moduły: `dictionaries/DictionaryManager` (lista + edycja) i `dictionaries/DictionaryList` (sama lista, `onSelect`).

## Style

Wygląd opiera się na tokenach w `src/theme/tokens.css` – zmiana kolorów/fontów/odstępów w jednym miejscu.
Host może nadpisać tokeny propem `theme` lub zmiennymi CSS `--dict-*`.
