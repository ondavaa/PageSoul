import { Platform } from 'react-native';
export const cancel = () => reminders(null);
export async function reminders(hour) {
  if (Platform.OS === 'web') return;
  const api = await import('expo-notifications');
  if (hour !== null && !(await api.requestPermissionsAsync()).granted)
    throw { userMessage: 'Разрешите уведомления в настройках устройства.' };
  await api.cancelAllScheduledNotificationsAsync();
  if (hour !== null)
    await api.scheduleNotificationAsync({
      content: { title: 'PageSoul', body: 'Время прочитать несколько страниц и записать мысль.' },
      trigger: { type: api.SchedulableTriggerInputTypes.DAILY, hour, minute: 0 },
    });
}
