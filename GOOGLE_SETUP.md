# Setup Login Google untuk Zeitplan

Login Google di Zeitplan memakai **Google Sign-In native**
(`@react-native-google-signin/google-signin`): pengguna memilih akun
lewat pemilih akun Google sistem di HP. Kata sandi pengguna hanya
dimasukkan di pemilih akun / halaman Google — tidak pernah lewat kode
aplikasi ini, tidak pernah dikirim ke server mana pun, dan tidak bisa
dilihat developer. Aplikasi hanya menerima nama, email, dan foto
profil dari Google.

> **Kenapa native, bukan browser redirect?** Alur lama (Expo Auth
> Session + browser) memakai redirect `id.my.zeitplan.app:/oauthredirect`
> dan `id.my.zeitplan.app:/oauth2redirect`. Google MENOLAK keduanya
> dengan **"Error 400: invalid_request — Custom URI scheme is not
> enabled for your Android client"** (dites langsung ke Google,
> 2026-12-09). Alur native tidak memakai redirect browser sama sekali,
> jadi tidak kena penolakan itu.

Supaya tombol **"Lanjutkan dengan Google"** berfungsi untuk SEMUA
pengguna, dua hal harus benar: Client ID sudah terisi di `app.json`
(Langkah 3–5) **dan** OAuth consent screen berstatus **Production**
(Langkah 2). Selama masih Testing, hanya email di Test users yang bisa
login.

## Yang dibutuhkan

- Akun Google arya (yang sama dengan akun Expo: aryaxrya, bila memungkinkan)
- Akses ke https://console.cloud.google.com/

## Langkah 1 — Buat project Google Cloud

1. Buka https://console.cloud.google.com/ dan login.
2. Klik pemilih project di atas → **New Project**.
3. Nama project: `Zeitplan` → **Create**.
4. Pastikan project `Zeitplan` yang aktif.

## Langkah 2 — OAuth consent screen (HARUS Production)

1. Menu → **APIs & Services** → **OAuth consent screen**.
2. User Type: pilih **External** → **Create**.
3. Isi:
   - App name: `Zeitplan`
   - User support email: email arya
   - Developer contact information: email arya
4. **Save and Continue** sampai selesai (Scopes boleh dilewati — alur
   native hanya memakai scope default `profile` dan `email`, keduanya
   non-sensitif sehingga tidak butuh verifikasi Google).
5. **PENTING — ubah status ke Production:** di halaman OAuth consent
   screen, di bagian **Publishing status**, klik **Publish app** →
   **Confirm**. Selama status masih **Testing**, hanya email yang ada
   di **Test users** yang bisa login; setelah **Production**, semua
   pengguna Google bisa login. (Tidak ada biaya; untuk scope
   profile/email, Google tidak meminta verifikasi aplikasi.)

## Langkah 3 — Web Client ID (wajib)

Dipakai SDK native sebagai `webClientId` saat `GoogleSignin.configure()`.

1. Menu → **APIs & Services** → **Credentials**.
2. **+ Create Credentials** → **OAuth client ID**.
3. Application type: **Web application**.
4. Name: `Zeitplan Web`.
5. Authorized redirect URIs: biarkan kosong (alur native tidak memakai
   redirect browser).
6. **Create** → salin **Client ID** (berakhiran `.apps.googleusercontent.com`).
7. Isi ke `app.json` → `expo.extra.googleWebClientId`.

Client ID yang sudah dibuat (8 Des 2026):
`639686156993-3vq52pnmrtki77jbla2o47upr6cfmhuk.apps.googleusercontent.com`

## Langkah 4 — Android Client ID (wajib untuk APK)

Dipakai Google untuk mengenali aplikasi dari package name + SHA-1
keystore. Tanpa ini, login native ditolak.

1. Di **Credentials** → **+ Create Credentials** → **OAuth client ID**.
2. Application type: **Android**.
3. Name: `Zeitplan Android`.
4. Package name: `id.my.zeitplan.app` (sama persis dengan `app.json`).
5. SHA-1 certificate fingerprint keystore EAS:
   `F7:45:1E:0A:80:F5:5C:31:CA:B5:70:49:2D:E3:AB:C2:F0:FF:86:87`
   (diekstrak dari sertifikat penandatangan APK v1.0.0, terverifikasi
   cocok dengan tampilan Expo; keystore EAS-managed yang sama dipakai
   semua build berikutnya, jadi SHA-1 ini tetap berlaku).
6. **Create** → salin **Client ID**.
7. Isi ke `app.json` → `expo.extra.googleAndroidClientId`.

Client ID yang sudah dibuat (8 Des 2026):
`639686156993-hlkd47iu8s9tp1oent9oencv4kre5iro.apps.googleusercontent.com`

> Catatan: Expo Go memakai package `host.exp.Exponent`, jadi Client ID
> Android di atas hanya berlaku untuk APK hasil `eas build` (bukan Expo Go).
> Untuk mengetes login Google, pakai APK preview hasil build, bukan Expo Go.

## Langkah 5 — iOS Client ID (opsional, bila ada iPhone)

1. **Credentials** → **+ Create Credentials** → **OAuth client ID**.
2. Application type: **iOS**.
3. Bundle ID: `id.my.zeitplan.app`.
4. Salin Client ID → `app.json` → `expo.extra.googleIosClientId`.
5. Boleh dikosongkan bila belum ada iPhone — login Google tetap jalan di
   Android selama Web + Android Client ID terisi.

## Langkah 6 — Isi app.json dan rebuild

1. Di `app.json`, isi ketiga nilai di `expo.extra`:
   ```json
   "extra": {
     "eas": { "projectId": "ae478ecc-d535-46a0-b27d-f39ea2783f16" },
     "googleWebClientId": "XXXX.apps.googleusercontent.com",
     "googleAndroidClientId": "XXXX.apps.googleusercontent.com",
     "googleIosClientId": ""
   }
   ```
2. Commit & push `app.json`.
3. Build ulang APK preview:
   ```bash
   eas build --platform android --profile preview
   ```
4. Install APK baru di HP, buka Zeitplan → **Lanjutkan dengan Google** →
   pemilih akun Google sistem terbuka → pilih akun → langsung masuk
   beranda dengan nama akun Google.

## Kalau login gagal

- **"Login Google belum siap"** di aplikasi: Client ID di `app.json` masih
  kosong — ulangi Langkah 3–6.
- **"Login Google hanya bisa di APK hasil build"**: kamu sedang memakai
  Expo Go — modul native Google Sign-In tidak ada di Expo Go. Pakai APK
  hasil `eas build`.
- **Access blocked / hanya Test users yang bisa login**: OAuth consent
  screen masih **Testing** — publish ke **Production** (Langkah 2).
- **"Google Play Services tidak tersedia"**: HP tidak punya / Play
  Services-nya bermasalah — perbarui Google Play Services di HP itu.
- **Login dibatalkan tanpa pesan**: pengguna menutup pemilih akun —
  itu normal, bukan error.
- **Error 400 invalid_request (alur lama)**: sudah tidak relevan — alur
  browser redirect sudah dihapus sejak v2.1.2 dan diganti native.
