import { useState } from 'react';
import { Button, ScrollView, Text, View } from 'react-native';

type Route = 'meals' | 'availability' | 'orders' | 'status' | 'chat' | 'earnings';

export function CookStackScreen() {
  const [route, setRoute] = useState<Route>('meals');

  return (
    <ScrollView contentContainerStyle={{ gap: 10, padding: 16 }}>
      <Text style={{ fontSize: 20, fontWeight: '600' }}>Cook stack: {route}</Text>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
        <Button title="Manage meals" onPress={() => setRoute('meals')} />
        <Button title="Availability" onPress={() => setRoute('availability')} />
        <Button title="Incoming orders" onPress={() => setRoute('orders')} />
        <Button title="Order status" onPress={() => setRoute('status')} />
        <Button title="Chat" onPress={() => setRoute('chat')} />
        <Button title="Earnings" onPress={() => setRoute('earnings')} />
      </View>
      {route === 'earnings' ? <Text>Earnings placeholder (Stripe payouts later).</Text> : null}
    </ScrollView>
  );
}
