// App.tsx
import React, { useEffect, useMemo, useState } from 'react';
import {
  SafeAreaView,
  View,
  Text,
  FlatList,
  StyleSheet,
  Modal,
  TextInput,
  Button,
  Alert,
  Pressable,
} from 'react-native';
import { getDb } from './src/db';

// Câu 9: URL API dùng MockAPI.io (của bạn)
const API_URL = 'https://6917f24021a96359486e507e.mockapi.io/habits';

// Kiểu Habit giống cấu trúc bảng trong DB
type Habit = {
  id: number;
  title: string;
  description: string | null;
  active: number;
  done_today: number;      // 0 hoặc 1
  created_at: number | null;
};

export default function App() {
  const [habits, setHabits] = useState<Habit[]>([]);
  const [modalVisible, setModalVisible] = useState(false);
  const [titleInput, setTitleInput] = useState('');
  const [descInput, setDescInput] = useState('');
  const [editingHabit, setEditingHabit] = useState<Habit | null>(null);

  // Câu 8: search + filter
  const [searchText, setSearchText] = useState('');
  const [showOnlyActive, setShowOnlyActive] = useState(false);

  // Câu 9: trạng thái import API
  const [importLoading, setImportLoading] = useState(false);
  const [importError, setImportError] = useState<string | null>(null);

  // Hàm load danh sách habits từ DB
  const loadHabits = async () => {
    const db = await getDb();
    const allHabits = await db.getAllAsync<Habit>(
      'SELECT id, title, description, active, done_today, created_at FROM habits ORDER BY created_at DESC'
    );
    setHabits(allHabits);
  };

  // Khởi tạo DB + seed + load list (Câu 1–3)
  useEffect(() => {
    (async () => {
      const db = await getDb();

      // Tạo bảng nếu chưa có
      await db.execAsync(`
        CREATE TABLE IF NOT EXISTS habits (
          id INTEGER PRIMARY KEY AUTOINCREMENT,
          title TEXT NOT NULL,
          description TEXT,
          active INTEGER DEFAULT 1,
          done_today INTEGER DEFAULT 0,
          created_at INTEGER
        );
      `);

      // Seed nếu bảng trống
      const row = await db.getFirstAsync<{ count: number }>(
        'SELECT COUNT(*) AS count FROM habits'
      );

      if (!row || row.count === 0) {
        await db.runAsync(
          'INSERT INTO habits (title, description, created_at) VALUES (?, ?, ?)',
          'Uống 2 lít nước',
          'Uống đủ nước trong ngày',
          Date.now()
        );

        await db.runAsync(
          'INSERT INTO habits (title, description, created_at) VALUES (?, ?, ?)',
          'Đi bộ 15 phút',
          'Đi bộ nhẹ buổi tối',
          Date.now()
        );
      }

      await loadHabits();
    })();
  }, []);

  // Mở modal ở mode "thêm mới"
  const openAddModal = () => {
    setEditingHabit(null);
    setTitleInput('');
    setDescInput('');
    setModalVisible(true);
  };

  // Câu 4 + 6: Lưu habit (thêm mới hoặc sửa)
  const handleSaveHabit = async () => {
    const title = titleInput.trim();
    const desc = descInput.trim();

    if (!title) {
      Alert.alert('Lỗi', 'Tiêu đề thói quen không được để trống');
      return;
    }

    const db = await getDb();

    if (editingHabit) {
      // Sửa
      await db.runAsync(
        'UPDATE habits SET title = ?, description = ? WHERE id = ?',
        title,
        desc,
        editingHabit.id
      );
    } else {
      // Thêm mới
      await db.runAsync(
        'INSERT INTO habits (title, description, created_at) VALUES (?, ?, ?)',
        title,
        desc,
        Date.now()
      );
    }

    setTitleInput('');
    setDescInput('');
    setEditingHabit(null);
    setModalVisible(false);
    await loadHabits();
  };

  // Câu 5: Toggle done_today khi bấm vào habit
  const toggleDoneToday = async (habit: Habit) => {
    const db = await getDb();
    const newValue = habit.done_today === 1 ? 0 : 1;

    await db.runAsync(
      'UPDATE habits SET done_today = ? WHERE id = ?',
      newValue,
      habit.id
    );

    await loadHabits();
  };

  // Câu 6: mở modal sửa khi nhấn giữ
  const openEditModal = (habit: Habit) => {
    setEditingHabit(habit);
    setTitleInput(habit.title);
    setDescInput(habit.description ?? '');
    setModalVisible(true);
  };

  // Câu 7: Xoá habit (có confirm)
  const deleteHabit = (habit: Habit) => {
    Alert.alert(
      'Xoá thói quen',
      `Bạn có chắc muốn xoá "${habit.title}"?`,
      [
        { text: 'Huỷ', style: 'cancel' },
        {
          text: 'Xoá',
          style: 'destructive',
          onPress: () => {
            (async () => {
              const db = await getDb();
              await db.runAsync(
                'DELETE FROM habits WHERE id = ?',
                habit.id
              );
              await loadHabits();
            })();
          },
        },
      ]
    );
  };

  // Câu 8: danh sách đã filter theo search + active
  const filteredHabits = useMemo(() => {
    const keyword = searchText.trim().toLowerCase();

    return habits.filter(habit => {
      if (showOnlyActive && habit.active === 0) return false;
      if (!keyword) return true;
      return habit.title.toLowerCase().includes(keyword);
    });
  }, [habits, searchText, showOnlyActive]);

  // Câu 9: Import từ MockAPI, tránh trùng title
  const importFromApi = async () => {
    try {
      setImportLoading(true);
      setImportError(null);

      const res = await fetch(API_URL);
      if (!res.ok) {
        throw new Error(`Import thất bại: ${res.status}`);
      }

      const data = await res.json();

      const apiHabits: {
        title?: string;
        name?: string;
        description?: string;
        active?: number;
      }[] = data;

      const db = await getDb();

      // lấy các title đã có
      const existingTitles = new Set(
        habits.map(h => h.title.trim().toLowerCase())
      );

      for (const item of apiHabits) {
        const rawTitle = (item.title ?? item.name ?? '').trim();
        if (!rawTitle) continue;

        const normalized = rawTitle.toLowerCase();
        if (existingTitles.has(normalized)) continue; // trùng thì bỏ

        const desc = (item.description ?? '').trim();
        const active = item.active ?? 1;

        await db.runAsync(
          'INSERT INTO habits (title, description, active, created_at) VALUES (?, ?, ?, ?)',
          rawTitle,
          desc,
          active,
          Date.now()
        );

        existingTitles.add(normalized);
      }

      await loadHabits();
      setImportLoading(false);
    } catch (err: any) {
      console.log('Import error', err);
      setImportError(err?.message ?? 'Có lỗi xảy ra khi import');
      setImportLoading(false);
    }
  };

  // Render từng item trong list
  const renderItem = ({ item }: { item: Habit }) => {
    const done = item.done_today === 1;

    return (
      <Pressable
        onPress={() => toggleDoneToday(item)}
        onLongPress={() => openEditModal(item)}
        style={[
          styles.item,
          done && styles.itemDone,
        ]}
      >
        <Text style={[styles.title, done && styles.titleDone]}>
          {done ? '✅ ' : ''}{item.title}
        </Text>

        {item.description ? (
          <Text style={styles.description}>{item.description}</Text>
        ) : null}

        <View style={styles.itemFooter}>
          <Text style={styles.statusText}>
            Hôm nay: {done ? 'Đã hoàn thành' : 'Chưa hoàn thành'}
          </Text>

          <Pressable onPress={() => deleteHabit(item)} hitSlop={8}>
            <Text style={styles.deleteText}>Xoá</Text>
          </Pressable>
        </View>

        <Text style={styles.hintText}>
          (Nhấn để đánh dấu, nhấn giữ để sửa)
        </Text>
      </Pressable>
    );
  };

  return (
    <SafeAreaView style={styles.container}>
      <Text style={styles.header}>Habit Tracker</Text>

      {/* Search + filter */}
      <View style={styles.searchWrapper}>
        <TextInput
          placeholder="Tìm kiếm theo tiêu đề..."
          value={searchText}
          onChangeText={setSearchText}
          style={styles.searchInput}
        />
        <Pressable
          onPress={() => setShowOnlyActive(prev => !prev)}
          style={styles.filterButton}
        >
          <Text style={styles.filterText}>
            {showOnlyActive ? 'Hiện tất cả' : 'Chỉ hiện active'}
          </Text>
        </Pressable>
      </View>

      {/* Nút Import từ API */}
      <View style={styles.importWrapper}>
        <Button
          title={importLoading ? 'Đang import...' : 'Import từ API'}
          onPress={importFromApi}
          disabled={importLoading}
        />
        {importError && (
          <Text style={styles.importError}>{importError}</Text>
        )}
      </View>

      {/* Nút thêm thói quen */}
      <View style={styles.addButtonWrapper}>
        <Button title="＋ Thêm thói quen" onPress={openAddModal} />
      </View>

      {/* Danh sách thói quen */}
      {habits.length === 0 ? (
        <View style={styles.emptyContainer}>
          <Text style={styles.emptyText}>
            Chưa có thói quen nào, hãy thêm một thói quen mới!
          </Text>
        </View>
      ) : filteredHabits.length === 0 ? (
        <View style={styles.emptyContainer}>
          <Text style={styles.emptyText}>
            Không có thói quen nào khớp với từ khoá tìm kiếm.
          </Text>
        </View>
      ) : (
        <FlatList
          data={filteredHabits}
          keyExtractor={item => item.id.toString()}
          renderItem={renderItem}
          contentContainerStyle={{ paddingBottom: 16 }}
        />
      )}

      {/* Modal thêm / sửa habit */}
      <Modal
        visible={modalVisible}
        transparent
        animationType="slide"
        onRequestClose={() => {
          setModalVisible(false);
          setEditingHabit(null);
        }}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <Text style={styles.modalTitle}>
              {editingHabit ? 'Sửa thói quen' : 'Thêm thói quen'}
            </Text>

            <TextInput
              placeholder="Tiêu đề (bắt buộc)"
              value={titleInput}
              onChangeText={setTitleInput}
              style={styles.input}
            />
            <TextInput
              placeholder="Mô tả (tuỳ chọn)"
              value={descInput}
              onChangeText={setDescInput}
              style={[styles.input, { height: 80 }]}
              multiline
            />

            <Button
              title={editingHabit ? 'Lưu chỉnh sửa' : 'Lưu'}
              onPress={handleSaveHabit}
            />

            <View style={{ height: 8 }} />

            <Button
              title="Huỷ"
              color="gray"
              onPress={() => {
                setModalVisible(false);
                setEditingHabit(null);
                setTitleInput('');
                setDescInput('');
              }}
            />
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    paddingHorizontal: 16,
    paddingTop: 12,
  },
  header: {
    fontSize: 22,
    fontWeight: '700',
    textAlign: 'center',
    marginBottom: 12,
  },
  searchWrapper: {
    marginBottom: 8,
  },
  searchInput: {
    borderWidth: 1,
    borderColor: '#e5e7eb',
    borderRadius: 8,
    padding: 8,
    marginBottom: 4,
  },
  filterButton: {
    alignSelf: 'flex-start',
    paddingVertical: 4,
  },
  filterText: {
    fontSize: 13,
    color: '#2563eb',
  },
  importWrapper: {
    marginBottom: 8,
  },
  importError: {
    marginTop: 4,
    fontSize: 13,
    color: 'red',
  },
  addButtonWrapper: {
    marginBottom: 12,
  },
  item: {
    padding: 12,
    borderRadius: 8,
    backgroundColor: '#f4f4f5',
    marginBottom: 8,
  },
  itemDone: {
    backgroundColor: '#dcfce7',
    borderWidth: 1,
    borderColor: '#22c55e',
  },
  title: {
    fontSize: 16,
    fontWeight: '600',
  },
  titleDone: {
    textDecorationLine: 'line-through',
    color: '#16a34a',
  },
  description: {
    marginTop: 4,
    fontSize: 14,
    color: '#4b5563',
  },
  itemFooter: {
    marginTop: 6,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  statusText: {
    fontSize: 13,
    color: '#6b7280',
  },
  deleteText: {
    fontSize: 13,
    color: 'red',
    fontWeight: '600',
  },
  hintText: {
    marginTop: 4,
    fontSize: 11,
    color: '#9ca3af',
    fontStyle: 'italic',
  },
  emptyContainer: {
    flex: 1,
    alignItems: 'center',
    marginTop: 40,
  },
  emptyText: {
    fontSize: 16,
    color: '#6b7280',
    textAlign: 'center',
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.3)',
    justifyContent: 'center',
    padding: 16,
  },
  modalContent: {
    backgroundColor: 'white',
    borderRadius: 12,
    padding: 16,
  },
  modalTitle: {
    fontSize: 18,
    fontWeight: '600',
    marginBottom: 12,
    textAlign: 'center',
  },
  input: {
    borderWidth: 1,
    borderColor: '#e5e7eb',
    borderRadius: 8,
    padding: 8,
    marginBottom: 8,
  },
});
