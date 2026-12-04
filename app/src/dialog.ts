import { Alert, Platform } from 'react-native';

// Alert.alert does nothing on the web build, so use the browser's dialogs there.
export function confirm(title: string, message: string, okText: string, onOk: () => void) {
  if (Platform.OS === 'web') {
    if (window.confirm(message ? `${title}\n\n${message}` : title)) onOk();
    return;
  }
  Alert.alert(title, message, [{ text: '取消', style: 'cancel' }, { text: okText, style: 'destructive', onPress: onOk }]);
}

export function notify(title: string, message = '') {
  if (Platform.OS === 'web') window.alert(message ? `${title}\n\n${message}` : title);
  else Alert.alert(title, message);
}
