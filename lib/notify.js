import { Alert, Platform } from 'react-native';

// Alert.alert на вебе не показывает окно, поэтому в браузере используем window.alert
export function notify(title, message) {
  if (Platform.OS === 'web') window.alert(message ? `${title}\n${message}` : title);
  else Alert.alert(title, message);
}
