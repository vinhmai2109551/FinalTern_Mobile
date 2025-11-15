// src/db.ts
import * as SQLite from 'expo-sqlite';

let db: SQLite.SQLiteDatabase | null = null;

// Hàm này mở DB 1 lần và tái dùng
export async function getDb() {
  if (!db) {
    db = await SQLite.openDatabaseAsync('habits.db');
  }
  return db;
}
