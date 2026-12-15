
import 'react-native-url-polyfill/auto';

import { Platform } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { createClient } from '@supabase/supabase-js';

const supabaseUrl = 'https://dotvaxslkpntsmsnamra.supabase.co';
const supabaseKey = 'sb_publishable_1dGMkW8-Mt_E0UJvOiCe3A_-9CTaAAm';

export const supabase = createClient(
  supabaseUrl,
  supabaseKey,
  {
    auth: {
      ...(Platform.OS !== 'web'
        ? { storage: AsyncStorage }
        : {}),
      autoRefreshToken: true,
      persistSession: true,
      detectSessionInUrl: false,
    },
  }
);
