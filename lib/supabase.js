import 'react-native-url-polyfill/auto';
import { Platform } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { createClient } from '@supabase/supabase-js';
const endpoint = process.env.EXPO_PUBLIC_SUPABASE_URL;
const key = process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY;
export const supabase =
  endpoint && key
    ? createClient(endpoint, key, {
        auth: {
          storage: AsyncStorage,
          ...(process.env.EXPO_PUBLIC_SITE_PATH
            ? { storageKey: 'pagesoul-auth-' + endpoint.split('/')[2] }
            : {}),
          persistSession: true,
          autoRefreshToken: true,
          detectSessionInUrl: Platform.OS === 'web',
        },
      })
    : null;
