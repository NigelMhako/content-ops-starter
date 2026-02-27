export const allowedOrderTransitions: Record<string, string[]> = {
  CREATED: ['PAID', 'CANCELLED'],
  PAID: ['ACCEPTED', 'CANCELLED'],
  ACCEPTED: ['PREPARING', 'CANCELLED'],
  PREPARING: ['READY', 'CANCELLED'],
  READY: ['COMPLETED'],
  COMPLETED: [],
  CANCELLED: [],
};

export const canTransitionOrder = (from: string, to: string): boolean => {
  return (allowedOrderTransitions[from] ?? []).includes(to);
};
