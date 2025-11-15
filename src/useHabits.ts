// src/useHabits.ts
import { useEffect, useMemo, useState } from 'react';
import { getDb } from './db';

// URL MockAPI của bạn
const API_URL = 'https://6917f24021a96359486e507e.mockapi.io/habits';

// Kiểu Habit dùng chung cho cả app
export type Habit = {
  id: number;
  title: string;
  description: string | null;
  active: number;
  done_today: number;
  created_at: number | null;
};

export function useHabits() {
  const [habits, setHabits] = useState<Habit[]>([]);
  const [searchText, setSearchText] = useState('');
  const [showOnlyActive, setShowOnlyActive] = useState(false);

  const [importLoading, setImportLoading] = useState(false);
  const [importError, setImportError] = useState<string | null>(null);

  // ---- Load + init DB ----
  const loadHabits = async () => {
    const db = await getDb();
    const allHabits = await db.getAllAsync<Habit>(
      'SELECT id, title, description, active, done_today, created_at FROM habits ORDER BY created_at DESC'
    );
    setHabits(allHabits);
  };

  useEffect(() => {
    (async () => {
      const db = await getDb();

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

  // ---- CRUD helpers ----
  // Thêm mới hoặc sửa (nếu có id)
  const saveHabit = async (payload: {
    id?: number;
    title: string;
    description: string;
  }) => {
    const db = await getDb();

    if (payload.id) {
      await db.runAsync(
        'UPDATE habits SET title = ?, description = ? WHERE id = ?',
        payload.title,
        payload.description,
        payload.id
      );
    } else {
      await db.runAsync(
        'INSERT INTO habits (title, description, created_at) VALUES (?, ?, ?)',
        payload.title,
        payload.description,
        Date.now()
      );
    }

    await loadHabits();
  };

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

  const deleteHabit = async (habitId: number) => {
    const db = await getDb();
    await db.runAsync('DELETE FROM habits WHERE id = ?', habitId);
    await loadHabits();
  };

  // ---- Import từ API ----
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

      // hiện tại
      const existingTitles = new Set(
        habits.map(h => h.title.trim().toLowerCase())
      );

      for (const item of apiHabits) {
        const rawTitle = (item.title ?? item.name ?? '').trim();
        if (!rawTitle) continue;

        const normalized = rawTitle.toLowerCase();
        if (existingTitles.has(normalized)) continue;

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

  // ---- Filter theo search + active ----
  const filteredHabits = useMemo(() => {
    const keyword = searchText.trim().toLowerCase();

    return habits.filter(habit => {
      if (showOnlyActive && habit.active === 0) return false;
      if (!keyword) return true;
      return habit.title.toLowerCase().includes(keyword);
    });
  }, [habits, searchText, showOnlyActive]);

  const toggleFilterActive = () => {
    setShowOnlyActive(prev => !prev);
  };

  return {
    habits,
    filteredHabits,
    searchText,
    setSearchText,
    showOnlyActive,
    toggleFilterActive,
    importLoading,
    importError,
    saveHabit,
    toggleDoneToday,
    deleteHabit,
    importFromApi,
  };
}
