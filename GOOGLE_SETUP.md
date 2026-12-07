# Setup Login Google untuk Zeitplan

Login Google di Zeitplan memakai halaman login **resmi Google** di browser
sistem (Expo Auth Session). Kata sandi pengguna hanya dimasukkan di halaman
Google — tidak pernah lewat kode aplikasi ini, tidak pernah dikirim ke server
mana pun, dan tidak bisa dilihat developer. Aplikasi hanya menerima nama,
email, dan foto profil dari Google.

Supaya tombol **"Lanjutkan dengan Google"** berfungsi, arya harus membuat
OAuth Client ID di Google Cloud Console. Sampai Client ID diisi, tombol
Google menampilkan pesan jujur bahwa setup belum selesai — login Google
tidak dipalsukan.

## Yang dibutuhkan

- Akun Google arya (yang sama dengan akun Expo: aryaxrya, bila memungkinkan)
- Akses ke https://console.cloud.google.com/

## Langkah 1 — Buat project Google Cloud

1. Buka https://console.cloud.google.com/ dan login.
2. Klik pemilih project di atas → **New Project**.
3. Nama project: `Zeitplan` → **Create**.
4. Pastikan project `Zeitplan` yang aktif.

## Langkah 2 — OAuth consent screen

1. Menu → **APIs & Services** → **OAuth consent screen**.
2. User Type: pilih **External** → **Create**.
3. Isi:
   - App name: `Zeitplan`
   - User support email: email arya
   - Developer contact information: email arya
4. **Save and Continue** sampai selesai (Scopes dan Test users boleh dilewati
   dulu, tapi tambahkan email arya di **Test users** supaya login bisa
   dicoba selagi aplikasi masih berstatus Testing).
5. Status aplikasi akan **Testing** — itu normal untuk sekarang. Selama
   Testing, hanya email yang ada di Test users yang bisa login.

## Langkah 3 — Web Client ID (wajib)

1. Menu → **APIs & Services** → **Credentials**.
2. **+ Create Credentials** → **OAuth client ID**.
3. Application type: **Web application**.
4. Name: `Zeitplan Web`.
5. Authorized redirect URIs: biarkan kosong dulu (Expo Auth Session memakai
   redirect `https://auth.expo.io/@aryaxrya/zeitplan` untuk Expo Go, dan
   scheme `zeitplan://` untuk build APK — tidak perlu diisi di sini untuk
   alur standar).
6. **Create** → salin **Client ID** (berakhiran `.apps.googleusercontent.com`).
7. Isi ke `app.json` → `expo.extra.googleWebClientId`.

## Langkah 4 — Android Client ID (wajib untuk APK)

1. Di **Credentials** → **+ Create Credentials** → **OAuth client ID**.
2. Application type: **Android**.
3. Name: `Zeitplan Android`.
4. Package name: `id.my.zeitplan.app` (sama persis dengan `app.json`).
5. SHA-1 certificate fingerprint: ambil dari keystore EAS yang dipakai
   build APK pertama. Caranya:
   - Jalankan `eas credentials` di folder proyek → pilih **Android** →
     pilih **production / preview keystore** → tampilkan **SHA-1**.
   - Atau: `eas credentials --platform android` lalu pilih
     **Download credentials** dan baca SHA-1-nya.
6. **Create** → salin **Client ID**.
7. Isi ke `app.json` → `expo.extra.googleAndroidClientId`.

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
   halaman login resmi Google terbuka → setelah berhasil, langsung masuk
   beranda dengan nama akun Google.

## Kalau login gagal

- **"Login Google belum siap"** di aplikasi: Client ID di `app.json` masih
  kosong — ulangi Langkah 3–6.
- **Error 400 / redirect_uri_mismatch**: pastikan Web Client ID yang
  disalin benar dan aplikasi sudah di-rebuild setelah `app.json` diubah.
- **Access blocked / belum bisa login**: email belum masuk **Test users**
  di OAuth consent screen (Langkah 2) — tambahkan email itu.
- **Di Expo Go login tidak jalan**: normal — pakai APK hasil `eas build`.
