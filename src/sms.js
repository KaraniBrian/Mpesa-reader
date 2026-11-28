import { PermissionsAndroid } from 'react-native';
import SmsAndroid from 'react-native-get-sms-android';
const P = PermissionsAndroid.PERMISSIONS.READ_SMS;
export const hasPermission = () => PermissionsAndroid.check(P);
export const askPermission = async () => (await PermissionsAndroid.request(P)) === PermissionsAndroid.RESULTS.GRANTED;
// minDate lets later syncs read only recent messages, so they stay fast.
export const readInbox = (minDate = 0) =>
  new Promise((res, rej) => {
    const f = { box: 'inbox', address: 'MPESA', maxCount: 20000 };
    if (minDate > 0) f.minDate = minDate;
    SmsAndroid.list(JSON.stringify(f), (e) => rej(e), (_n, list) => res(JSON.parse(list)));
  });
