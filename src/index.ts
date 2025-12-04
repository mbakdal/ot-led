import 'dotenv/config';
import { sendFrame, TwinklyClient } from '@twinklyjs/twinkly';
import dmxlib from 'dmxnet';
import { LightString } from './LightString.ts';
import { patch, PatchPosition } from './setup/patch.ts';
import { generateFrame, sendUdpFrame } from './udp.ts';
import { ValueRangeSwitch } from './valueRangeHandler.ts';
import { LightStringGroup } from './lightStringGroup.ts';

const TWINKLY_IP = process.env.TWINKLY_IP as string;
const TWINKLY_CHALLENGE = process.env.TWINKLY_CHALLENGE as string;
const TWINKLY_TOKEN = process.env.TWINKLY_TOKEN as string;
const DMX_UNIVERSE = Number(process.env.DMX_UNIVERSE || 1);
const INPUT_PROTOCOL = (process.env.INPUT_PROTOCOL || 'artnet').toLowerCase() as 'artnet' | 'sacn';

const FPS = Number(process.env.FPS || 25);
const NUM_LEDS = Number(process.env.NUM_LEDS || 600);

interface LightNode {
    r: number;
    g: number;
    b: number;
}

const lightstrings: LightString[] = [];
const lightstringGroups: LightStringGroup[] = [];

let lastUpdateTime = 0;

// Simple safety checks
if (!TWINKLY_IP) throw new Error('TWINKLY_IP not set');
if (!TWINKLY_TOKEN) {
    throw new Error(
        'TWINKLY_TOKEN not set (base64 auth token required for realtime UDP)'
    );
}

console.log(`Twinkly bridge starting...
  Twinkly IP:       ${TWINKLY_IP}
  Protocol:         ${INPUT_PROTOCOL}
  DMX Universe:     ${DMX_UNIVERSE}
  LEDs:             ${NUM_LEDS}
  FPS:              ${FPS}
`);


const stringGroupFloorMovie = new ValueRangeSwitch([
    {
        id: "No Function",
        min: 0,
        max: 10,
        onEnter: (value) => {
            console.log("Channel 0 entered 0–10: No Function", value);
            lightstrings.forEach(ls => {
                if (ls.position === PatchPosition.KS || ls.position === PatchPosition.DS) {
                    ls.setColorMode();
                }
            });
        },
    },
    {
        id: "Movie id 0",
        min: 11,
        max: 20,
        onEnter: (value) => {
            console.log("Channel 0 entered 11–20: Movie id 0", value);
            lightstrings.forEach(ls => {
                if (ls.position === PatchPosition.KS || ls.position === PatchPosition.DS) {
                    ls.SetMovie(0);
                }
            });
        },
    },
    {
        id: "Movie id 1",
        min: 21,
        max: 30,
        onEnter: (value) => {
            console.log("Channel 0 entered 21–30: Movie id 1", value);
            lightstrings.forEach(ls => {
                if (ls.position === PatchPosition.KS || ls.position === PatchPosition.DS) {
                    ls.SetMovie(1);
                }
            });
        },
    },
    {
        id: "Movie id 2",
        min: 31,
        max: 40,
        onEnter: (value) => {
            console.log("Channel 0 entered 31–40: Movie id 1", value);
            lightstrings.forEach(ls => {
                if (ls.position === PatchPosition.KS || ls.position === PatchPosition.DS) {
                    ls.SetMovie(2);
                }
            });
        },
    },
]);

const stringGroupKransMovie = new ValueRangeSwitch([
    {
        id: "No Function",
        min: 0,
        max: 10,
        onEnter: (value) => {
            console.log("Channel 0 entered 0–10: No Function", value);
            lightstrings.forEach(ls => {
                if (ls.position === PatchPosition.KRANS) {
                    ls.setColorMode();
                }
            });
        },
    },
    {
        id: "Movie id 0",
        min: 11,
        max: 20,
        onEnter: (value) => {
            console.log("Channel 0 entered 11–20: Movie id 0", value);
            lightstrings.forEach(ls => {
                if (ls.position === PatchPosition.KRANS) {
                    ls.SetMovie(0);
                }
            });
        },
    },
    {
        id: "Movie id 1",
        min: 21,
        max: 30,
        onEnter: (value) => {
            console.log("Channel 0 entered 21–30: Movie id 1", value);
            lightstrings.forEach(ls => {
                if (ls.position === PatchPosition.KRANS) {
                    ls.SetMovie(1);
                }
            });
        },
    },
]);


// --- Shared frame buffer ----------------------------------------------------

let nodes: LightNode[] = new Array<LightNode>(NUM_LEDS).fill({ r: 0, g: 0, b: 0 });

// Update nodes from raw DMX slots (0–255 array)
function updateFromDMX(slots: Buffer | Uint8Array) {
    stringGroupFloorMovie.update(slots[0]);
    stringGroupKransMovie.update(slots[1]);

    /* console.log("Floor movie: ",slots[0]);
    console.log("Krans movie: ", slots[1]);
    console.log(slots[2], slots[3], slots[4], slots[5], slots[6], slots[7], slots[8], slots[9], slots[10], slots[11]);
    console.log(slots[12], slots[13], slots[14], slots[15], slots[16], slots[17], slots[18], slots[19]);

    console.log("Floor color R:", slots[20], "G:", slots[21], "B:", slots[22]);
    console.log("Krans color R:", slots[23], "G:", slots[24], "B:", slots[25]); */

    const updateInterval = 500; // milliseconds
    

    const currentTime = Date.now();
    if (currentTime - lastUpdateTime >= updateInterval) {
        lastUpdateTime = currentTime;

        console.log(lastUpdateTime);

        if(slots[0] < 11) {
            console.log(`Setting Floor color to R:${slots[20]} G:${slots[21]} B:${slots[22]}`);
            lightstrings.forEach(ls => {
                if (ls.position === PatchPosition.KS || ls.position === PatchPosition.DS) {
                    ls.setSolidColor(slots[20], slots[21], slots[22]);
                    
                }
            });
        }

        if(slots[1] < 11) {
            console.log(`Setting krans color to R:${slots[23]} G:${slots[24]} B:${slots[25]}`);
            lightstrings.forEach(ls => {
                if (ls.position === PatchPosition.KRANS) {
                    ls.setSolidColor(slots[23], slots[24], slots[25]);
                    
                }
            });
        }
    }
}


// --- DMX input: Art-Net using dmxnet ----------------------------------------

function startArtnetReceiver() {
    console.log('Starting Art-Net receiver (dmxnet)...');

    const dmxnet = new (dmxlib as any).dmxnet({
        log: { level: 'info' },
        hosts: ["2.0.0.2"], // listen on all interfaces (default)

    });

    const receiver = dmxnet.newReceiver({
        subnet: 0,
        universe: 1, // Art-Net universes are usually 0-based
        net: 0,
    });

    receiver.on('data', (data: Buffer) => {
        // data is a Buffer of up to 512 channels (0–255)
        updateFromDMX(data);
    });

    console.log(`Art-Net receiver listening on universe ${DMX_UNIVERSE}`);
}


// --- Main --------------------------------------------------------------------

async function main() {
    let connectedLightstrings: number = 0;

    

    patch.forEach((entry) => {
        const lightstring = new LightString(entry.ip, entry.position);
        lightstrings.push(lightstring);
    });

    console.log(`Connecting to ${lightstrings.length} LightStrings...`);

    await Promise.all(lightstrings.map(ls => ls.Connect().then(() => {
        connectedLightstrings++;
        console.log(`Connected to ${connectedLightstrings}/${lightstrings.length} LightStrings.`);
    })));

    if (connectedLightstrings !== lightstrings.length) {
        console.error(`🚫 Error: Only connected to ${connectedLightstrings}/${lightstrings.length} LightStrings.`);
        process.exit(1);
    }

    console.log(`All ${lightstrings.length} LightStrings connected.`);

    startArtnetReceiver();

}

main().catch((err) => {
    console.error('Fatal error:', err);
    process.exit(1);
});
