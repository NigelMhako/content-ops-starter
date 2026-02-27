import { Button, Text, View } from 'react-native';

import { useAuth } from '../../context/AuthContext';

export function SettingsScreen() {
  const { user, activeRole, switchRole, logout } = useAuth();

  return (
    <View style={{ gap: 8, padding: 16 }}>
      <Text style={{ fontSize: 18, fontWeight: '600' }}>Settings</Text>
      <Text>Active role: {activeRole}</Text>
      <Text>Switch role:</Text>
      {user?.roles.map((role) => (
        <Button key={role} title={`Use ${role}`} onPress={() => switchRole(role)} />
      ))}
      <Button title="Logout" onPress={logout} />
    </View>
  );
}
