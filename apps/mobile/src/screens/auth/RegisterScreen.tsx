import { useState } from 'react';
import { Button, Text, TextInput, View } from 'react-native';

import { useAuth } from '../../context/AuthContext';

export function RegisterScreen({ onGoLogin }: { onGoLogin: () => void }) {
  const { register } = useAuth();
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);

  const onSubmit = async () => {
    try {
      setError(null);
      await register(email, phone, password);
    } catch {
      setError('Registration failed');
    }
  };

  return (
    <View style={{ gap: 8, padding: 16 }}>
      <Text style={{ fontSize: 20, fontWeight: '600' }}>Register</Text>
      <TextInput placeholder="Email" value={email} onChangeText={setEmail} autoCapitalize="none" style={{ borderWidth: 1, padding: 8 }} />
      <TextInput placeholder="Phone" value={phone} onChangeText={setPhone} style={{ borderWidth: 1, padding: 8 }} />
      <TextInput placeholder="Password" value={password} onChangeText={setPassword} secureTextEntry style={{ borderWidth: 1, padding: 8 }} />
      {error ? <Text style={{ color: 'red' }}>{error}</Text> : null}
      <Button title="Register" onPress={onSubmit} />
      <Button title="Back to login" onPress={onGoLogin} />
    </View>
  );
}
