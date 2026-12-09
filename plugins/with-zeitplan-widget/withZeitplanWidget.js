/**
 * Expo config plugin: widget layar beranda Android untuk Zeitplan.
 *
 * Dipakai saat `expo prebuild` / `eas build` (bukan di aplikasi).
 * Plugin ini menambahkan ke proyek Android:
 *  - res/xml/zeitplan_widget_info.xml   (AppWidgetProviderInfo)
 *  - res/layout/zeitplan_widget.xml     (tampilan widget / RemoteViews)
 *  - res/values/keep.xml               (lindungi resource widget dari shrinking)
 *  - ZeitplanWidgetProvider.kt          (AppWidgetProvider, baca widget.json)
 *  - entri <receiver> di AndroidManifest.xml
 *
 * Revisi v2.1.4: layout disederhanakan ke LinearLayout + TextView dengan
 * latar solid #0B2CB1 (tanpa drawable gradasi, tanpa View garis warna).
 * Widget v2.1.2/v2.1.3 tetap "Tidak dapat memuat widget" walau provider
 * sudah di-hardening dan setInt sudah dihapus; penyebab yang tersisa
 * diduga ada di drawable gradasi / View garis warna, dan data widget.json
 * sendiri tidak pernah tertulis karena widgetData.ts memakai
 * writeAsStringAsync yang deprecated (sudah diperbaiki ke File.write()).
 * Di v2.1.4 kedua hal itu diperbaiki sekaligus.
 *
 * Cara pakai (dilakukan pemilik proyek, bukan plugin ini):
 *   tambahkan "./plugins/with-zeitplan-widget/withZeitplanWidget"
 *   ke array "plugins" di app.json, lalu jalankan `eas build`.
 *
 * CommonJS, mengikuti gaya config plugin Expo (@expo/config-plugins).
 */
const { withAndroidManifest, withDangerousMod } = require('@expo/config-plugins');
const fs = require('fs');
const path = require('path');

const PROVIDER_CLASS = 'id.my.zeitplan.app.ZeitplanWidgetProvider';
const PROVIDER_SHORT_NAME = '.ZeitplanWidgetProvider';

const WIDGET_INFO_XML = `<?xml version="1.0" encoding="utf-8"?>
<appwidget-provider xmlns:android="http://schemas.android.com/apk/res/android"
    android:minWidth="250dp"
    android:minHeight="180dp"
    android:updatePeriodMillis="1800000"
    android:previewLayout="@layout/zeitplan_widget"
    android:initialLayout="@layout/zeitplan_widget"
    android:resizeMode="horizontal|vertical"
    android:widgetCategory="home_screen" />
`;

/**
 * keep.xml: lindungi resource widget dari resource shrinking (R8).
 * Resource widget hanya dirujuk dari provider Kotlin + AppWidgetProviderInfo
 * XML; tanpa ini, shrinker bisa menganggapnya tidak terpakai dan membuangnya.
 */
const WIDGET_KEEP_XML = `<?xml version="1.0" encoding="utf-8"?>
<resources xmlns:tools="http://schemas.android.com/tools"
    tools:keep="@layout/zeitplan_widget,@xml/zeitplan_widget_info" />
`;

function widgetRow(n) {
  return `
        <LinearLayout
            android:id="@+id/widget_item_${n}"
            android:layout_width="match_parent"
            android:layout_height="wrap_content"
            android:layout_marginTop="10dp"
            android:gravity="center_vertical"
            android:orientation="vertical">

            <TextView
                android:id="@+id/widget_item_${n}_title"
                android:layout_width="match_parent"
                android:layout_height="wrap_content"
                android:ellipsize="end"
                android:maxLines="1"
                android:textColor="#FFFFFF"
                android:textSize="14sp"
                android:textStyle="bold" />

            <TextView
                android:id="@+id/widget_item_${n}_time"
                android:layout_width="match_parent"
                android:layout_height="wrap_content"
                android:layout_marginTop="2dp"
                android:textColor="#CBE9FD"
                android:textSize="12sp" />
        </LinearLayout>`;
}

const WIDGET_LAYOUT_XML = `<?xml version="1.0" encoding="utf-8"?>
<!-- Layout widget (RemoteViews): kartu biru solid + tanggal + 3 upcoming.
     Revisi v2.1.4: latar SOLID #0B2CB1 (bukan drawable gradasi) dan tanpa
     View garis warna — hanya LinearLayout + TextView, elemen RemoteViews
     yang paling dasar dan didukung semua launcher. Widget v2.1.2/v2.1.3
     tetap "Tidak dapat memuat widget" walau provider sudah di-hardening
     dan setInt sudah dihapus, jadi elemen yang tersisa dan dicurigai
     adalah drawable gradasi + View garis warna; keduanya dihapus di sini
     supaya widget TAMPIL dulu. Warna kategori per item dihilangkan
     (judul/waktu tetap tampil). -->
<LinearLayout xmlns:android="http://schemas.android.com/apk/res/android"
    android:id="@+id/widget_root"
    android:layout_width="match_parent"
    android:layout_height="match_parent"
    android:background="#0B2CB1"
    android:orientation="vertical"
    android:padding="16dp">

    <TextView
        android:layout_width="wrap_content"
        android:layout_height="wrap_content"
        android:text="Zeitplan"
        android:textColor="#3781FC"
        android:textSize="12sp"
        android:textStyle="bold" />

    <TextView
        android:id="@+id/widget_date"
        android:layout_width="wrap_content"
        android:layout_height="wrap_content"
        android:layout_marginTop="2dp"
        android:textColor="#FFFFFF"
        android:textSize="22sp"
        android:textStyle="bold" />

    <TextView
        android:id="@+id/widget_day"
        android:layout_width="wrap_content"
        android:layout_height="wrap_content"
        android:textColor="#CBE9FD"
        android:textSize="14sp" />

    <TextView
        android:id="@+id/widget_count"
        android:layout_width="wrap_content"
        android:layout_height="wrap_content"
        android:layout_marginTop="2dp"
        android:textColor="#9DB8E8"
        android:textSize="12sp" />
${widgetRow(1)}${widgetRow(2)}${widgetRow(3)}
    <TextView
        android:id="@+id/widget_empty"
        android:layout_width="match_parent"
        android:layout_height="wrap_content"
        android:layout_marginTop="12dp"
        android:text="Buka Zeitplan untuk melihat jadwalmu"
        android:textColor="#CBE9FD"
        android:textSize="13sp"
        android:visibility="gone" />
</LinearLayout>
`;

const WIDGET_PROVIDER_KT = `package id.my.zeitplan.app

import android.app.PendingIntent
import android.appwidget.AppWidgetManager
import android.appwidget.AppWidgetProvider
import android.content.ComponentName
import android.content.Context
import android.content.Intent
import android.view.View
import android.widget.RemoteViews
import org.json.JSONObject
import java.io.File

/**
 * Widget layar beranda Zeitplan (Android AppWidget).
 *
 * Data dibaca dari file widget.json yang ditulis sisi JavaScript
 * (src/lib/widgetData.ts -> FileSystem.documentDirectory/widget.json).
 * Karena letak documentDirectory di Android bisa berada langsung di
 * filesDir atau di bawah ExperienceData/<...>, file dicari secara
 * rekursif sampai kedalaman 3 dari filesDir.
 *
 * Bila file belum ada (aplikasi belum pernah menulis data widget),
 * widget menampilkan "Buka Zeitplan untuk melihat jadwalmu".
 * Ketuk widget di mana saja membuka aplikasi.
 *
 * PENTING (perbaikan v2.1.2 — widget "Tidak dapat memuat widget"):
 * onUpdate TIDAK BOLEH PERNAH melempar exception — sekali melempar,
 * launcher menampilkan "Tidak dapat memuat widget" dan widget mati
 * total. Karena itu seluruh isi updateWidget dibungkus try/catch dan
 * bila terjadi apa pun, widget menampilkan tampilan darurat (teks
 * fallback) alih-alih crash. Dua penyebab crash yang diperbaiki:
 * - getLaunchIntentForPackage() bisa mengembalikan null; PendingIntent
 *   dengan intent null melempar NullPointerException. Sekarang ada
 *   fallback intent MAIN/LAUNCHER eksplisit, dan bila itu pun gagal,
 *   handler ketuk dilewati saja.
 *
 * PENTING (perbaikan v2.1.3 — akar masalah widget TETAP tidak bisa
 * dimuat di APK 2.1.2 walau provider sudah di-hardening):
 * - RemoteViews.setInt(bar, "setBackgroundColor", ...) SUDAH DIHAPUS.
 *   Alasannya: RemoteViews hanya boleh memanggil method yang
 *   beranotasi @RemotableViewMethod, dan View.setBackgroundColor
 *   TIDAK punya anotasi itu — jadi aksinya GAGAL saat diterapkan
 *   launcher (di proses launcher, BUKAN di proses aplikasi), sehingga
 *   try/catch di provider TIDAK BISA menangkapnya dan launcher
 *   menampilkan "Tidak dapat memuat widget". Bar warna kini memakai
 *   warna statis #2668E8 dari layout XML (tanpa pewarnaan per kategori).
 * - Semua catch diganti dari Exception ke Throwable, supaya Error
 *   (mis. NoSuchFieldError bila resource R tidak ditemukan) juga
 *   menampilkan tampilan darurat, bukan mematikan widget.
 *
 * CATATAN UNTUK PENGGUNA: widget yang sudah dipasang SEBELUM update
 * ini (dari APK lama yang widget-nya rusak) bisa tetap menampilkan
 * error — hapus widget lama dari layar beranda lalu pasang lagi yang
 * baru setelah menginstal APK 2.1.3.
 */
class ZeitplanWidgetProvider : AppWidgetProvider() {

    override fun onUpdate(
        context: Context,
        appWidgetManager: AppWidgetManager,
        appWidgetIds: IntArray,
    ) {
        for (appWidgetId in appWidgetIds) {
            try {
                updateWidget(context, appWidgetManager, appWidgetId)
            } catch (_: Throwable) {
                // Jangan pernah biarkan satu widget gagal merusak yang lain:
                // tampilkan tampilan darurat untuk widget ini.
                try {
                    applyFallback(context, appWidgetManager, appWidgetId)
                } catch (_: Throwable) {
                    // Benar-benar tidak bisa menampilkan apa pun — diam saja.
                }
            }
        }
    }

    private fun updateWidget(
        context: Context,
        appWidgetManager: AppWidgetManager,
        appWidgetId: Int,
    ) {
        try {
            val views = RemoteViews(context.packageName, R.layout.zeitplan_widget)

            // Ketuk widget -> buka aplikasi. Intent peluncur bisa null
            // (mis. aktivitas utama belum terdaftar saat provider
            // dipanggil) — pakai fallback MAIN/LAUNCHER eksplisit, dan
            // bila tetap tidak ada, lewati handler ketuk (widget tetap
            // tampil, hanya tidak bisa diketuk).
            val launchIntent: Intent? =
                context.packageManager.getLaunchIntentForPackage(context.packageName)
                    ?: Intent(Intent.ACTION_MAIN).apply {
                        addCategory(Intent.CATEGORY_LAUNCHER)
                        setPackage(context.packageName)
                        flags = Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_RESET_TASK_IF_NEEDED
                    }.takeIf {
                        context.packageManager.resolveActivity(it, 0) != null
                    }
            if (launchIntent != null) {
                val pendingIntent = PendingIntent.getActivity(
                    context,
                    0,
                    launchIntent,
                    PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE,
                )
                views.setOnClickPendingIntent(R.id.widget_root, pendingIntent)
            }

            val data = readWidgetData(context)
            if (data == null) {
                views.setTextViewText(R.id.widget_date, "Zeitplan")
                views.setTextViewText(R.id.widget_day, "")
                views.setTextViewText(R.id.widget_count, "")
                views.setTextViewText(
                    R.id.widget_empty,
                    "Buka Zeitplan untuk melihat jadwalmu",
                )
                views.setViewVisibility(R.id.widget_empty, View.VISIBLE)
                hideAllItems(views)
            } else {
                views.setTextViewText(
                    R.id.widget_date,
                    data.optString("dateLabel", ""),
                )
                views.setTextViewText(
                    R.id.widget_day,
                    data.optString("dayLabel", ""),
                )
                val total = data.optInt("totalCount", 0)
                views.setTextViewText(
                    R.id.widget_count,
                    "$total acara hari ini",
                )

                val items = data.optJSONArray("items")
                val rowIds = intArrayOf(
                    R.id.widget_item_1,
                    R.id.widget_item_2,
                    R.id.widget_item_3,
                )
                val titleIds = intArrayOf(
                    R.id.widget_item_1_title,
                    R.id.widget_item_2_title,
                    R.id.widget_item_3_title,
                )
                val timeIds = intArrayOf(
                    R.id.widget_item_1_time,
                    R.id.widget_item_2_time,
                    R.id.widget_item_3_time,
                )

                var shown = 0
                for (i in 0 until 3) {
                    val item = items?.optJSONObject(i)
                    if (item == null) {
                        views.setViewVisibility(rowIds[i], View.GONE)
                        continue
                    }
                    shown += 1
                    views.setViewVisibility(rowIds[i], View.VISIBLE)
                    views.setTextViewText(titleIds[i], item.optString("title", ""))
                    views.setTextViewText(timeIds[i], item.optString("time", ""))
                    // Bar warna TIDAK diwarnai per kategori (lihat
                    // komentar di atas): setInt("setBackgroundColor")
                    // bukan method remotable, jadi gagal di launcher.
                    // Bar memakai warna statis #2668E8 dari layout.
                }

                if (shown == 0) {
                    views.setTextViewText(
                        R.id.widget_empty,
                        "Tidak ada acara berikutnya",
                    )
                    views.setViewVisibility(R.id.widget_empty, View.VISIBLE)
                } else {
                    views.setViewVisibility(R.id.widget_empty, View.GONE)
                }
            }

            appWidgetManager.updateAppWidget(appWidgetId, views)
        } catch (_: Throwable) {
            // Gagal total di widget ini — tampilkan tampilan darurat,
            // jangan biarkan exception naik ke onUpdate.
            applyFallback(context, appWidgetManager, appWidgetId)
        }
    }

    /** Tampilan darurat: hanya teks fallback, tanpa data dan tanpa klik. */
    private fun applyFallback(
        context: Context,
        appWidgetManager: AppWidgetManager,
        appWidgetId: Int,
    ) {
        val views = RemoteViews(context.packageName, R.layout.zeitplan_widget)
        views.setTextViewText(R.id.widget_date, "Zeitplan")
        views.setTextViewText(R.id.widget_day, "")
        views.setTextViewText(R.id.widget_count, "")
        views.setTextViewText(
            R.id.widget_empty,
            "Buka Zeitplan untuk melihat jadwalmu",
        )
        views.setViewVisibility(R.id.widget_empty, View.VISIBLE)
        hideAllItems(views)
        appWidgetManager.updateAppWidget(appWidgetId, views)
    }

    private fun hideAllItems(views: RemoteViews) {
        views.setViewVisibility(R.id.widget_item_1, View.GONE)
        views.setViewVisibility(R.id.widget_item_2, View.GONE)
        views.setViewVisibility(R.id.widget_item_3, View.GONE)
    }

    private fun readWidgetData(context: Context): JSONObject? {
        val file = findWidgetFile(context.filesDir) ?: return null
        return try {
            JSONObject(file.readText(Charsets.UTF_8))
        } catch (_: Exception) {
            null
        }
    }

    private fun findWidgetFile(dir: File, depth: Int = 0): File? {
        val direct = File(dir, "widget.json")
        if (direct.exists()) return direct
        if (depth >= 3) return null
        val children = dir.listFiles() ?: return null
        for (child in children) {
            if (child.isDirectory) {
                val found = findWidgetFile(child, depth + 1)
                if (found != null) return found
            }
        }
        return null
    }
}
`;

function writeFile(projectRoot, relPath, contents) {
  const fullPath = path.join(projectRoot, relPath);
  fs.mkdirSync(path.dirname(fullPath), { recursive: true });
  fs.writeFileSync(fullPath, contents);
}

function withZeitplanWidget(config) {
  // 1) Daftarkan provider widget di AndroidManifest.xml.
  config = withAndroidManifest(config, (modConfig) => {
    const manifest = modConfig.modResults.manifest;
    const app = manifest.application && manifest.application[0];
    if (!app) return modConfig;
    app.receiver = app.receiver || [];
    const alreadyRegistered = app.receiver.some((r) => {
      const name = r.$ && r.$['android:name'];
      return name === PROVIDER_CLASS || name === PROVIDER_SHORT_NAME;
    });
    if (!alreadyRegistered) {
      app.receiver.push({
        $: {
          'android:name': PROVIDER_CLASS,
          'android:exported': 'true',
          'android:label': 'Zeitplan',
        },
        'intent-filter': [
          {
            action: [
              {
                $: {
                  'android:name':
                    'android.appwidget.action.APPWIDGET_UPDATE',
                },
              },
            ],
          },
        ],
        'meta-data': [
          {
            $: {
              'android:name': 'android.appwidget.provider',
              'android:resource': '@xml/zeitplan_widget_info',
            },
          },
        ],
      });
    }
    return modConfig;
  });

  // 2) Tulis file-file native Android (res + provider Kotlin) saat prebuild.
  config = withDangerousMod(config, [
    'android',
    async (modConfig) => {
      const projectRoot = modConfig.modRequest.projectRoot;
      const androidRoot = path.join(projectRoot, 'android');
      writeFile(
        androidRoot,
        path.join('app', 'src', 'main', 'res', 'xml', 'zeitplan_widget_info.xml'),
        WIDGET_INFO_XML,
      );
      writeFile(
        androidRoot,
        path.join('app', 'src', 'main', 'res', 'layout', 'zeitplan_widget.xml'),
        WIDGET_LAYOUT_XML,
      );
      writeFile(
        androidRoot,
        path.join('app', 'src', 'main', 'res', 'values', 'keep.xml'),
        WIDGET_KEEP_XML,
      );
      writeFile(
        androidRoot,
        path.join(
          'app',
          'src',
          'main',
          'java',
          'id',
          'my',
          'zeitplan',
          'app',
          'ZeitplanWidgetProvider.kt',
        ),
        WIDGET_PROVIDER_KT,
      );
      return modConfig;
    },
  ]);

  return config;
}

module.exports = withZeitplanWidget;
