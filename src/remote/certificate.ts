import { generateKeyPairSync, randomBytes, sign } from "node:crypto";

export interface Certificate {
    key: string;
    cert: string;
}

const YEAR = 365 * 24 * 3600 * 1000;

/**
 * A certificate that this computer signs itself. Phones ask whether to trust
 * it, but only share their motion sensors over https.
 */
export function createCertificate(
    addresses: string[],
    now = Date.now(),
): Certificate {
    const { publicKey, privateKey } = generateKeyPairSync("ec", {
        namedCurve: "P-256",
    });
    const algorithm = sequence(oid(ECDSA_WITH_SHA256));
    const name = sequence(
        node(0x31, sequence(oid(COMMON_NAME), text("Slides++"))),
    );
    const names = sequence(
        ...addresses.map((address) =>
            node(0x87, Buffer.from(address.split(".").map(Number))),
        ),
    );
    const extensions = sequence(
        sequence(oid(SUBJECT_ALT_NAME), node(0x04, names)),
        sequence(
            oid(EXTENDED_KEY_USAGE),
            node(0x04, sequence(oid(SERVER_AUTH))),
        ),
    );
    const content = sequence(
        // Version 3
        node(0xa0, integer(Buffer.from([2]))),
        integer(Buffer.concat([Buffer.from([1]), randomBytes(15)])),
        algorithm,
        name,
        sequence(time(now - YEAR / 365), time(now + YEAR)),
        name,
        publicKey.export({ type: "spki", format: "der" }),
        node(0xa3, extensions),
    );
    const signature = sign("sha256", content, privateKey);
    const certificate = sequence(
        content,
        algorithm,
        node(0x03, Buffer.from([0]), signature),
    );
    const lines = certificate.toString("base64").replace(/.{1,64}/g, "$&\n");
    return {
        key: privateKey.export({ type: "pkcs8", format: "pem" }).toString(),
        cert: `-----BEGIN CERTIFICATE-----\n${lines}-----END CERTIFICATE-----\n`,
    };
}

// Object identifiers, as bytes.
const ECDSA_WITH_SHA256 = "2a8648ce3d040302";
const COMMON_NAME = "550403";
const SUBJECT_ALT_NAME = "551d11";
const EXTENDED_KEY_USAGE = "551d25";
const SERVER_AUTH = "2b06010505070301";

/** One element of the format that certificates use, DER. */
function node(tag: number, ...content: Buffer[]): Buffer {
    const body = Buffer.concat(content);
    const size: number[] = [];
    for (let rest = body.length; rest > 0; rest >>= 8) size.unshift(rest & 255);
    const length =
        body.length < 128 ? [body.length] : [0x80 | size.length, ...size];
    return Buffer.concat([Buffer.from([tag, ...length]), body]);
}

const sequence = (...content: Buffer[]) => node(0x30, ...content);
const integer = (value: Buffer) => node(0x02, value);
const oid = (hex: string) => node(0x06, Buffer.from(hex, "hex"));
const text = (value: string) => node(0x0c, Buffer.from(value));

/** `YYMMDDHHMMSSZ` */
function time(value: number): Buffer {
    const digits = new Date(value).toISOString().replace(/[-:T]|\.\d+/g, "");
    return node(0x17, Buffer.from(digits.slice(2)));
}
