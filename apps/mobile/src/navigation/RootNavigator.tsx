import { useState } from 'react';
import { Button, Text, View } from 'react-native';

import { useAuth } from '../context/AuthContext';
import { LoginScreen } from '../screens/auth/LoginScreen';
import { RegisterScreen } from '../screens/auth/RegisterScreen';
import { CookStackScreen } from '../screens/cook/CookStackScreen';
import { CustomerStackScreen } from '../screens/customer/CustomerStackScreen';
import { SettingsScreen } from '../screens/settings/SettingsScreen';

export function RootNavigator() {
  const { user, activeRole } = useAuth();
  const [authMode, setAuthMode] = useState<'login' | 'register'>('login');
  const [tab, setTab] = useState<'home' | 'settings'>('home');

  if (!user) {
    return authMode === 'login' ? (
      <LoginScreen onGoRegister={() => setAuthMode('register')} />
    ) : (
      <RegisterScreen onGoLogin={() => setAuthMode('login')} />
    );
  }

  return (
    <View style={{ flex: 1 }}>
      <View style={{ padding: 8, flexDirection: 'row', justifyContent: 'space-between' }}>
        <Text>Logged in as {user.email}</Text>
        <View style={{ flexDirection: 'row', gap: 8 }}>
          <Button title="Home" onPress={() => setTab('home')} />
          <Button title="Settings" onPress={() => setTab('settings')} />
        </View>
      </View>

      {tab === 'settings' ? <SettingsScreen /> : null}
      {tab === 'home' && activeRole === 'customer' ? <CustomerStackScreen /> : null}
      {tab === 'home' && activeRole === 'cook' ? <CookStackScreen /> : null}
      {tab === 'home' && activeRole === 'admin' ? (
        <View style={{ padding: 16 }}>
          <Text>Admin uses dedicated admin app for navigation separation.</Text>
        </View>
      ) : null}
    </View>
  );
}
