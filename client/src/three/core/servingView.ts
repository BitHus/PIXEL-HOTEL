type OrderGuest = { id: number; x: number; y: number; phase: string; order: { item: string } | null };

/** Scratch list for firstView.orders. Guests can change phase in place or be replaced between frames. */
export function servingView() {
  const orders: OrderGuest[] = [];
  return {
    orders,
    update(guests: readonly OrderGuest[], tray: readonly { item: string }[], at: { x: number; y: number } | null) {
      let count = 0;
      let nearest: OrderGuest | null = null;
      let best = Infinity;
      for (const guest of guests) {
        if (guest.phase !== 'order' || !guest.order) continue;
        if (orders[count] !== guest) orders[count] = guest;
        count++;
        if (!at) continue;
        for (const mug of tray) {
          if (mug.item !== guest.order.item) continue;
          const distance = (guest.x - at.x) ** 2 + (guest.y - at.y) ** 2;
          if (distance < best) {
            nearest = guest;
            best = distance;
          }
          break;
        }
      }
      if (orders.length !== count) orders.length = count;
      return nearest;
    },
  };
}
