import { LightString } from "./LightString";

export class LightStringGroup {
    lightstrings: Map<number, LightString>;

    constructor(lightstrings?: Map<number, LightString>) {
        this.lightstrings = new Map<number, LightString>();
    }

    Blackout() {
        this.lightstrings.forEach(async (ls) => {
            await ls.setBlackout();
        });
    };

    SetMovie(movieId: number) {
        this.lightstrings.forEach(async (ls) => {
            await ls.SetMovie(movieId);
        });
    };

    
    
}