export type Role = 'customer' | 'cook' | 'admin';

export type User = {
  id: string;
  email: string;
  roles: Role[];
};

export type Meal = {
  id: string;
  title: string;
  description: string;
  pricePence: number;
  allergens: string[];
  ingredients: string[];
};

export type Order = {
  id: string;
  status: string;
  totalPence: number;
};
