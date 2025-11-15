// App.tsx
import React, { useEffect, useState } from 'react';
import {
  SafeAreaView,
  View,
  Text,
  FlatList,
  StyleSheet,
} from 'react-native';
import { getDb } from './src/db';

// Định nghĩa kiểu Habit (đúng theo bảng trong DB)
type Habit = {
  id: number;
  title: string;
  description: string | null;
  active: number;
  done_today: number;
  created_at: number | null;
};

export default function App() {
  const [habits, setHabits] = useState<Habit[]>([]);

  useEffect(() => {
    (async () => {
      const db = await getDb();

      // 1. Tạo bảng nếu chưa có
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

      // 2. Kiểm tra xem có dữ liệu chưa
      const row = await db.getFirstAsync<{ count: number }>(
        'SELECT COUNT(*) AS count FROM habits'
      );

      // 3. Nếu chưa có thì seed 2 habit mẫu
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

      // 4. Lấy toàn bộ habits để hiển thị
      const allHabits = await db.getAllAsync<Habit>(
        'SELECT id, title, description, active, done_today, created_at FROM habits ORDER BY created_at DESC'
      );
      setHabits(allHabits);
    })();
  }, []);

  // Hàm render từng item trong list
  const renderItem = ({ item }: { item: Habit }) => (
    <View style={styles.item}>
      <Text style={styles.title}>{item.title}</Text>
      {item.description ? (
        <Text style={styles.description}>{item.description}</Text>
      ) : null}
    </View>
  );

  return (
    <SafeAreaView style={styles.container}>
      <Text style={styles.header}>Habit Tracker</Text>

      {habits.length === 0 ? (
        <View style={styles.emptyContainer}>
          <Text style={styles.emptyText}>
            Chưa có thói quen nào, hãy thêm một thói quen mới!
          </Text>
        </View>
      ) : (
        <FlatList
          data={habits}
          keyExtractor={item => item.id.toString()}
          renderItem={renderItem}
          contentContainerStyle={{ paddingBottom: 16 }}
        />
      )}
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
  item: {
    padding: 12,
    borderRadius: 8,
    backgroundColor: '#f4f4f5',
    marginBottom: 8,
  },
  title: {
    fontSize: 16,
    fontWeight: '600',
  },
  description: {
    marginTop: 4,
    fontSize: 14,
    color: '#4b5563',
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
});
