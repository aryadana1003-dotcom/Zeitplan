import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Alert,
  Dimensions,
  FlatList,
  Image,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import * as ImagePicker from 'expo-image-picker';
import { LinearGradient } from 'expo-linear-gradient';
import {
  CalendarDays,
  ChevronLeft,
  ChevronRight,
  ImagePlus,
  Plus,
  Table2,
  Trash2,
  Users,
  X,
} from 'lucide-react-native';
import { CATEGORIES, useTheme, useZeitplan } from '../lib/store';
import {
  addDaysKey,
  dayNameLong,
  dayNameShort,
  formatDateLong,
  formatDateShort,
  pad,
  parseKey,
  timeToMinutes,
  todayKey,
  todayWeekday,
} from '../lib/dates';
import { CATEGORY_COLORS } from '../types';
import type { AgendaItem, Category } from '../types';
import {
  FONT,
  BLUE,
  BLUE_LIGHT,
  Card,
  CategoryChip,
  CenteredModal,
  EmptyState,
  PrimaryButton,
  PriorityBadge,
  SectionTitle,
} from '../components/ui';
import { TimeField } from '../components/pickers';

const SCREEN_WIDTH = Dimensions.get('window').width;
const MONTH_WIDTH = SCREEN_WIDTH - 32;

interface MonthItem {
  year: number;
  month: number; // 0-11
}

function buildMonths(): MonthItem[] {
  const now = new Date();
  const out: MonthItem[] = [];
  for (let offset = -6; offset <= 6; offset++) {
    const d = new Date(now.getFullYear(), now.getMonth() + offset, 1);
    out.push({ year: d.getFullYear(), month: d.getMonth() });
  }
  return out;
}

const MONTHS_ID = [
  'Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni',
  'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember',
];

type CalView = 'month' | 'week' | 'day' | 'year';

export default function ScheduleScreen() {
  const { state, account, addAgenda, deleteAgenda } = useZeitplan();
  const { theme, isDark } = useTheme();
  const [selectedDay, setSelectedDay] = useState<number>(todayWeekday());
  const [agendaModal, setAgendaModal] = useState<{ dateKey: string | null; day: number } | null>(null);
  const [dayDetail, setDayDetail] = useState<string | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<AgendaItem | null>(null);
  const [weekTableOpen, setWeekTableOpen] = useState(false);
  const [title, setTitle] = useState('');
  const [start, setStart] = useState('09:00');
  const [end, setEnd] = useState('10:00');
  const [category, setCategory] = useState<Category>('Kerja');
  const [photoUri, setPhotoUri] = useState<string | null>(null);

  // Kalender
  const [calView, setCalView] = useState<CalView>('month');
  const [monthIndex, setMonthIndex] = useState(6);
  const [weekAnchor, setWeekAnchor] = useState<string>(todayKey());
  // Rotasi foto tanggal: bila >1 agenda berfoto di tanggal yang sama,
  // gambar di sel tanggal berganti otomatis tiap 3 detik.
  const [photoTick, setPhotoTick] = useState(0);
  useEffect(() => {
    const t = setInterval(() => setPhotoTick((v) => v + 1), 3000);
    return () => clearInterval(t);
  }, []);

  const months = useMemo(buildMonths, []);
  const monthListRef = useRef<FlatList<MonthItem> | null>(null);

  const dayAgenda = useMemo(
    () =>
      state.agenda
        .filter((a) => a.day === selectedDay && !a.date)
        .sort((a, b) => timeToMinutes(a.start) - timeToMinutes(b.start)),
    [state.agenda, selectedDay],
  );

  const taskDates = useMemo(
    () => new Set(state.tasks.map((t) => t.deadline)),
    [state.tasks],
  );

  /** Semua agenda pada tanggal tertentu (ber-tanggal + berulang mingguan). */
  const agendasOnDate = (dateKey: string): AgendaItem[] => {
    const d = parseKey(dateKey);
    const day = (d.getDay() + 6) % 7; // Senin=0
    return state.agenda
      .filter((a) => a.date === dateKey || (!a.date && a.day === day))
      .sort((a, b) => timeToMinutes(a.start) - timeToMinutes(b.start));
  };

  /** Foto yang tampil di sel tanggal (berotasi bila lebih dari 1). */
  const photoOnDate = (dateKey: string): string | null => {
    const photos = agendasOnDate(dateKey)
      .map((a) => a.photoUri)
      .filter((u): u is string => !!u);
    if (photos.length === 0) return null;
    return photos[photoTick % photos.length];
  };

  const hasAgendaOn = (dateKey: string): boolean => agendasOnDate(dateKey).length > 0;

  const openAgendaForDay = (day: number) => {
    setTitle('');
    setStart('09:00');
    setEnd('10:00');
    setCategory('Kerja');
    setPhotoUri(null);
    setAgendaModal({ dateKey: null, day });
  };

  const openAgendaForDate = (dateKey: string) => {
    const d = parseKey(dateKey);
    const day = (d.getDay() + 6) % 7; // Senin=0
    setTitle('');
    setStart('09:00');
    setEnd('10:00');
    setCategory('Kerja');
    setPhotoUri(null);
    setAgendaModal({ dateKey, day });
  };

  /** Ketuk tanggal: bila ada agenda, tampilkan daftarnya + tombol tambah. */
  const onDatePress = (dateKey: string) => {
    setDayDetail(dateKey);
  };

  const submitAgenda = () => {
    if (!title.trim() || !agendaModal) return;
    if (timeToMinutes(end) <= timeToMinutes(start)) {
      Alert.alert('Jam tidak valid', 'Jam selesai harus setelah jam mulai.');
      return;
    }
    addAgenda({
      title: title.trim(),
      category,
      day: agendaModal.day,
      start,
      end,
      date: agendaModal.dateKey ?? undefined,
      photoUri: photoUri ?? undefined,
    });
    setAgendaModal(null);
    setDayDetail(null);
    setTitle('');
    setPhotoUri(null);
  };

  const pickAgendaPhoto = async () => {
    const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (perm.status !== 'granted') {
      Alert.alert(
        'Izin galeri dibutuhkan',
        'Izinkan Zeitplan mengakses galeri supaya kamu bisa memilih foto agenda.',
      );
      return;
    }
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images'],
      allowsEditing: true,
      aspect: [4, 3],
      quality: 0.7,
    });
    if (!result.canceled && result.assets[0]) {
      setPhotoUri(result.assets[0].uri);
    }
  };

  const scrollToMonth = (idx: number) => {
    const clamped = Math.max(0, Math.min(months.length - 1, idx));
    try {
      monthListRef.current?.scrollToIndex({ index: clamped, animated: true });
    } catch {
      monthListRef.current?.scrollToOffset({ offset: clamped * MONTH_WIDTH, animated: true });
    }
    setMonthIndex(clamped);
  };

  const onViewPress = (v: CalView) => {
    if (v === 'day' || v === 'year') {
      Alert.alert('Segera hadir', `Tampilan ${v === 'day' ? 'Hari' : 'Tahun'} akan hadir di pembaruan berikutnya.`);
      return;
    }
    setCalView(v);
  };

  // Minggu ini (Senin-Minggu) untuk tabel mingguan.
  const weekDays = useMemo(() => {
    const monday = addDaysKey(todayKey(), -todayWeekday());
    return Array.from({ length: 7 }, (_, i) => addDaysKey(monday, i));
  }, []);

  const weekRows = useMemo(() => {
    return weekDays.map((dateKey) => {
      const d = parseKey(dateKey);
      const day = (d.getDay() + 6) % 7;
      const agendaRows = state.agenda
        .filter((a) => a.date === dateKey || (!a.date && a.day === day))
        .map((a) => ({
          id: `a-${a.id}`,
          time: `${a.start}–${a.end}`,
          timeSort: timeToMinutes(a.start),
          title: a.title,
          category: a.category,
          priority: null as string | null,
          status: 'Terjadwal',
          done: false,
        }));
      const taskRows = state.tasks
        .filter((t) => t.deadline === dateKey)
        .map((t) => ({
          id: `t-${t.id}`,
          time: t.time,
          timeSort: timeToMinutes(t.time),
          title: t.title,
          category: t.category,
          priority: t.priority,
          status: t.done ? 'Selesai' : dateKey < todayKey() ? 'Terlewat' : 'Belum',
          done: t.done,
        }));
      const items = [...agendaRows, ...taskRows].sort((a, b) => a.timeSort - b.timeSort);
      return { dateKey, day, items };
    });
  }, [weekDays, state.agenda, state.tasks]);

  // Minggu yang ditampilkan di tampilan Week (berjangkar pada weekAnchor).
  const weekStripDays = useMemo(() => {
    const monday = addDaysKey(weekAnchor, -(parseKey(weekAnchor).getDay() + 6) % 7);
    return Array.from({ length: 7 }, (_, i) => addDaysKey(monday, i));
  }, [weekAnchor]);

  const renderMonth = ({ item }: { item: MonthItem }) => {
    const { year, month } = item;
    const firstWeekday = (new Date(year, month, 1).getDay() + 6) % 7; // Senin=0
    const daysInMonth = new Date(year, month + 1, 0).getDate();
    const cells: (number | null)[] = [
      ...Array<null>(firstWeekday).fill(null),
      ...Array.from({ length: daysInMonth }, (_, i) => i + 1),
    ];
    return (
      <View style={{ width: MONTH_WIDTH, paddingHorizontal: 2 }}>
        <View style={styles.monthGrid}>
          {['S', 'S', 'R', 'K', 'J', 'S', 'M'].map((d, i) => (
            <Text key={i} style={[styles.calHead, { color: theme.muted }]}>{d}</Text>
          ))}
          {cells.map((day, i) => {
            if (day === null) return <View key={`e-${i}`} style={styles.calCell} />;
            const key = `${year}-${pad(month + 1)}-${pad(day)}`;
            const hasTask = taskDates.has(key);
            const hasAgenda = hasAgendaOn(key);
            const isTodayCell = key === todayKey();
            const photo = photoOnDate(key);
            return (
              <TouchableOpacity
                key={day}
                style={[
                  styles.calCell,
                  isTodayCell ? styles.calCellToday : undefined,
                  !photo && hasAgenda && !isTodayCell ? { backgroundColor: theme.blueSoft } : undefined,
                ]}
                onPress={() => onDatePress(key)}
                accessibilityLabel={`Tanggal ${day} ${MONTHS_ID[month]}`}>
                {photo ? (
                  <Image source={{ uri: photo }} style={styles.calPhoto} resizeMode="cover" />
                ) : null}
                {photo ? (
                  <LinearGradient
                    colors={[
                      'rgba(3,25,91,0.05)',
                      'rgba(3,25,91,0.45)',
                      'rgba(3,25,91,0.85)',
                    ]}
                    style={styles.calPhotoShade}
                  />
                ) : null}
                {photo ? (
                  // Sel berfoto: angka di kiri bawah di atas gradasi gelap
                  // (tebal + bayangan teks, SELALU terbaca), titik penanda
                  // di kanan bawah — tidak ada lagi yang tertutup foto.
                  <View style={styles.calPhotoBar}>
                    <Text style={[styles.calDay, styles.calDayPhoto]}>{day}</Text>
                    <View style={styles.calDotsRow}>
                      {hasTask ? (
                        <View style={[styles.calDot, { backgroundColor: '#fff' }]} />
                      ) : null}
                      {hasAgenda ? (
                        <View style={[styles.calDot, { backgroundColor: '#FFC531' }]} />
                      ) : null}
                    </View>
                  </View>
                ) : (
                  <>
                    <Text
                      style={[
                        styles.calDay,
                        { color: isTodayCell ? '#fff' : theme.text },
                        isTodayCell ? styles.calDayToday : undefined,
                      ]}>
                      {day}
                    </Text>
                    <View style={styles.calDots}>
                      {hasTask ? <View style={[styles.calDot, { backgroundColor: isTodayCell ? '#fff' : BLUE }]} /> : null}
                      {hasAgenda ? <View style={[styles.calDot, { backgroundColor: isTodayCell ? '#FFC531' : '#22C55E' }]} /> : null}
                    </View>
                  </>
                )}
              </TouchableOpacity>
            );
          })}
        </View>
      </View>
    );
  };

  const inputStyle = {
    backgroundColor: theme.inputBg,
    borderColor: theme.border,
    color: theme.text,
  };

  const currentMonth = months[monthIndex] ?? months[6];
  const dayDetailAgendas = dayDetail ? agendasOnDate(dayDetail) : [];

  return (
    <ScrollView style={styles.root} showsVerticalScrollIndicator={false}>
      {account?.sharedScheduleEnabled ? (
        <TouchableOpacity
          style={[styles.sharedButton, { backgroundColor: theme.blueSoft, borderColor: BLUE }]}
          onPress={() =>
            Alert.alert(
              'Jadwal bersama',
              'Belum ada jadwal yang dibagikan kepadamu. Minta pemilik jadwal membagikan tautannya, lalu jadwal bersama akan muncul di sini.',
            )
          }>
          <Users size={20} color={BLUE} />
          <View style={{ flex: 1 }}>
            <Text style={[styles.sharedTitle, { color: theme.text }]}>Jadwal bersama</Text>
            <Text style={[styles.sharedSub, { color: theme.muted }]}>
              Lihat jadwal yang dibagikan kepadamu
            </Text>
          </View>
        </TouchableOpacity>
      ) : null}

      <SectionTitle
        title="Jadwal mingguan"
        subtitle="Pilih hari, lihat agenda, tambah yang baru."
        action={
          <TouchableOpacity
            style={[styles.tableButton, { backgroundColor: theme.card, borderColor: theme.glassBorder }]}
            onPress={() => setWeekTableOpen(true)}
            accessibilityLabel="Lihat tabel mingguan">
            <Table2 size={18} color={BLUE} />
            <Text style={[styles.tableButtonText, { color: BLUE }]}>Tabel</Text>
          </TouchableOpacity>
        }
      />
      <View style={styles.dayRow}>
        {[0, 1, 2, 3, 4, 5, 6].map((d) => (
          <TouchableOpacity
            key={d}
            style={[
              styles.dayButton,
              {
                backgroundColor: selectedDay === d ? BLUE : theme.card,
                borderColor: selectedDay === d ? BLUE : theme.glassBorder,
              },
            ]}
            onPress={() => setSelectedDay(d)}>
            <Text
              style={[
                styles.dayButtonText,
                { color: selectedDay === d ? '#fff' : theme.text },
              ]}>
              {dayNameShort(d)}
            </Text>
          </TouchableOpacity>
        ))}
      </View>

      <Text style={[styles.dayTitle, { color: theme.text }]}>{dayNameLong(selectedDay)}</Text>
      {dayAgenda.length === 0 ? (
        <EmptyState
          icon={<CalendarDays size={40} color={theme.muted} />}
          title="Belum ada agenda"
          subtitle="Tambah agenda untuk hari ini."
        />
      ) : (
        dayAgenda.map((a) => (
          <Card key={a.id} style={[styles.agendaCard, { borderLeftColor: CATEGORY_COLORS[a.category], borderLeftWidth: 4 }]}>
            <View style={styles.agendaRow}>
              {a.photoUri ? (
                <Image source={{ uri: a.photoUri }} style={styles.agendaPhoto} resizeMode="cover" />
              ) : null}
              <View style={{ flex: 1 }}>
                <Text style={[styles.agendaTitle, { color: theme.text }]}>{a.title}</Text>
                <Text style={[styles.agendaMeta, { color: theme.muted }]}>
                  {a.start}–{a.end}
                  {a.location ? ` · ${a.location}` : ''}
                </Text>
                <CategoryChip category={a.category} />
              </View>
              <TouchableOpacity
                onPress={() => setDeleteTarget(a)}
                accessibilityLabel="Hapus agenda">
                <Trash2 size={20} color={theme.danger} />
              </TouchableOpacity>
            </View>
          </Card>
        ))
      )}

      <View style={{ marginTop: 12 }}>
        <PrimaryButton
          label="Tambah agenda"
          icon={<Plus size={18} color="#fff" />}
          onPress={() => openAgendaForDay(selectedDay)}
        />
      </View>

      <SectionTitle title="Kalender" subtitle="Geser kiri-kanan untuk bulan lain. Ketuk tanggal untuk melihat agenda." />

      {/* Segmen tampilan kalender */}
      <View style={[styles.segments, { backgroundColor: theme.card, borderColor: theme.glassBorder }]}>
        {(['year', 'month', 'week', 'day'] as CalView[]).map((v) => (
          <TouchableOpacity
            key={v}
            style={[
              styles.segment,
              calView === v ? { backgroundColor: BLUE } : undefined,
            ]}
            onPress={() => onViewPress(v)}>
            <Text
              style={[
                styles.segmentText,
                { color: calView === v ? '#fff' : theme.text },
              ]}>
              {v === 'year' ? 'Tahun' : v === 'month' ? 'Bulan' : v === 'week' ? 'Minggu' : 'Hari'}
            </Text>
          </TouchableOpacity>
        ))}
      </View>

      {/* Kartu kalender glossy */}
      <Card style={styles.calCard}>
        <View style={styles.calNav}>
          <TouchableOpacity
            style={[styles.navButton, { backgroundColor: theme.chipBg }]}
            onPress={() => {
              if (calView === 'month') scrollToMonth(monthIndex - 1);
              else setWeekAnchor(addDaysKey(weekAnchor, -7));
            }}
            accessibilityLabel="Sebelumnya">
            <ChevronLeft size={20} color={theme.text} />
          </TouchableOpacity>
          <Text style={[styles.calTitle, { color: theme.text }]}>
            {calView === 'month'
              ? `${MONTHS_ID[currentMonth.month]} ${currentMonth.year}`
              : `Minggu ${formatDateShort(weekStripDays[0])} – ${formatDateLong(weekStripDays[6])}`}
          </Text>
          <TouchableOpacity
            style={[styles.navButton, { backgroundColor: theme.chipBg }]}
            onPress={() => {
              if (calView === 'month') scrollToMonth(monthIndex + 1);
              else setWeekAnchor(addDaysKey(weekAnchor, 7));
            }}
            accessibilityLabel="Berikutnya">
            <ChevronRight size={20} color={theme.text} />
          </TouchableOpacity>
        </View>

        {calView === 'month' ? (
          <FlatList
            ref={monthListRef}
            data={months}
            horizontal
            showsHorizontalScrollIndicator={false}
            decelerationRate="fast"
            snapToInterval={MONTH_WIDTH}
            snapToAlignment="center"
            disableIntervalMomentum
            initialScrollIndex={6}
            getItemLayout={(_data, index) => ({
              length: MONTH_WIDTH,
              offset: MONTH_WIDTH * index,
              index,
            })}
            keyExtractor={(m) => `${m.year}-${m.month}`}
            renderItem={renderMonth}
            onMomentumScrollEnd={(e) => {
              const idx = Math.round(e.nativeEvent.contentOffset.x / MONTH_WIDTH);
              setMonthIndex(Math.max(0, Math.min(months.length - 1, idx)));
            }}
            onScrollToIndexFailed={(info) => {
              monthListRef.current?.scrollToOffset({
                offset: info.index * MONTH_WIDTH,
                animated: false,
              });
            }}
            style={styles.monthList}
          />
        ) : (
          <View style={styles.weekStrip}>
            {weekStripDays.map((dateKey) => {
              const d = parseKey(dateKey);
              const photo = photoOnDate(dateKey);
              const isTodayCell = dateKey === todayKey();
              return (
                <TouchableOpacity
                  key={dateKey}
                  style={[
                    styles.weekCell,
                    isTodayCell ? styles.calCellToday : undefined,
                    !photo && hasAgendaOn(dateKey) && !isTodayCell
                      ? { backgroundColor: theme.blueSoft }
                      : undefined,
                  ]}
                  onPress={() => onDatePress(dateKey)}>
                  {photo ? (
                    <Image source={{ uri: photo }} style={styles.calPhoto} resizeMode="cover" />
                  ) : null}
                  {photo ? (
                    <LinearGradient
                      colors={[
                        'rgba(3,25,91,0.05)',
                        'rgba(3,25,91,0.45)',
                        'rgba(3,25,91,0.85)',
                      ]}
                      style={styles.calPhotoShade}
                    />
                  ) : null}
                  <Text
                    style={[
                      styles.weekDayName,
                      { color: photo || isTodayCell ? '#fff' : theme.muted },
                      photo ? styles.calDayPhoto : undefined,
                    ]}>
                    {dayNameShort((d.getDay() + 6) % 7)}
                  </Text>
                  <Text
                    style={[
                      styles.weekDayNum,
                      { color: photo || isTodayCell ? '#fff' : theme.text },
                      photo ? styles.calDayPhoto : undefined,
                    ]}>
                    {d.getDate()}
                  </Text>
                  {hasAgendaOn(dateKey) ? (
                    photo ? (
                      <View
                        style={[
                          styles.calDot,
                          { backgroundColor: '#FFC531', position: 'absolute', right: 6, top: 6 },
                        ]}
                      />
                    ) : (
                      <View style={[styles.calDot, { backgroundColor: isTodayCell ? '#FFC531' : '#22C55E' }]} />
                    )
                  ) : null}
                </TouchableOpacity>
              );
            })}
          </View>
        )}

        <Text style={[styles.calLegend, { color: theme.muted }]}>
          Ketuk tanggal untuk melihat agenda · Titik biru = deadline tugas · Titik hijau = ada agenda · Foto di tanggal = foto agenda
        </Text>
      </Card>
      <View style={{ height: 24 }} />

      {/* Detail tanggal: daftar agenda + tombol tambah */}
      <CenteredModal visible={dayDetail !== null} onClose={() => setDayDetail(null)}>
        <Text style={[styles.modalTitle, { color: theme.text }]}>
          {dayDetail ? formatDateLong(dayDetail) : ''}
        </Text>
        {dayDetailAgendas.length === 0 ? (
          <Text style={[styles.modalSub, { color: theme.muted }]}>
            Belum ada agenda di tanggal ini.
          </Text>
        ) : (
          dayDetailAgendas.map((a) => (
            <View
              key={a.id}
              style={[styles.dayAgendaRow, { borderColor: theme.border }]}>
              {a.photoUri ? (
                <Image source={{ uri: a.photoUri }} style={styles.dayAgendaPhoto} resizeMode="cover" />
              ) : null}
              <View style={{ flex: 1 }}>
                <Text style={[styles.agendaTitle, { color: theme.text }]}>{a.title}</Text>
                <Text style={[styles.agendaMeta, { color: theme.muted }]}>
                  {a.start}–{a.end} · {a.category}
                </Text>
              </View>
              <TouchableOpacity
                onPress={() => {
                  setDayDetail(null);
                  setDeleteTarget(a);
                }}
                accessibilityLabel="Hapus agenda">
                <Trash2 size={18} color={theme.danger} />
              </TouchableOpacity>
            </View>
          ))
        )}
        <View style={{ marginTop: 14 }}>
          <PrimaryButton
            label="Tambah agenda"
            icon={<Plus size={18} color="#fff" />}
            onPress={() => {
              if (dayDetail) {
                const keep = dayDetail;
                setDayDetail(null);
                openAgendaForDate(keep);
              }
            }}
          />
        </View>
      </CenteredModal>

      {/* Konfirmasi hapus agenda */}
      <CenteredModal visible={deleteTarget !== null} onClose={() => setDeleteTarget(null)}>
        <Text style={[styles.modalTitle, { color: theme.text, textAlign: 'center' }]}>
          Hapus agenda ini?
        </Text>
        <Text style={[styles.modalSub, { color: theme.muted, textAlign: 'center' }]}>
          {deleteTarget ? `"${deleteTarget.title}"` : ''}
        </Text>
        <View style={styles.confirmRow}>
          <TouchableOpacity
            style={[styles.confirmButton, { backgroundColor: theme.chipBg }]}
            onPress={() => setDeleteTarget(null)}>
            <Text style={[styles.confirmText, { color: theme.text }]}>Tidak</Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={[styles.confirmButton, { backgroundColor: theme.danger }]}
            onPress={() => {
              if (deleteTarget) deleteAgenda(deleteTarget.id);
              setDeleteTarget(null);
            }}>
            <Text style={[styles.confirmText, { color: '#fff' }]}>Ya, hapus</Text>
          </TouchableOpacity>
        </View>
      </CenteredModal>

      {/* Pop-up tambah agenda: yang diketik hanya judul; jam dipilih dari picker. */}
      <CenteredModal visible={agendaModal !== null} onClose={() => setAgendaModal(null)}>
        <Text style={[styles.modalTitle, { color: theme.text }]}>
          Tambah agenda —{' '}
          {agendaModal?.dateKey
            ? formatDateLong(agendaModal.dateKey)
            : dayNameLong(agendaModal?.day ?? selectedDay)}
        </Text>
        <TextInput
          style={[styles.input, inputStyle]}
          placeholder="Judul agenda, contoh: Rapat Proyek"
          placeholderTextColor={theme.muted}
          value={title}
          onChangeText={setTitle}
        />
        <View style={styles.timeRow}>
          <View style={{ flex: 1 }}>
            <TimeField label="Jam mulai" value={start} onChange={setStart} />
          </View>
          <View style={{ flex: 1 }}>
            <TimeField label="Jam selesai" value={end} onChange={setEnd} />
          </View>
        </View>
        <Text style={[styles.formLabel, { color: theme.muted }]}>Kategori</Text>
        <View style={styles.chipRow}>
          {CATEGORIES.map((c) => (
            <TouchableOpacity
              key={c}
              style={[styles.catButton, { backgroundColor: category === c ? CATEGORY_COLORS[c] : theme.chipBg }]}
              onPress={() => setCategory(c)}>
              <Text style={[styles.catButtonText, { color: category === c ? '#fff' : theme.text }]}>{c}</Text>
            </TouchableOpacity>
          ))}
        </View>
        <Text style={[styles.formLabel, { color: theme.muted }]}>Foto agenda (opsional, 1 foto)</Text>
        {photoUri ? (
          <View style={styles.photoPreview}>
            <Image source={{ uri: photoUri }} style={styles.photoPreviewImg} resizeMode="cover" />
            <TouchableOpacity
              style={[styles.photoRemove, { backgroundColor: theme.danger }]}
              onPress={() => setPhotoUri(null)}
              accessibilityLabel="Hapus foto">
              <X size={16} color="#fff" />
            </TouchableOpacity>
          </View>
        ) : (
          <TouchableOpacity
            style={[styles.photoButton, { backgroundColor: theme.inputBg, borderColor: theme.border }]}
            onPress={pickAgendaPhoto}>
            <ImagePlus size={18} color={BLUE} />
            <Text style={[styles.photoButtonText, { color: theme.text }]}>Tambah foto</Text>
          </TouchableOpacity>
        )}
        <View style={{ marginTop: 12 }}>
          <PrimaryButton label="Simpan agenda" onPress={submitAgenda} />
        </View>
      </CenteredModal>

      {/* Tabel seluruh jadwal satu minggu */}
      <CenteredModal wide visible={weekTableOpen} onClose={() => setWeekTableOpen(false)}>
        <Text style={[styles.modalTitle, { color: theme.text }]}>Tabel mingguan</Text>
        <Text style={[styles.modalSub, { color: theme.muted }]}>
          {formatDateShort(weekDays[0])} – {formatDateLong(weekDays[6])} · Agenda & tugas minggu ini
        </Text>
        <ScrollView horizontal showsHorizontalScrollIndicator={false}>
          <View style={{ width: 640 }}>
            <LinearGradient
              colors={[BLUE, BLUE_LIGHT]}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 0 }}
              style={styles.tableHead}>
              <Text style={[styles.th, { width: 74 }]}>Hari</Text>
              <Text style={[styles.th, { width: 64 }]}>Tanggal</Text>
              <Text style={[styles.th, { width: 92 }]}>Waktu</Text>
              <Text style={[styles.th, { width: 200, flex: 0 }]}>Agenda / Tugas</Text>
              <Text style={[styles.th, { width: 96 }]}>Prioritas</Text>
              <Text style={[styles.th, { width: 84 }]}>Status</Text>
            </LinearGradient>
            {weekRows.map((row, idx) => (
              <View key={row.dateKey}>
                <View
                  style={[
                    styles.tableDayRow,
                    { backgroundColor: idx % 2 === 0 ? theme.inputBg : 'transparent' },
                  ]}>
                  <Text style={[styles.td, styles.tdBold, { width: 74, color: theme.text }]}>
                    {dayNameShort(row.day)}
                  </Text>
                  <Text style={[styles.td, { width: 64, color: theme.text }]}>
                    {formatDateShort(row.dateKey)}
                  </Text>
                  <Text style={[styles.td, { width: 92, color: theme.muted }]}>—</Text>
                  <Text style={[styles.td, { width: 200, color: theme.muted }]}>
                    {row.items.length === 0 ? 'Tidak ada agenda/tugas' : `${row.items.length} item`}
                  </Text>
                  <Text style={[styles.td, { width: 96 }]}> </Text>
                  <Text style={[styles.td, { width: 84 }]}> </Text>
                </View>
                {row.items.map((item) => (
                  <View
                    key={item.id}
                    style={[
                      styles.tableRow,
                      { backgroundColor: idx % 2 === 0 ? theme.inputBg : 'transparent', borderTopColor: theme.border },
                    ]}>
                    <Text style={[styles.td, { width: 74, color: theme.muted }]}>{dayNameShort(row.day)}</Text>
                    <Text style={[styles.td, { width: 64, color: theme.muted }]}>{formatDateShort(row.dateKey)}</Text>
                    <Text style={[styles.td, { width: 92, color: theme.text }]}>{item.time}</Text>
                    <Text style={[styles.td, styles.tdBold, { width: 200, color: item.done ? theme.muted : theme.text }]}>
                      {item.title}
                    </Text>
                    <View style={{ width: 96, justifyContent: 'center' }}>
                      {item.priority ? (
                        <PriorityBadge priority={item.priority as 'tinggi' | 'sedang' | 'rendah'} />
                      ) : (
                        <Text style={[styles.td, { color: theme.muted }]}>—</Text>
                      )}
                    </View>
                    <View style={{ width: 84, justifyContent: 'center' }}>
                      <View
                        style={[
                          styles.statusChip,
                          {
                            backgroundColor:
                              item.status === 'Selesai'
                                ? '#DCFCE7'
                                : item.status === 'Terlewat'
                                  ? '#FEE2E2'
                                  : item.status === 'Terjadwal'
                                    ? theme.blueSoft
                                    : '#FEF3C7',
                          },
                        ]}>
                        <Text
                          style={[
                            styles.statusText,
                            {
                              color:
                                item.status === 'Selesai'
                                  ? '#15803D'
                                  : item.status === 'Terlewat'
                                    ? '#B91C1C'
                                    : item.status === 'Terjadwal'
                                      ? BLUE
                                      : '#B45309',
                            },
                          ]}>
                          {item.status}
                        </Text>
                      </View>
                    </View>
                  </View>
                ))}
              </View>
            ))}
          </View>
        </ScrollView>
      </CenteredModal>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, paddingHorizontal: 16 },
  sharedButton: {
    alignItems: 'center',
    borderRadius: 16,
    borderWidth: 1,
    flexDirection: 'row',
    gap: 10,
    marginTop: 8,
    padding: 14,
  },
  sharedTitle: { fontSize: 15, fontFamily: FONT.bold },
  sharedSub: { fontFamily: FONT.regular, fontSize: 12, marginTop: 2 },
  tableButton: {
    alignItems: 'center',
    borderRadius: 999,
    borderWidth: 1,
    flexDirection: 'row',
    gap: 5,
    paddingHorizontal: 12,
    paddingVertical: 7,
  },
  tableButtonText: { fontSize: 13, fontFamily: FONT.bold },
  dayRow: { flexDirection: 'row', justifyContent: 'space-between' },
  dayButton: {
    alignItems: 'center',
    borderRadius: 12,
    borderWidth: 1,
    paddingVertical: 10,
    width: 44,
  },
  dayButtonText: { fontFamily: FONT.bold },
  dayTitle: { fontSize: 18, fontFamily: FONT.bold, marginTop: 16 },
  agendaCard: { marginTop: 10, padding: 14 },
  agendaRow: { alignItems: 'flex-start', flexDirection: 'row', gap: 10 },
  agendaPhoto: { borderRadius: 12, height: 56, width: 56 },
  agendaTitle: { fontSize: 15, fontFamily: FONT.bold },
  agendaMeta: { fontFamily: FONT.regular, fontSize: 12, marginVertical: 6 },
  monthList: { marginHorizontal: -2 },
  segments: {
    borderRadius: 999,
    borderWidth: 1,
    flexDirection: 'row',
    marginBottom: 12,
    padding: 4,
  },
  segment: {
    alignItems: 'center',
    borderRadius: 999,
    flex: 1,
    paddingVertical: 8,
  },
  segmentText: { fontSize: 13, fontFamily: FONT.bold },
  calCard: {
    borderRadius: 24,
    elevation: 6,
    padding: 16,
    shadowOffset: { height: 4, width: 0 },
    shadowOpacity: 0.14,
    shadowRadius: 14,
  },
  calNav: { alignItems: 'center', flexDirection: 'row', justifyContent: 'space-between', marginBottom: 12 },
  navButton: { alignItems: 'center', borderRadius: 999, height: 36, justifyContent: 'center', width: 36 },
  calTitle: { fontSize: 16, fontFamily: FONT.bold, textAlign: 'center' },
  monthGrid: { flexDirection: 'row', flexWrap: 'wrap' },
  calHead: {
    fontSize: 12,
    fontFamily: FONT.bold,
    paddingVertical: 4,
    textAlign: 'center',
    width: '14.28%',
  },
  calCell: {
    alignItems: 'center',
    borderRadius: 14,
    height: 52,
    justifyContent: 'center',
    overflow: 'hidden',
    width: '14.28%',
  },
  calCellToday: { backgroundColor: BLUE },
  calPhoto: { borderRadius: 14, height: '100%', position: 'absolute', width: '100%' },
  // Overlay gradasi di atas foto sel: terang di atas, gelap di bawah —
  // angka tanggal (putih tebal + bayangan) selalu terbaca di atas foto.
  calPhotoShade: {
    borderRadius: 14,
    height: '100%',
    position: 'absolute',
    width: '100%',
  },
  // Bar bawah pada sel berfoto: angka kiri, titik penanda kanan.
  calPhotoBar: {
    alignItems: 'center',
    bottom: 3,
    flexDirection: 'row',
    justifyContent: 'space-between',
    left: 0,
    paddingHorizontal: 6,
    position: 'absolute',
    right: 0,
  },
  calDotsRow: { flexDirection: 'row', gap: 3 },
  calDay: { fontFamily: FONT.regular, fontSize: 14 },
  calDayToday: { fontFamily: FONT.bold },
  // Angka tanggal di atas foto: putih tebal + bayangan gelap.
  calDayPhoto: {
    color: '#fff',
    fontFamily: FONT.bold,
    fontSize: 15,
    textShadowColor: 'rgba(3,25,91,0.85)',
    textShadowOffset: { height: 1, width: 0 },
    textShadowRadius: 3,
  },
  calDots: { flexDirection: 'row', gap: 3, height: 8, marginTop: 1 },
  calDot: { borderRadius: 3, height: 6, width: 6 },
  calLegend: { fontFamily: FONT.regular, fontSize: 11, lineHeight: 16, marginTop: 12 },
  weekStrip: { flexDirection: 'row', gap: 6 },
  weekCell: {
    alignItems: 'center',
    borderRadius: 14,
    flex: 1,
    height: 76,
    justifyContent: 'center',
    overflow: 'hidden',
    paddingVertical: 8,
  },
  weekDayName: { fontFamily: FONT.bold, fontSize: 11 },
  weekDayNum: { fontFamily: FONT.bold, fontSize: 16, marginTop: 2 },
  modalTitle: { fontSize: 17, fontFamily: FONT.bold, marginBottom: 12 },
  modalSub: { fontFamily: FONT.regular, fontSize: 13, marginBottom: 12 },
  dayAgendaRow: {
    alignItems: 'center',
    borderBottomWidth: 1,
    flexDirection: 'row',
    gap: 10,
    paddingVertical: 10,
  },
  dayAgendaPhoto: { borderRadius: 10, height: 48, width: 48 },
  confirmRow: { flexDirection: 'row', gap: 10, marginTop: 8 },
  confirmButton: {
    alignItems: 'center',
    borderRadius: 12,
    flex: 1,
    paddingVertical: 13,
  },
  confirmText: { fontFamily: FONT.bold, fontSize: 15 },
  input: {
    borderRadius: 10,
    borderWidth: 1,
    marginBottom: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
  },
  timeRow: { flexDirection: 'row', gap: 10 },
  formLabel: { fontFamily: FONT.bold, fontSize: 12, marginBottom: 6 },
  chipRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 12 },
  catButton: {
    borderRadius: 999,
    paddingHorizontal: 12,
    paddingVertical: 7,
  },
  catButtonText: { fontSize: 12, fontFamily: FONT.bold },
  photoButton: {
    alignItems: 'center',
    borderRadius: 12,
    borderStyle: 'dashed',
    borderWidth: 1,
    flexDirection: 'row',
    gap: 8,
    justifyContent: 'center',
    paddingVertical: 14,
  },
  photoButtonText: { fontFamily: FONT.bold, fontSize: 13 },
  photoPreview: { alignItems: 'center', marginBottom: 4 },
  photoPreviewImg: { borderRadius: 14, height: 140, width: '100%' },
  photoRemove: {
    alignItems: 'center',
    borderRadius: 999,
    height: 28,
    justifyContent: 'center',
    position: 'absolute',
    right: 8,
    top: 8,
    width: 28,
  },
  tableHead: {
    borderTopLeftRadius: 12,
    borderTopRightRadius: 12,
    flexDirection: 'row',
    paddingHorizontal: 10,
    paddingVertical: 10,
  },
  th: { color: '#fff', fontSize: 12, fontFamily: FONT.bold },
  tableDayRow: { flexDirection: 'row', paddingHorizontal: 10, paddingVertical: 8 },
  tableRow: { borderTopWidth: 1, flexDirection: 'row', paddingHorizontal: 10, paddingVertical: 10 },
  td: { fontFamily: FONT.regular, fontSize: 12, paddingRight: 6 },
  tdBold: { fontFamily: FONT.bold },
  statusChip: { alignSelf: 'flex-start', borderRadius: 999, paddingHorizontal: 8, paddingVertical: 3 },
  statusText: { fontSize: 11, fontFamily: FONT.bold },
});
