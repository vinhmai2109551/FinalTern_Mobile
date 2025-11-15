// App.tsx
import React, { useState } from 'react';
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
import { Habit, useHabits } from './src/useHabits';

export default function App() {
  // UI cho modal + form
  const [modalVisible, setModalVisible] = useState(false);
  const [titleInput, setTitleInput] = useState('');
  const [descInput, setDescInput] = useState('');
  const [editingHabit, setEditingHabit] = useState<Habit | null>(null);

  // Toàn bộ logic habits lấy từ hook
  const {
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
  } = useHabits();

  // mở modal ở mode thêm mới
  const openAddModal = () => {
    setEditingHabit(null);
    setTitleInput('');
    setDescInput('');
    setModalVisible(true);
  };

  // mở modal ở mode sửa
  const openEditModal = (habit: Habit) => {
    setEditingHabit(habit);
    setTitleInput(habit.title);
    setDescInput(habit.description ?? '');
    setModalVisible(true);
  };

  // lưu (thêm hoặc sửa) – gọi xuống hook
  const handleSaveHabit = async () => {
    const title = titleInput.trim();
    const desc = descInput.trim();

    if (!title) {
      Alert.alert('Lỗi', 'Tiêu đề thói quen không được để trống');
      return;
    }

    await saveHabit({
      id: editingHabit?.id,
      title,
      description: desc,
    });

    setTitleInput('');
    setDescInput('');
    setEditingHabit(null);
    setModalVisible(false);
  };

  // Xoá có confirm → xong rồi gọi hook deleteHabit
  const handleDeleteHabitPress = (habit: Habit) => {
    Alert.alert(
      'Xoá thói quen',
      `Bạn có chắc muốn xoá "${habit.title}"?`,
      [
        { text: 'Huỷ', style: 'cancel' },
        {
          text: 'Xoá',
          style: 'destructive',
          onPress: () => {
            deleteHabit(habit.id);
          },
        },
      ]
    );
  };

  // UI từng item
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

          <Pressable onPress={() => handleDeleteHabitPress(item)} hitSlop={8}>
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
          onPress={toggleFilterActive}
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
      {filteredHabits.length === 0 ? (
        <View style={styles.emptyContainer}>
          <Text style={styles.emptyText}>
            Không có thói quen nào, hãy thêm hoặc import mới!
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
