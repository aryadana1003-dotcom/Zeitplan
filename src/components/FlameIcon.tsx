import React, { useEffect, useRef } from 'react';
import { Animated, View } from 'react-native';
import Svg, { Circle, Defs, G, LinearGradient, Path, RadialGradient, Stop } from 'react-native-svg';

/**
 * Api streak 4 tahap (permintaan arya 2026-12-08): target 7 hari (1
 * minggu) per tahap. Api membesar dan berubah warna tiap minggu:
 *   Minggu 1 (hari 1–7)   : Kuning keemasan
 *   Minggu 2 (hari 8–14)  : Oranye menyala
 *   Minggu 3 (hari 15–21) : Merah membara
 *   Minggu 4 (hari 22–28) : Inferno berkobar-kobar
 * Di atas 28 hari tetap di tahap Inferno (maksimum). Streak 0 =
 * tahap 0 ("Belum menyala", api redup kebiruan).
 *
 * Bentuk api memakai path ikon Flame (Lucide, ISC) yang digambar
 * ulang dengan gradasi warna tahapnya — BUKAN lagi ikon Flame polos.
 * Animasi berkobar: skala + opacity berdenyut (Animated native
 * driver). Tahap tinggi = denyut lebih cepat & lebih besar.
 */

export interface FlameStage {
  /** 0 = belum menyala, 1–4 = minggu ke-1..4 */
  stage: number;
  /** Nomor minggu (1–4; 0 bila belum menyala) */
  week: number;
  /** Nama tahap, mis. "Api Emas" */
  name: string;
  /** Penjelasan singkat tahap ini */
  desc: string;
  /** Rentang hari tahap ini, mis. "Hari 1–7" */
  dayRange: string;
  /** Gradasi api: [atas (terang), tengah, bawah (gelap)] */
  colors: [string, string, string];
  /** Warna api dalam (lidah api kecil di tengah) */
  innerColor: string;
  /** Pengali ukuran terhadap `size` yang diminta */
  sizeScale: number;
  /** Durasi satu denyut (ms) — makin kecil makin cepat berkobar */
  flickerDuration: number;
  /** Amplitudo denyut skala */
  flickerAmplitude: number;
}

export const FLAME_STAGES: FlameStage[] = [
  {
    stage: 0,
    week: 0,
    name: 'Belum menyala',
    desc: 'Selesaikan 1 tugas hari ini untuk menyalakan api.',
    dayRange: 'Hari 0',
    colors: ['#C7D6F5', '#8FB0FF', '#5F7099'],
    innerColor: '#E2E8F0',
    sizeScale: 0.9,
    flickerDuration: 1100,
    flickerAmplitude: 0.02,
  },
  {
    stage: 1,
    week: 1,
    name: 'Api Emas',
    desc: 'Kuning keemasan — api kecil yang mulai berkobar.',
    dayRange: 'Hari 1–7',
    colors: ['#FEF08A', '#FBBF24', '#D97706'],
    innerColor: '#FFFBEB',
    sizeScale: 1.0,
    flickerDuration: 900,
    flickerAmplitude: 0.03,
  },
  {
    stage: 2,
    week: 2,
    name: 'Api Oranye',
    desc: 'Oranye menyala — api bertambah besar.',
    dayRange: 'Hari 8–14',
    colors: ['#FED7AA', '#F97316', '#C2410C'],
    innerColor: '#FFEDD5',
    sizeScale: 1.15,
    flickerDuration: 700,
    flickerAmplitude: 0.05,
  },
  {
    stage: 3,
    week: 3,
    name: 'Api Merah Membara',
    desc: 'Merah membara — api makin besar dan panas.',
    dayRange: 'Hari 15–21',
    colors: ['#FECACA', '#EF4444', '#991B1B'],
    innerColor: '#FEE2E2',
    sizeScale: 1.3,
    flickerDuration: 550,
    flickerAmplitude: 0.07,
  },
  {
    stage: 4,
    week: 4,
    name: 'Api Inferno',
    desc: 'Inferno berkobar-kobar — tahap tertinggi.',
    dayRange: 'Hari 22–28+',
    colors: ['#FEF08A', '#F97316', '#7F1D1D'],
    innerColor: '#FFFBEB',
    sizeScale: 1.45,
    flickerDuration: 420,
    flickerAmplitude: 0.09,
  },
];

/** Tahap api dari jumlah hari streak (0–4). */
export function getStreakStage(streak: number): FlameStage {
  if (streak <= 0) return FLAME_STAGES[0];
  const week = Math.min(4, Math.ceil(streak / 7));
  return FLAME_STAGES[week];
}

/**
 * Progres menuju tahap berikutnya.
 * Tahap berubah di kelipatan 7+1: tahap 2 mulai hari ke-8, tahap 3
 * hari ke-15, tahap 4 hari ke-22. Jadi "hari lagi" = jarak ke hari
 * pertama tahap berikutnya (bukan sisa hari di minggu ini):
 * - streak 6  → tahap 1, hari ke-6, 2 hari lagi menuju tahap 2.
 * - streak 7  → tahap 1, hari ke-7, 1 hari lagi menuju tahap 2.
 * - streak 13 → tahap 2, hari ke-6, 2 hari lagi menuju tahap 3.
 * - streak 0  → 1 hari lagi untuk menyalakan api (tahap 1).
 * - streak >= 28: sudah di puncak (progress 1, daysLeft 0).
 */
export function weekProgress(streak: number): {
  week: number;
  dayInWeek: number;
  daysLeft: number;
  progress: number;
  atPeak: boolean;
} {
  if (streak >= 28) {
    return { week: 4, dayInWeek: 7, daysLeft: 0, progress: 1, atPeak: true };
  }
  if (streak <= 0) {
    return { week: 1, dayInWeek: 0, daysLeft: 1, progress: 0, atPeak: false };
  }
  const week = Math.ceil(streak / 7); // 1..4
  const dayInWeek = streak - (week - 1) * 7; // 1..7
  return {
    week,
    dayInWeek,
    daysLeft: 8 - dayInWeek, // 1..7 hari menuju tahap berikutnya
    progress: dayInWeek / 7,
    atPeak: false,
  };
}

/** Path api (ikon Flame Lucide, viewBox 0 0 24 24). */
const FLAME_PATH =
  'M8.5 14.5A2.5 2.5 0 0 0 11 12c0-1.38-.5-2-1-3-1.072-2.143-.224-4.054 2-6 .5 2.5 2 4.9 4 6.5 2 1.6 3 3.5 3 5.5a7 7 0 1 1-14 0c0-1.153.433-2.294 1-3a2.5 2.5 0 0 0 2.5 2.5z';

let nextGradientId = 0;

/**
 * Posisi percikan api (ember) — deterministik (bukan acak) supaya
 * susunannya stabil antar render. `left` = posisi horizontal relatif
 * terhadap lebar wadah, `drift` = geser horizontal saat naik (px).
 * Pola yang dipakai di web/GitHub untuk efek api: partikel kecil naik
 * dari pangkal api sambil memudar (opacity 0 → 1 → 0), berulang dengan
 * jeda berbeda-beda supaya tidak serempak.
 */
const EMBER_SPOTS = [
  { left: 0.22, size: 4, delay: 0, drift: -6 },
  { left: 0.38, size: 3, delay: 350, drift: 4 },
  { left: 0.55, size: 5, delay: 700, drift: -3 },
  { left: 0.68, size: 3, delay: 200, drift: 6 },
  { left: 0.3, size: 3, delay: 950, drift: -8 },
  { left: 0.48, size: 4, delay: 1200, drift: 3 },
  { left: 0.62, size: 3, delay: 1500, drift: -5 },
  { left: 0.42, size: 5, delay: 500, drift: 8 },
  { left: 0.75, size: 3, delay: 850, drift: -4 },
  { left: 0.18, size: 4, delay: 1100, drift: 5 },
];

/** Jumlah percikan per tahap (tahap 0 = api padam: tidak ada). */
const EMBERS_PER_STAGE = [0, 4, 6, 8, 10];

/** Satu percikan api yang naik lalu memudar, berulang tanpa henti. */
function Ember({
  spot,
  color,
  duration,
  rise,
  container,
}: {
  spot: (typeof EMBER_SPOTS)[number];
  color: string;
  duration: number;
  rise: number;
  container: number;
}) {
  const p = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    const anim = Animated.loop(
      Animated.sequence([
        Animated.delay(spot.delay),
        Animated.timing(p, { toValue: 1, duration, useNativeDriver: true }),
        // Reset instan ke 0 supaya siklus berikutnya mulai dari bawah lagi.
        Animated.timing(p, { toValue: 0, duration: 1, useNativeDriver: true }),
      ]),
    );
    anim.start();
    return () => anim.stop();
  }, [p, duration, spot.delay]);

  const translateY = p.interpolate({ inputRange: [0, 1], outputRange: [0, -rise] });
  const translateX = p.interpolate({ inputRange: [0, 1], outputRange: [0, spot.drift] });
  const opacity = p.interpolate({
    inputRange: [0, 0.15, 0.7, 1],
    outputRange: [0, 1, 1, 0],
  });

  return (
    <Animated.View
      style={{
        position: 'absolute',
        left: container * spot.left,
        bottom: container * 0.22,
        width: spot.size,
        height: spot.size,
        borderRadius: spot.size / 2,
        backgroundColor: color,
        opacity,
        transform: [{ translateX }, { translateY }],
      }}
    />
  );
}

/**
 * Api streak bertahap dengan gradasi + animasi berkobar.
 * `size` = ukuran dasar; ukuran akhir = size × sizeScale tahap.
 *
 * Efek (revisi 2026-12-08, inspirasi pola efek api di web: radial
 * gradient glow + partikel ember naik + flicker):
 * - CAHAYA MEMBARA (glow): lingkaran radial gradient di belakang api,
 *   warnanya mengikuti tahap, berdenyut bersama api.
 * - PERCIKAN API (ember): partikel kecil naik dari pangkal api sambil
 *   memudar; makin banyak & makin cepat di tahap tinggi.
 * - BERKOBAR: api meregang ke atas (scaleY > scaleX) + bergoyang
 *   sedikit ke kiri-kanan, makin intens tiap tahap.
 * Efek penuh hanya aktif untuk api BESAR (size >= 48, mis. di pop-up
 * statistik); api kecil di kartu Beranda/Profil memakai versi
 * sederhana (gradasi + denyut saja) supaya kartu tetap ringan.
 * TIDAK ADA lagi lingkaran di belakang api — lingkaran cokelat gelap
 * #3A1F0D di pop-up sudah dihapus atas permintaan arya.
 */
export function FlameIcon({ streak, size }: { streak: number; size: number }) {
  const stage = getStreakStage(streak);
  // ID gradasi unik per instance (bila tidak unik, beberapa api di
  // layar yang sama akan berbagi gradasi yang salah).
  const gradientIdRef = useRef<string | null>(null);
  if (gradientIdRef.current === null) {
    nextGradientId += 1;
    gradientIdRef.current = `flameGrad${nextGradientId}`;
  }
  const gradientId = gradientIdRef.current;
  const flicker = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    const anim = Animated.loop(
      Animated.sequence([
        Animated.timing(flicker, {
          toValue: 1,
          duration: stage.flickerDuration,
          useNativeDriver: true,
        }),
        Animated.timing(flicker, {
          toValue: 0,
          duration: stage.flickerDuration,
          useNativeDriver: true,
        }),
      ]),
    );
    anim.start();
    return () => anim.stop();
  }, [flicker, stage.flickerDuration]);

  // Api meregang ke atas lebih besar daripada ke samping (seperti api
  // asli), plus goyangan kecil kiri-kanan.
  const scaleY = flicker.interpolate({
    inputRange: [0, 1],
    outputRange: [1, 1 + stage.flickerAmplitude * 1.5],
  });
  const scaleX = flicker.interpolate({
    inputRange: [0, 1],
    outputRange: [1, 1 + stage.flickerAmplitude * 0.7],
  });
  const sway = flicker.interpolate({ inputRange: [0, 1], outputRange: [-2.5, 2.5] });
  const opacity = flicker.interpolate({
    inputRange: [0, 1],
    outputRange: [0.9, 1],
  });
  const glowOpacity = flicker.interpolate({ inputRange: [0, 1], outputRange: [0.6, 1] });
  const glowScale = flicker.interpolate({ inputRange: [0, 1], outputRange: [0.96, 1.06] });

  const finalSize = Math.round(size * stage.sizeScale);
  const effects = size >= 48 && stage.stage > 0;
  const emberCount = EMBERS_PER_STAGE[stage.stage] ?? 0;
  const emberDuration = Math.max(1200, 2400 - stage.stage * 250);
  // Wadah lebih besar dari api supaya glow + percikan punya ruang.
  const container = effects ? Math.round(finalSize * 1.35) : finalSize;

  if (!effects) {
    return (
      <Animated.View style={{ opacity, transform: [{ translateX: sway }, { scaleX }, { scaleY }] }}>
        <Svg width={finalSize} height={finalSize} viewBox="0 0 24 24">
          <Defs>
            <LinearGradient id={gradientId} x1="0" y1="0" x2="0" y2="1">
              <Stop offset="0%" stopColor={stage.colors[0]} />
              <Stop offset="55%" stopColor={stage.colors[1]} />
              <Stop offset="100%" stopColor={stage.colors[2]} />
            </LinearGradient>
          </Defs>
          <Path d={FLAME_PATH} fill={`url(#${gradientId})`} />
          {/* Lidah api dalam: api yang sama diperkecil ~55% di tengah. */}
          <G transform="translate(4.7, 5.2) scale(0.55)">
            <Path d={FLAME_PATH} fill={stage.innerColor} opacity={0.9} />
          </G>
        </Svg>
      </Animated.View>
    );
  }

  return (
    <View
      style={{
        width: container,
        height: container,
        alignItems: 'center',
        justifyContent: 'center',
      }}>
      {/* Cahaya membara di belakang api (radial gradient, berdenyut). */}
      <Animated.View
        style={{
          position: 'absolute',
          width: container,
          height: container,
          opacity: glowOpacity,
          transform: [{ scale: glowScale }],
        }}>
        <Svg width={container} height={container} viewBox={`0 0 ${container} ${container}`}>
          <Defs>
            <RadialGradient
              id={`${gradientId}-glow`}
              cx="50%"
              cy="58%"
              r="55%">
              <Stop offset="0%" stopColor={stage.colors[1]} stopOpacity={0.55} />
              <Stop offset="60%" stopColor={stage.colors[1]} stopOpacity={0.18} />
              <Stop offset="100%" stopColor={stage.colors[1]} stopOpacity={0} />
            </RadialGradient>
          </Defs>
          <Circle
            cx={container / 2}
            cy={container * 0.58}
            r={container * 0.5}
            fill={`url(#${gradientId}-glow)`}
          />
        </Svg>
      </Animated.View>

      {/* Api utama. */}
      <Animated.View style={{ opacity, transform: [{ translateX: sway }, { scaleX }, { scaleY }] }}>
        <Svg width={finalSize} height={finalSize} viewBox="0 0 24 24">
          <Defs>
            <LinearGradient id={gradientId} x1="0" y1="0" x2="0" y2="1">
              <Stop offset="0%" stopColor={stage.colors[0]} />
              <Stop offset="55%" stopColor={stage.colors[1]} />
              <Stop offset="100%" stopColor={stage.colors[2]} />
            </LinearGradient>
          </Defs>
          <Path d={FLAME_PATH} fill={`url(#${gradientId})`} />
          <G transform="translate(4.7, 5.2) scale(0.55)">
            <Path d={FLAME_PATH} fill={stage.innerColor} opacity={0.9} />
          </G>
        </Svg>
      </Animated.View>

      {/* Percikan api yang naik dan memudar. */}
      {EMBER_SPOTS.slice(0, emberCount).map((spot, i) => (
        <Ember
          key={i}
          spot={spot}
          color={i % 2 === 0 ? stage.colors[0] : stage.colors[1]}
          duration={emberDuration}
          rise={container * 0.72}
          container={container}
        />
      ))}
    </View>
  );
}
