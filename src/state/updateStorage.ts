import AsyncStorage from '@react-native-async-storage/async-storage';

const DISMISSED_UPDATE_KEY = '@calcvol3d/dismissed-update-version';

export async function loadDismissedUpdateVersion(): Promise<string | null> {
  try {
    return await AsyncStorage.getItem(DISMISSED_UPDATE_KEY);
  } catch {
    return null;
  }
}

export async function saveDismissedUpdateVersion(version: string): Promise<void> {
  try {
    await AsyncStorage.setItem(DISMISSED_UPDATE_KEY, version);
  } catch {
    // Ignore storage failures safely
  }
}
