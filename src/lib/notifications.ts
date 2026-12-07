/**
 * Pembungkus izin notifikasi dengan lazy require.
 *
 * `expo-notifications` meng-import `expo-application` lewat rantai
 * `getExpoPushTokenAsync`, dan `expo-application` memanggil native
 * module `ExpoApplication` saat modulnya dimuat. Di Expo Go modul
 * native itu tidak selalu ada — meng-import `expo-notifications` di
 * atas file membuat aplikasi crash saat startup ("Cannot find native
 * module 'ExpoApplication'") sebelum layar apa pun tampil. Karena itu
 * pustaka ini TIDAK di-import di atas file mana pun; ia di-require
 * malas di dalam fungsi di bawah, hanya saat pengguna benar-benar
 * meminta izin notifikasi. Bila modul native tidak ada, require
 * melempar dan fungsi mengembalikan 'unavailable', lalu pemanggil
 * menampilkan pesan yang ramah, bukan crash.
 */

export type NotifPermission = 'granted' | 'denied' | 'unavailable';

export async function requestNotificationPermission(): Promise<NotifPermission> {
  try {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const Notifications = require('expo-notifications') as {
      requestPermissionsAsync: () => Promise<{ status: string }>;
    };
    const res = await Notifications.requestPermissionsAsync();
    return res.status === 'granted' ? 'granted' : 'denied';
  } catch {
    return 'unavailable';
  }
}
