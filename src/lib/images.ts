import * as ImagePicker from 'expo-image-picker';
import * as FileSystem from 'expo-file-system/legacy';
const directory = `${FileSystem.documentDirectory}qr-images/`;
export async function pickAndPersistImage() {
  const result = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], allowsEditing: true, aspect: [1, 1], quality: 0.82 });
  if (result.canceled || !result.assets[0]) return null;
  await FileSystem.makeDirectoryAsync(directory, { intermediates: true });
  const extension = result.assets[0].uri.split('.').pop()?.split('?')[0] || 'jpg';
  const target = `${directory}${Date.now()}-${Math.random().toString(36).slice(2)}.${extension}`;
  await FileSystem.copyAsync({ from: result.assets[0].uri, to: target });
  return target;
}
export async function deleteManagedImage(uri?: string | null) {
  if (!uri?.startsWith(directory)) return;
  await FileSystem.deleteAsync(uri, { idempotent: true }).catch(() => undefined);
}
