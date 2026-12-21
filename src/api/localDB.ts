import AsyncStorage from '@react-native-async-storage/async-storage';

function generateId() {
  return Date.now().toString(36) + Math.random().toString(36).slice(2, 10);
}

function createEntityStore(entityName: string) {
  const STORAGE_KEY = `lifeos_${entityName}`;

  async function getAll() {
    try {
      const raw = await AsyncStorage.getItem(STORAGE_KEY);
      return raw ? JSON.parse(raw) : [];
    } catch {
      return [];
    }
  }

  async function saveAll(items: any[]) {
    try {
      await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(items));
    } catch (e) {
      console.error('Failed to save to AsyncStorage', e);
    }
  }

  return {
    async list(sortField = "-created_date", limit = 500) {
      let items = await getAll();

      if (sortField) {
        const desc = sortField.startsWith("-");
        const field = desc ? sortField.slice(1) : sortField;
        items.sort((a: any, b: any) => {
          const va = a[field] || "";
          const vb = b[field] || "";
          if (va < vb) return desc ? 1 : -1;
          if (va > vb) return desc ? -1 : 1;
          return 0;
        });
      }

      return items.slice(0, limit);
    },

    async create(data: any) {
      const items = await getAll();
      const now = new Date().toISOString();
      const record = {
        id: generateId(),
        ...data,
        created_date: now,
        updated_date: now,
      };
      items.push(record);
      await saveAll(items);
      return record;
    },

    async update(id: string, data: any) {
      const items = await getAll();
      const idx = items.findIndex((item: any) => item.id === id);
      if (idx === -1) throw new Error(`${entityName} with id ${id} not found`);
      items[idx] = {
        ...items[idx],
        ...data,
        updated_date: new Date().toISOString(),
      };
      await saveAll(items);
      return items[idx];
    },

    async delete(id: string) {
      const items = await getAll();
      const filtered = items.filter((item: any) => item.id !== id);
      await saveAll(filtered);
      return { success: true };
    },

    async get(id: string) {
      const items = await getAll();
      const item = items.find((i: any) => i.id === id);
      if (!item) throw new Error(`${entityName} with id ${id} not found`);
      return item;
    },
  };
}

export const entities = {
  Task: createEntityStore("Task"),
  Habit: createEntityStore("Habit"),
  HabitCheckIn: createEntityStore("HabitCheckIn"),
  FocusSession: createEntityStore("FocusSession"),
  JournalEntry: createEntityStore("JournalEntry"),
  HealthLog: createEntityStore("HealthLog"),
  Reminder: createEntityStore("Reminder"),
  FitnessGoal: createEntityStore("FitnessGoal"),
  Event: createEntityStore("Event"),
  ScreenTimeLog: createEntityStore("ScreenTimeLog"),
  ScreenTimeGoal: createEntityStore("ScreenTimeGoal"),
};
