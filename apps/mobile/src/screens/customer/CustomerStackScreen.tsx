import { useMemo, useState } from 'react';
import { Button, ScrollView, Switch, Text, View } from 'react-native';

type Route = 'browse' | 'meal' | 'cook' | 'cart' | 'tracking' | 'chat' | 'reviews';

const allergens = ['MILK', 'NUTS', 'EGGS', 'SESAME'];

export function CustomerStackScreen() {
  const [route, setRoute] = useState<Route>('browse');
  const [ackAllergens, setAckAllergens] = useState(false);

  const title = useMemo(() => {
    switch (route) {
      case 'browse':
        return 'Browse meals';
      case 'meal':
        return 'Meal details';
      case 'cook':
        return 'Cook profile';
      case 'cart':
        return 'Cart / checkout';
      case 'tracking':
        return 'Order tracking';
      case 'chat':
        return 'Chat';
      case 'reviews':
        return 'Reviews';
    }
  }, [route]);

  return (
    <ScrollView contentContainerStyle={{ gap: 10, padding: 16 }}>
      <Text style={{ fontSize: 20, fontWeight: '600' }}>{title}</Text>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
        <Button title="Meals" onPress={() => setRoute('browse')} />
        <Button title="Details" onPress={() => setRoute('meal')} />
        <Button title="Cook" onPress={() => setRoute('cook')} />
        <Button title="Checkout" onPress={() => setRoute('cart')} />
        <Button title="Tracking" onPress={() => setRoute('tracking')} />
        <Button title="Chat" onPress={() => setRoute('chat')} />
        <Button title="Reviews" onPress={() => setRoute('reviews')} />
      </View>

      {(route === 'meal' || route === 'cart') && (
        <View style={{ borderWidth: 1, borderColor: 'tomato', padding: 10, gap: 6 }}>
          <Text style={{ fontWeight: '700', color: 'tomato' }}>Allergen info (prominent)</Text>
          <Text>Contains: {allergens.join(', ')}</Text>
        </View>
      )}

      {route === 'cart' && (
        <View style={{ gap: 8 }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
            <Switch value={ackAllergens} onValueChange={setAckAllergens} />
            <Text>I acknowledge allergen information</Text>
          </View>
          <Button title="Place order" onPress={() => undefined} disabled={!ackAllergens} />
        </View>
      )}
    </ScrollView>
  );
}
