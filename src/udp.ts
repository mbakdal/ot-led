import { LightNode } from "@twinklyjs/twinkly";
import dgram from "dgram";
import { buffer } from "stream/consumers";

export function generateFrame(pixels: LightNode[], token: string): Buffer<ArrayBuffer> {

    console.log("pixels length: ", pixels.length);

    const message: Buffer[] = [];

    message.push(Buffer.from([0x03])); // Version byte

    const tokenBuffer = Buffer.alloc(8);
    tokenBuffer.write(token, 0);
    message.push(tokenBuffer);


    //message.push(Buffer.from(token, "base64")); // Auth token
    message.push(Buffer.from([0x00, 0x00])); // Unknown bytes
    message.push(Buffer.from([0])); // Fragment number

    // Add pixels
    for (let i = 0; i < 296; i++) {
        const pixel = pixels[i];
        message.push(Buffer.from([pixel.r, pixel.g, pixel.b]));

        console.log(`pixel: ${i}`);
    }

    console.log("First Fragment Length: ", Buffer.concat(message).byteLength);

    message.push(Buffer.from([0x03])); // Version byte
    message.push(tokenBuffer);
    
    //message.push(Buffer.from(token, "base64")); // Auth token
    message.push(Buffer.from([0x00, 0x00])); // Unknown bytes
    message.push(Buffer.from([1])); // Fragment number

    // Add pixels
    for (let i = 296; i < 600; i++) {
        const pixel = pixels[i];
        message.push(Buffer.from([pixel.r, pixel.g, pixel.b]));

        console.log(`pixel: ${i}`);
    }

    console.log("Last Fragment Length: ", Buffer.concat(message).byteLength);

    const frame = Buffer.concat(message);

    return frame;
}
export async function sendUdpFrame(pixels: LightNode[], token: string, ip: string,): Promise<void> {
    const UDP_PORT = 7777;
    const socket = dgram.createSocket('udp4');

    const frame = generateFrame(pixels, token);

    await new Promise<void>((resolve, reject) => {
        socket.send(frame, 0, frame.length, UDP_PORT, ip, (err) => {
            if (err) return reject(err);
            resolve();
        });
    });

    socket.close();


    return Promise.resolve();
}