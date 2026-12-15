import AsyncStorage from '@react-native-async-storage/async-storage';

const STORAGE_KEY = 'calcvol3d_completed_exercises_v1';

export async function loadCompletedExercises(): Promise<string[]> {
  try {
    const raw = await AsyncStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.filter((x) => typeof x === 'string') : [];
  } catch {
    return [];
  }
}

export async function saveCompletedExercises(ids: string[]): Promise<void> {
  try {
    await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(ids));
  } catch {
    // Ignore storage write errors in restricted environments
  }
}
