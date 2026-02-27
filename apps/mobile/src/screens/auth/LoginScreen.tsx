import { useState } from 'react';
import { Button, Text, TextInput, View } from 'react-native';

import { useAuth } from '../../context/AuthContext';

export function LoginScreen({ onGoRegister }: { onGoRegister: () => void }) {
  const { login } = useAuth();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);

  const onSubmit = async () => {
    try {
      setError(null);
      await login(email, password);
    } catch {
      setError('Login failed');
    }
  };

  return (
    <View style={{ gap: 8, padding: 16 }}>
      <Text style={{ fontSize: 20, fontWeight: '600' }}>Login</Text>
      <TextInput placeholder="Email" value={email} onChangeText={setEmail} autoCapitalize="none" style={{ borderWidth: 1, padding: 8 }} />
      <TextInput placeholder="Password" value={password} onChangeText={setPassword} secureTextEntry style={{ borderWidth: 1, padding: 8 }} />
      {error ? <Text style={{ color: 'red' }}>{error}</Text> : null}
      <Button title="Login" onPress={onSubmit} />
      <Button title="Go to register" onPress={onGoRegister} />
    </View>
  );
}
