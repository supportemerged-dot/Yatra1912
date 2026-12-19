import type { BusLayoutType, BusSeat, DeckType, SeatZone } from '@/types/yatra';

export const BUS_LAYOUT_META: Record<
  BusLayoutType,
  { label: string; totalBerths: number; description: string; isSleeper: boolean }
> = {
  sleeper_2x1_30: {
    label: '2×1 Sleeper (30 Berths)',
    totalBerths: 30,
    description: '15 Lower + 15 Upper • 5 rows (1 single + 2 double per row)',
    isSleeper: true,
  },
  sleeper_2x1_36: {
    label: '2×1 Sleeper (36 Berths)',
    totalBerths: 36,
    description: '18 Lower + 18 Upper • 6 rows (1 single + 2 double per row)',
    isSleeper: true,
  },
  seater_2x2_40: {
    label: '2×2 Pushback Seater (40 Seats)',
    totalBerths: 40,
    description: '10 rows • Lower deck only • Front rows prioritized for seniors',
    isSleeper: false,
  },
};

function getZone(rowNum: number, totalRows: number): SeatZone {
  if (rowNum <= Math.ceil(totalRows / 3)) return 'front';
  if (rowNum <= Math.ceil((totalRows * 2) / 3)) return 'middle';
  return 'rear';
}

export function generateSeatsForBus(
  busId: string,
  layoutType: BusLayoutType,
  idPrefix = busId
): BusSeat[] {
  const seats: BusSeat[] = [];

  if (layoutType === 'sleeper_2x1_30' || layoutType === 'sleeper_2x1_36') {
    const rows = layoutType === 'sleeper_2x1_30' ? 5 : 6;
    const decks: DeckType[] = ['lower', 'upper'];

    for (const deck of decks) {
      const deckPrefix = deck === 'lower' ? 'L' : 'U';
      const deckOffset = deck === 'lower' ? 0 : 100;
      let counter = 1;

      for (let r = 1; r <= rows; r++) {
        const zone = getZone(r, rows);
        // Priority rank: lower deck + front rows + single/aisle easiest to climb
        const rowScore = r * 10;

        seats.push({
          id: `${idPrefix}-${deckPrefix}${counter}`,
          busId,
          seatLabel: `${deckPrefix}${counter}`,
          deck,
          rowNum: r,
          colPos: 'left_single',
          zone,
          isLadiesOnly: false,
          isBlocked: false,
          priorityRank: deckOffset + rowScore + 1,
        });
        counter++;

        seats.push({
          id: `${idPrefix}-${deckPrefix}${counter}`,
          busId,
          seatLabel: `${deckPrefix}${counter}`,
          deck,
          rowNum: r,
          colPos: 'right_aisle',
          zone,
          isLadiesOnly: false,
          isBlocked: false,
          priorityRank: deckOffset + rowScore + 2,
        });
        counter++;

        seats.push({
          id: `${idPrefix}-${deckPrefix}${counter}`,
          busId,
          seatLabel: `${deckPrefix}${counter}`,
          deck,
          rowNum: r,
          colPos: 'right_window',
          zone,
          isLadiesOnly: false,
          isBlocked: false,
          priorityRank: deckOffset + rowScore + 3,
        });
        counter++;
      }
    }
    return seats;
  }

  // 2x2 Seater (40 seats, lower deck only)
  const rows = 10;
  let counter = 1;
  for (let r = 1; r <= rows; r++) {
    const zone = getZone(r, rows);
    const cols: Array<{ colPos: BusSeat['colPos']; bonus: number }> = [
      { colPos: 'left_window', bonus: 2 },
      { colPos: 'left_aisle', bonus: 1 },
      { colPos: 'right_aisle', bonus: 1 },
      { colPos: 'right_window', bonus: 2 },
    ];
    for (const col of cols) {
      seats.push({
        id: `${idPrefix}-S${counter}`,
        busId,
        seatLabel: `S${counter}`,
        deck: 'lower',
        rowNum: r,
        colPos: col.colPos,
        zone,
        isLadiesOnly: false,
        isBlocked: false,
        priorityRank: r * 10 + col.bonus,
      });
      counter++;
    }
  }
  return seats;
}
