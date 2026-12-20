import { lookup as dnsLookup } from "node:dns/promises";
import { isIP } from "node:net";

export class UnsafeUrlError extends Error {
  code = "ERR_UNSAFE_URL";

  constructor(message: string) {
    super(message);
    this.name = "UnsafeUrlError";
  }
}

export type ResolvedAddress = {
  address: string;
  family: 4 | 6;
};

export type HostnameLookup = (
  hostname: string
) => Promise<ReadonlyArray<ResolvedAddress>>;

const BLOCKED_HOSTNAMES = new Set([
  "localhost",
  "localhost.localdomain",
  "ip6-localhost",
  "ip6-loopback",
  "broadcasthost",
]);

const BLOCKED_HOSTNAME_SUFFIXES = [
  ".localhost",
  ".local",
  ".localdomain",
  ".internal",
];

const IPV4_BLOCKED_CIDRS = [
  ["0.0.0.0", 8],
  ["10.0.0.0", 8],
  ["100.64.0.0", 10],
  ["127.0.0.0", 8],
  ["169.254.0.0", 16],
  ["172.16.0.0", 12],
  ["192.0.0.0", 24],
  ["192.0.2.0", 24],
  ["192.168.0.0", 16],
  ["198.18.0.0", 15],
  ["198.51.100.0", 24],
  ["203.0.113.0", 24],
  ["224.0.0.0", 4],
  ["240.0.0.0", 4],
] as const;

const IPV6_BLOCKED_CIDRS = [
  ["::", 128],
  ["::1", 128],
  // IPv4-compatible (deprecated, RFC 4291) — e.g. ::127.0.0.1 / ::a9fe:a9fe.
  ["::", 96],
  // Local-use NAT64 (RFC 8215).
  ["64:ff9b:1::", 48],
  ["fc00::", 7],
  ["fe80::", 10],
  ["ff00::", 8],
  ["2001:db8::", 32],
] as const;

const IPV4_BLOCKED_RANGES = IPV4_BLOCKED_CIDRS.map(([address, prefix]) => {
  const parsed = parseIPv4(address);

  if (parsed === null) {
    throw new Error(`Invalid blocked IPv4 CIDR base: ${address}/${prefix}`);
  }

  return {
    network: parsed,
    mask: ipv4Mask(prefix),
  };
});

const IPV6_BLOCKED_RANGES = IPV6_BLOCKED_CIDRS.map(([address, prefix]) => {
  const parsed = parseIPv6(address);

  if (parsed === null) {
    throw new Error(`Invalid blocked IPv6 CIDR base: ${address}/${prefix}`);
  }

  return {
    network: parsed,
    prefix,
  };
});

function ipv4Mask(prefixLength: number) {
  if (prefixLength === 0) return 0;
  return Math.floor(2 ** 32 - 2 ** (32 - prefixLength));
}

function normalizeHostname(hostname: string) {
  return hostname.trim().toLowerCase().replace(/\.+$/, "");
}

function parseIPv4(address: string) {
  const octets = address.split(".");

  if (octets.length !== 4) return null;

  let value = 0;

  for (const octet of octets) {
    // Reject leading zeros: `new URL("http://017.0.0.1/")` normalizes to
    // 17.0.0.1 while other parsers read octal, so such forms must not be
    // classified as a different address than the URL parser would use.
    if (!/^(0|[1-9]\d{0,2})$/.test(octet)) return null;

    const parsed = Number(octet);
    if (!Number.isInteger(parsed) || parsed < 0 || parsed > 255) return null;

    value = value * 256 + parsed;
  }

  return value;
}

function ipv4TailToHexSegments(address: string) {
  const parsed = parseIPv4(address);
  if (parsed === null) return null;

  const high = Math.floor(parsed / 65536)
    .toString(16)
    .padStart(4, "0");
  const low = (parsed % 65536).toString(16).padStart(4, "0");

  return [high, low];
}

function parseIPv6(address: string) {
  const normalized = address.toLowerCase().split("%")[0];

  if (!normalized) return null;

  const hasDoubleColon = normalized.includes("::");

  if (hasDoubleColon && normalized.indexOf("::") !== normalized.lastIndexOf("::"))
    return null;

  const [leftRaw, rightRaw = ""] = hasDoubleColon
    ? normalized.split("::")
    : [normalized, ""];

  const expandSide = (side: string) => {
    if (!side) return [] as string[];

    return side.split(":").flatMap((segment) => {
      if (!segment) return [segment];
      if (segment.includes(".")) {
        const converted = ipv4TailToHexSegments(segment);
        return converted ?? [segment];
      }
      return [segment];
    });
  };

  const left = expandSide(leftRaw);
  const right = expandSide(rightRaw);

  const segments = hasDoubleColon
    ? (() => {
        const zeroCount = 8 - (left.length + right.length);
        if (zeroCount < 1) return null;

        return [
          ...left,
          ...Array.from({ length: zeroCount }, () => "0"),
          ...right,
        ];
      })()
    : left;

  if (!segments || segments.length !== 8) return null;

  const parsedSegments: number[] = [];

  for (const segment of segments) {
    if (!/^[0-9a-f]{1,4}$/i.test(segment)) return null;
    parsedSegments.push(parseInt(segment, 16));
  }

  return parsedSegments;
}

/**
 * IPv6 prefixes that carry an IPv4 address in their low bits, other than the
 * IPv4-compatible range that is already blocked outright. The address is
 * decoded to its 32-bit IPv4 value so it is judged by the IPv4 rules, in both
 * the dotted and the hex textual form (the URL parser only ever emits hex).
 */
function embeddedIPv4Value(segments: number[]) {
  // IPv4-mapped ::ffff:0:0/96 (RFC 4291) — `::ffff:a9fe:a9fe` reaches
  // 169.254.169.254 on a dual-stack socket. Decoded here instead of blocked as
  // a /96 so both textual forms ("::ffff:1.2.3.4" / "::ffff:102:304") agree and
  // mapped public addresses keep behaving like the IPv4 address they name.
  if (
    segments[0] === 0 &&
    segments[1] === 0 &&
    segments[2] === 0 &&
    segments[3] === 0 &&
    segments[4] === 0 &&
    segments[5] === 0xffff
  ) {
    return segments[6] * 65536 + segments[7];
  }

  // NAT64 well-known prefix 64:ff9b::/96 (RFC 6052) simply appends the IPv4
  // address, so `64:ff9b::a9fe:a9fe` reaches 169.254.169.254 on a NAT64 host.
  if (
    segments[0] === 0x0064 &&
    segments[1] === 0xff9b &&
    segments[2] === 0 &&
    segments[3] === 0 &&
    segments[4] === 0 &&
    segments[5] === 0
  ) {
    return segments[6] * 65536 + segments[7];
  }

  // 6to4 2002::/16 (RFC 3056) embeds the IPv4 address in segments 1 and 2.
  if (segments[0] === 0x2002) {
    return segments[1] * 65536 + segments[2];
  }

  return null;
}

/**
 * Strips the brackets the URL host serializer wraps around IPv6 literals and
 * any zone identifier, so "[::ffff:a9fe:a9fe]" and "::ffff:a9fe:a9fe" are
 * classified identically.
 */
function normalizeIpLiteral(address: string) {
  const trimmed = address.trim();
  const unbracketed =
    trimmed.startsWith("[") && trimmed.endsWith("]")
      ? trimmed.slice(1, -1)
      : trimmed;

  const normalized = unbracketed.toLowerCase();

  // Zone identifiers (fe80::1%eth0) are IPv6-only; leaving one on an IPv4-looking
  // string makes it unparsable, which fails closed.
  return normalized.includes(":") ? normalized.split("%")[0] : normalized;
}

function isBlockedIPv4(value: number) {
  return IPV4_BLOCKED_RANGES.some(
    ({ network, mask }) => (value & mask) === (network & mask)
  );
}

function isBlockedIPv6(segments: number[]) {
  return IPV6_BLOCKED_RANGES.some(({ network, prefix }) =>
    ipv6MatchesPrefix(segments, network, prefix)
  );
}

export function isHostnameBlockedForServerSideFetch(hostname: string) {
  const normalized = normalizeHostname(hostname);

  if (!normalized) return true;
  if (BLOCKED_HOSTNAMES.has(normalized)) return true;
  if (BLOCKED_HOSTNAME_SUFFIXES.some((suffix) => normalized.endsWith(suffix)))
    return true;

  // IP literals arrive bracketed when they come from `new URL().hostname`
  // ("[::ffff:a9fe:a9fe]"); they are not single-label hostnames, so hand them
  // to the IP check instead of misclassifying them here.
  const ipLiteral = normalizeIpLiteral(normalized);

  if (isIP(ipLiteral) !== 0) {
    return isIpAddressBlockedForServerSideFetch(ipLiteral);
  }

  return !normalized.includes(".");
}

export function isIpAddressBlockedForServerSideFetch(address: string) {
  const normalized = normalizeIpLiteral(address);

  if (!normalized) return true;

  const ipv4 = parseIPv4(normalized);
  if (ipv4 !== null) return isBlockedIPv4(ipv4);

  const ipv6 = parseIPv6(normalized);
  if (ipv6 === null) return true; // fail closed on anything unparsable

  if (isBlockedIPv6(ipv6)) return true;

  const embedded = embeddedIPv4Value(ipv6);
  if (embedded !== null) return isBlockedIPv4(embedded);

  return false;
}

function ipv6MatchesPrefix(
  address: number[],
  network: number[],
  prefixLength: number
) {
  const fullSegments = Math.floor(prefixLength / 16);
  const remainingBits = prefixLength % 16;

  for (let index = 0; index < fullSegments; index++) {
    if (address[index] !== network[index]) return false;
  }

  if (remainingBits === 0) return true;

  const mask = (0xffff << (16 - remainingBits)) & 0xffff;
  return (
    (address[fullSegments] & mask) === (network[fullSegments] & mask)
  );
}

export const defaultHostnameLookup: HostnameLookup = async (hostname) => {
  const resolved = await dnsLookup(hostname, { all: true, verbatim: true });

  return resolved
    .filter(
      (entry): entry is { address: string; family: 4 | 6 } =>
        entry.family === 4 || entry.family === 6
    )
    .map((entry) => ({
      address: entry.address,
      family: entry.family,
    }));
};

export async function resolveHostnameForServerSideFetch(
  hostname: string,
  lookup: HostnameLookup = defaultHostnameLookup
) {
  const normalized = normalizeHostname(hostname);

  if (isHostnameBlockedForServerSideFetch(normalized)) {
    throw new UnsafeUrlError("URL resolves to a blocked internal hostname.");
  }

  const ipLiteral = normalizeIpLiteral(normalized);
  const ipFamily = isIP(ipLiteral);

  if (ipFamily === 4 || ipFamily === 6) {
    if (isIpAddressBlockedForServerSideFetch(ipLiteral)) {
      throw new UnsafeUrlError("URL resolves to a blocked internal IP address.");
    }

    // Unbracketed: the bracketed form is only a URL serialization detail and
    // is not a valid address to connect to.
    return [{ address: ipLiteral, family: ipFamily }] as const;
  }

  let addresses: ReadonlyArray<ResolvedAddress>;

  try {
    addresses = await lookup(normalized);
  } catch (error: any) {
    throw new UnsafeUrlError(
      error?.code === "ENOTFOUND" || error?.code === "EAI_AGAIN"
        ? "URL hostname could not be resolved."
        : "URL hostname lookup failed."
    );
  }

  if (!addresses.length) {
    throw new UnsafeUrlError("URL hostname did not resolve to a public IP.");
  }

  const blockedAddress = addresses.find((entry) =>
    isIpAddressBlockedForServerSideFetch(entry.address)
  );

  if (blockedAddress) {
    throw new UnsafeUrlError("URL resolves to a blocked internal IP address.");
  }

  return addresses;
}

export async function assertUrlIsSafeForServerSideFetch(
  value: string,
  options?: {
    lookup?: HostnameLookup;
    allowPrivateNetworkAccess?: boolean;
  }
) {
  const url = new URL(value);

  if (url.protocol !== "http:" && url.protocol !== "https:") {
    throw new UnsafeUrlError("Only http:// and https:// URLs can be archived.");
  }

  if (
    options?.allowPrivateNetworkAccess ||
    process.env.ALLOW_PRIVATE_NETWORK_ACCESS === "true"
  ) {
    return url;
  }

  await resolveHostnameForServerSideFetch(url.hostname, options?.lookup);

  return url;
}

export async function isUrlSafeForServerSideFetch(
  value: string,
  options?: {
    lookup?: HostnameLookup;
    allowPrivateNetworkAccess?: boolean;
  }
) {
  try {
    await assertUrlIsSafeForServerSideFetch(value, options);
    return true;
  } catch (error) {
    if (error instanceof UnsafeUrlError) {
      return false;
    }

    throw error;
  }
}
