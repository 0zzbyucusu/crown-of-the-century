import { calculateOrdersMax } from '../../simulation';
import { Nation, WorldState } from '../../types';

export function refreshOrders(state: WorldState, n: Nation): void {
  // Refresh seasonal Emir (Orders) pool
  const nextMaxOrders = calculateOrdersMax(n).total;
  n.ordersMax = nextMaxOrders;
  n.ordersRemaining = nextMaxOrders;
}
