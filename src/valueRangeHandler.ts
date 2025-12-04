type RangeHandler = {
    id: string;              // unique name for the range
    min: number;             // inclusive
    max: number             // inclusive
    onEnter: (value: number) =>void;  // called only once when entering this range
};

export class ValueRangeSwitch {
    private activeRangeId: string | null = null;

    constructor(private ranges: RangeHandler[]) {
        // optional: sort to keep things nice
        this.ranges.sort((a, b) => a.min - b.min);
    }

    update(value: number) {
        // find the first range that matches current value
        const matching = this.ranges.find(
            (r) => value >= r.min && value <= r.max
        );

        // If nothing matches, clear active range and do nothing
        if (!matching) {
            this.activeRangeId = null;
            return;
        }

        // If we're already in this range, do nothing
        if (matching.id === this.activeRangeId) {
            return;
        }

        // We've entered a *new* range -> fire its handler once
        this.activeRangeId = matching.id;
        matching.onEnter(value);
    }

    reset() {
        this.activeRangeId = null;
    }
}
