# Aset aplikasi

Folder ini berisi ikon & splash screen aplikasi. File gambar (PNG)
**tidak disertakan** di repo karena repo ini di-push sebagai teks;
buat file-file berikut sebelum build APK:

| File | Ukuran | Keterangan |
| --- | --- | --- |
| `icon.png` | 1024×1024 | Ikon aplikasi (kepala Mister Owl) |
| `adaptive-icon.png` | 1024×1024 | Ikon Android adaptive |
| `splash.png` | 1284×2778 | Layar pembuka (logo + "Zeitplan") |
| `favicon.png` | 256×256 | Ikon web (dipakai `expo start --web`) |

Cara cepat membuat placeholder (butuh Python + Pillow):

```bash
pip install pillow
python3 ../scripts/generate-assets.py
```

Lalu isi di `app.json`:

```json
{
  "expo": {
    "icon": "./assets/icon.png",
    "splash": { "image": "./assets/splash.png", "backgroundColor": "#2668E8" },
    "android": { "adaptiveIcon": { "foregroundImage": "./assets/adaptive-icon.png", "backgroundColor": "#2668E8" } },
    "web": { "favicon": "./assets/favicon.png" }
  }
}
```

Ganti placeholder dengan gambar Mister Owl asli sebelum rilis.
Gambar placeholder yang dibuat script ini adalah karya asli sederhana
(bentuk geometris + teks) dan ikut berlisensi MIT; font yang dipakai
script adalah DejaVu Sans Bold bila tersedia (font bebas, berbasis
Bitstream Vera) atau font default Pillow (lisensi HPND).
