import type { MaterialId } from '@pixel-hotel/shared';

type Step = 'catch' | 'cook' | 'collect' | 'stock' | 'serve' | 'done';

/** One outing. Only successful actions count, and a batch already cooking at another stove cannot qualify. */
export class CatchSupper {
  step: Step | null = null;
  private readonly stoves = new Set<number>();

  start(): void {
    this.step = 'catch';
    this.stoves.clear();
  }

  caught(id: string): void {
    if (this.step === 'catch' && id === 'pebble_perch') this.step = 'cook';
  }

  cooking(id: string, stove: number): void {
    if ((this.step === 'cook' || this.step === 'collect') && id === 'grilled_perch') {
      this.stoves.add(stove);
      this.step = 'collect';
    }
  }

  collected(id: string, stove: number): void {
    if (this.step === 'collect' && id === 'grilled_perch' && this.stoves.has(stove)) this.step = 'stock';
  }

  stocked(id: string): void {
    if (this.step === 'stock' && id === 'grilled_perch') this.step = 'serve';
  }

  /** Refill all reports a total across dishes. Check the refreshed bag for this plate specifically. */
  watchRefill(readBag: () => Partial<Record<MaterialId, number>>): (moved: number) => void {
    const before = this.step === 'stock' ? readBag().grilled_perch ?? 0 : 0;
    return moved => {
      if (moved > 0 && before > 0 && (readBag().grilled_perch ?? 0) < before) this.stocked('grilled_perch');
    };
  }

  served(id: string): boolean {
    if (this.step !== 'serve' || id !== 'grilled_perch') return false;
    this.step = 'done';
    return true;
  }

  hint(bag: Partial<Record<MaterialId, number>>, baited: boolean): string {
    switch (this.step) {
      case 'catch': return baited ? 'Remove bait for Pebble perch.' : 'Catch a Pebble perch.';
      case 'cook':
        if (!bag.pebble_perch) return 'Catch another Pebble perch.';
        return bag.turnip ? 'Cook Grilled perch at the stove.' : 'Get 1 turnip for Grilled perch.';
      case 'collect': return 'Collect Grilled perch.';
      case 'stock': return 'Put Grilled perch on the food counter.';
      case 'serve': return 'Serve Grilled perch to a guest.';
      case 'done': return 'Grilled perch served!';
      default: return '';
    }
  }
}

export const catchSupper = new CatchSupper();
