import { describe, expect, it } from "vitest";
import {
  assertUrlIsSafeForServerSideFetch,
  isHostnameBlockedForServerSideFetch,
  isIpAddressBlockedForServerSideFetch,
  UnsafeUrlError,
} from "./ssrf";

describe("ssrf guard", () => {
  it("blocks localhost hostnames", () => {
    expect(isHostnameBlockedForServerSideFetch("localhost")).toBe(true);
    expect(isHostnameBlockedForServerSideFetch("subdomain.localhost")).toBe(
      true
    );
  });

  it("blocks single-label internal hostnames", () => {
    expect(isHostnameBlockedForServerSideFetch("meilisearch")).toBe(true);
    expect(isHostnameBlockedForServerSideFetch("postgres")).toBe(true);
  });

  it("blocks private and loopback IP literals", () => {
    expect(isIpAddressBlockedForServerSideFetch("127.0.0.1")).toBe(true);
    expect(isIpAddressBlockedForServerSideFetch("169.254.169.254")).toBe(true);
    expect(isIpAddressBlockedForServerSideFetch("::1")).toBe(true);
    expect(isIpAddressBlockedForServerSideFetch("fc00::1")).toBe(true);
  });

  it("allows public hostnames that resolve to public IPs", async () => {
    await expect(
      assertUrlIsSafeForServerSideFetch("https://example.com", {
        lookup: async () => [{ address: "93.184.216.34", family: 4 }],
      })
    ).resolves.toBeInstanceOf(URL);
  });

  it("blocks hostnames that resolve to private IPs", async () => {
    await expect(
      assertUrlIsSafeForServerSideFetch("https://example.com", {
        lookup: async () => [{ address: "10.0.0.8", family: 4 }],
      })
    ).rejects.toBeInstanceOf(UnsafeUrlError);
  });

  it("blocks IPv6 loopback literals", async () => {
    await expect(
      assertUrlIsSafeForServerSideFetch("http://[::1]/")
    ).rejects.toBeInstanceOf(UnsafeUrlError);
  });

  it("blocks IPv4-mapped IPv6 addresses in dotted and hex form", () => {
    const blockedAddresses = [
      "::ffff:127.0.0.1",
      "::ffff:7f00:1",
      "::ffff:169.254.169.254",
      "::ffff:a9fe:a9fe",
      "::ffff:10.0.0.5",
      "::ffff:a00:5",
      "::ffff:192.168.0.1",
      "::ffff:c0a8:1",
    ];

    for (const address of blockedAddresses) {
      expect(isIpAddressBlockedForServerSideFetch(address)).toBe(true);
    }
  });

  it("blocks the CGNAT and Tailscale 100.64.0.0/10 range", () => {
    for (const address of [
      "100.64.0.1",
      "100.100.100.100",
      "100.127.255.254",
    ]) {
      expect(isIpAddressBlockedForServerSideFetch(address)).toBe(true);
    }
  });

  it("keeps allowing public IPv4, public IPv6 and public mapped addresses", () => {
    for (const address of [
      "93.184.216.34",
      "100.63.255.254",
      "100.128.0.1",
      "2606:2800:220:1:248:1893:25c8:1946",
      "::ffff:93.184.216.34",
      "::ffff:5db8:d822",
    ]) {
      expect(isIpAddressBlockedForServerSideFetch(address)).toBe(false);
    }
  });

  it("blocks embedded IPv4 addresses carried by IPv6 encodings", () => {
    expect(isIpAddressBlockedForServerSideFetch("::7f00:1")).toBe(true);
    expect(isIpAddressBlockedForServerSideFetch("::ffff:169.254.169.254")).toBe(
      true
    );
    expect(isIpAddressBlockedForServerSideFetch("64:ff9b::7f00:1")).toBe(true);
    expect(
      isIpAddressBlockedForServerSideFetch("64:ff9b::169.254.169.254")
    ).toBe(true);
    expect(isIpAddressBlockedForServerSideFetch("2002:7f00:1::")).toBe(true);
    expect(isIpAddressBlockedForServerSideFetch("2002:a9fe:a9fe::")).toBe(true);
    expect(isIpAddressBlockedForServerSideFetch("64:ff9b::5db8:d822")).toBe(
      false
    );
  });

  it("rejects IPv4-mapped IPv6 and CGNAT URLs through the URL guard", async () => {
    const blockedUrls = [
      "http://[::ffff:169.254.169.254]/latest/meta-data/",
      "http://[::ffff:127.0.0.1]/admin",
      "http://[::ffff:10.0.0.5]/internal",
      "http://[::ffff:a9fe:a9fe]/latest/meta-data/",
      "http://[::ffff:7f00:1]/admin",
      "http://100.100.100.100/health",
    ];

    for (const url of blockedUrls) {
      await expect(assertUrlIsSafeForServerSideFetch(url)).rejects.toBeInstanceOf(
        UnsafeUrlError
      );
    }
  });

  it("still allows public IPv6 literal URLs", async () => {
    await expect(
      assertUrlIsSafeForServerSideFetch(
        "http://[2606:2800:220:1:248:1893:25c8:1946]/"
      )
    ).resolves.toBeInstanceOf(URL);
  });

  it("blocks hostnames whose DNS answers are mapped IPv6 or CGNAT", async () => {
    const answers = [
      { address: "::ffff:a9fe:a9fe", family: 6 as const },
      { address: "::ffff:7f00:1", family: 6 as const },
      { address: "100.100.100.100", family: 4 as const },
    ];

    for (const answer of answers) {
      await expect(
        assertUrlIsSafeForServerSideFetch("https://example.com", {
          lookup: async () => [answer],
        })
      ).rejects.toBeInstanceOf(UnsafeUrlError);
    }
  });
});
