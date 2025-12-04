import { LEDOperationMode, LightNode, sendFrame, TwinklyClient } from "@twinklyjs/twinkly";
import { PatchPosition } from "./setup/patch";

export class LightString {
    name: string;
    ipAddress: string;
    position: PatchPosition;
    numLeds: number;
    artnetStartUniverse: number;
    auth_token: string;
    auth_expiry: number;
    challenge_response: string;
    client?: TwinklyClient | null;
    connected: boolean = false;


    constructor(
        ipAddress: string,
        position: PatchPosition
    ) {
        this.name = "";
        this.ipAddress = ipAddress;
        this.position = position;
        this.numLeds = 0;
        this.artnetStartUniverse = 0;
        this.auth_token = "";
        this.auth_expiry = 0;
        this.challenge_response = "";
        this.client = null;
    }

    async Connect() {
        // Create Client
        if (!this.client) {
            this.client = new TwinklyClient({ ip: this.ipAddress });
        }

        // Login
        const credentials = await this.client.login().catch((err) => {
            console.error(`🚫 Error logging in to LightString at ${this.ipAddress}`);
            return null;
        });

        if (!credentials) {
            this.connected = false;
            return;
        }

        this.auth_token = credentials.authentication_token;
        this.auth_expiry = Date.now() + 14400;
        this.challenge_response = credentials["challenge-response"];

        // Verify
        const verifyResponse = await this.client.verify({ "challenge-response": this.challenge_response });

        // Details
        const clientDetails = await this.client.getDeviceDetails();
        this.name = clientDetails.device_name;
        this.numLeds = clientDetails.max_supported_led;

        if (verifyResponse.code === 1000) {
            this.connected = true;
            console.log(`✅ Connected to LightString ${this.name} at ${this.ipAddress} with ${this.numLeds} LEDs.`);
        } else {
            this.connected = false;
            console.log(`🚫 Failed to verify LightString at ${this.ipAddress}.`);
        }
    }

    async SetMovie(id: number) {
        if (!this.client || !this.connected) {
            console.error(`🚫 Cannot set movie. Not connected to LightString at ${this.ipAddress}.`);
            return;
        }

        try {
            await this.client.setCurrentMovie({id: id}).then(() => {
                console.log(`🎬 Set LightString ${this.name} at ${this.ipAddress} to movie ID ${id}.`);
            });
        } catch (error) {
            console.error(`🚫 Error setting movie ID ${id} on LightString at ${this.ipAddress}:`, error);
        }
        

        await this.client.setLEDOperationMode({mode: LEDOperationMode.MOVIE}).then(() => {});
    }

    async setBlackout() {
        if (!this.client || !this.connected) {
            console.error(`🚫 Cannot set blackout. Not connected to LightString at ${this.ipAddress}.`);
            return;
        }

        await this.client.setLEDOperationMode({mode: LEDOperationMode.OFF}).then(() => {
            console.log(`🌑 Set LightString ${this.name} at ${this.ipAddress} to Blackout mode.`);
        });
    }

    async deleteMovies() {
        await this.client.setLEDOperationMode({mode: LEDOperationMode.COLOR})
        await this.client.deleteMovies(). then(() =>  {
            console.log("Movies deleted");
        });
    }

    async setSolidColor(r: number, g: number, b: number) {
        try {
            await this.client.setLEDColor({red: r, green: g, blue: b});
        } catch (error) {
            console.log(`Set color failed ${this.ipAddress}`);
        }
    }

    async setColorMode() {
        await this.client.setLEDOperationMode({mode: LEDOperationMode.COLOR});
    }
}